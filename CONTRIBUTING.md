# Contributing

## Adding a recipe

### The automated way (preferred)

1. Open an issue with the source URL (Instagram, YouTube, blog, whatever) in the body and add the `recipe` label so it shows up in the queue.
2. When you're ready to import it, trigger the workflow manually: Actions tab → `recipe-import` → **Run workflow** → enter the issue number. (Labeling alone does not auto-run — this is intentional, so a pile of labeled issues doesn't fire off every agent at once.)
3. GitHub Actions reads the issue, fetches the source, drafts `src/recipes/<slug>.yaml`, generates 3 candidate dish photos, and comments back with the options.
4. Reply `/use 1`, `/use 2`, or `/use 3` to pick your favourite photo.
5. The action opens a PR against `main` closing the issue.

### The manual way

1. Copy `src/recipes/_template.yaml` to `src/recipes/<slug>.yaml`.
2. Fill in the fields. Pay special attention to the `steps:` array on each ingredient — it's 1-indexed and drives which ingredients are shown and crossed out while cooking.
3. Drop a 4:3 JPEG at `public/images/<slug>.jpg`.
4. `npm test` checks the file. `npm run dev` shows it at `http://localhost:5173/<slug>`.
5. If `npm test` names an ingredient, add it to `src/lib/server/foods.ts` (see below).
6. Open a PR.

## Nutrition and cost

Each recipe page shows about what a serving holds and costs. The numbers come from one table, `src/lib/server/foods.ts`, and the tests fail when a recipe uses an ingredient or a unit that is not in it.

- If the food is there under another name, add the name to it.
- If not, add an entry: grams for each unit the recipes use, the values per 100 g with their USDA FoodData Central id or the link to a label, and a price with its shop, pack size and link.
- Never make a number up. Write `{ unknown: "why" }` for the values or the price, and `null` for the grams of a unit you cannot weigh, such as `grams: { can: null }`. Then add the ingredient to `LEFT_OUT` in `estimate.test.ts`: the page then says it is left out.

[The FAQ](docs/faq/README.md#how-are-nutrition-and-cost-worked-out) says what is counted and what is guessed.

## Recipe schema

See [src/recipes/_template.yaml](src/recipes/_template.yaml) for the full schema with comments. The shape:

```yaml
name: Recipe Name
source: https://...
image: <slug>.jpg
servings: 4
ingredients:
  - name: chickpeas
    quantity: 1.0
    unit: can          # '' when unitless
    steps: [1, 2]
methods:
  - Step one.
  - Step two.
```

Write metric, and prefer a plain count (2 medium onions) to cups or grams: the page switches g, ml, °C and cm to US units itself, and never weight to volume, which needs each food's density.

The file name is the web address: `vegan-paella.yaml` opens at `/vegan-paella`. Files starting with `_` are left out. If we cook it differently from the source, say how under `changes`; it is shown as a footnote at the end of the page. If someone else took the photo, credit them under `photo`.

## Repo secrets

The `recipe-import` workflow needs these configured in Settings → Secrets and variables → Actions:

| Name | Required | Notes |
|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | yes | Generate locally via `claude setup-token` (Pro/Max subscriber token). |
| `GEMINI_API_KEY` | yes | From https://aistudio.google.com/apikey. Used for Nano Banana 2 image generation. |
| `INSTAGRAM_SESSIONID` | optional | Instagram `sessionid` cookie. Attached when scraping `instagram.com` URLs; without it some reels may be unreachable and the action will ask you to paste the caption into the issue. |

## Local dev

```sh
npm install
npm run dev       # http://localhost:5173
npm test
npm run check     # types
npm run build     # static pages in build/
```

## Recipes people paste

`/import` turns pasted text or a link into a recipe to cook from. Our own code reads it, and nothing goes into `src/recipes/`. Only when it cannot read a pasted text does the page offer to [ask an AI](#asking-an-ai).

- `src/lib/import/` reads the text (`import.ts`, `text.ts`) and keeps the recipes in the browser's `localStorage` (`shelf.svelte.ts`).
- `functions/api/read.ts` runs on Cloudflare, because a browser cannot open another site's pages. It takes `POST {"url": "…"}`, or `{"text": "…"}` for the AI, and answers with the recipe or a reason, never with the page. `src/lib/server/address.ts` decides which addresses it may open.

`npm run dev` does not run the function, so links fail there and pasted text works. To run both:

```sh
npm run build
npx wrangler pages dev build
```

### Limit per visitor

A rate limiting rule in Cloudflare (on the domain, under Security rules) allows 5 calls to `/api/read` in 10 seconds from one IP address, then answers 429 for 10 seconds. The free plan has one such rule and fixes both times.

It does not cover the project's `pages.dev` address. A Worker with a [rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), connected to the Pages project as a service binding, would.

### Asking an AI

The AI only sorts pasted text into a title, servings, ingredients and steps (`src/lib/server/ask-ai.ts`). Our own code then reads the amounts, and names everything that is not in the pasted text under "check before you cook". The text is sent only after a tap, and we never store or log it.

**It must never cost anything.** Cloudflare gives 10,000 neurons a day for the whole account, until midnight UTC, and the paid Workers plan charges for more. So there is a hard daily stop:

- The length of the text and of the answer are limited, so we know the most one call can use. That times `CALLS_PER_DAY` must stay under 8,000 neurons. A test works it out and fails when a limit, the prompt, the price or the model changes.
- Each call takes a place in a table before the AI is asked, and never gives it back. When the day is full, or the count or a binding is missing, the AI is not asked. Nobody gets a place in the last two minutes of the day, because that call could count for the next one.
- There are no second tries, and no AI Gateway, which would keep the text in its log.

Before you change the model, check its price, that `max_completion_tokens` limits it, and how to switch off its thinking.

The Pages project needs two bindings (Settings → Bindings). Without them the page says that the AI is not working:

| Name | Kind | Notes |
|---|---|---|
| `AI` | Workers AI | |
| `DB` | D1 database | Holds the day and the number of calls, nothing else. |

Preview and Production must use the same database. With one each there would be two counts, and so twice the free neurons spent.

Make the table once:

```sh
npx wrangler d1 execute <database> --remote --file=src/lib/server/ai-calls.sql
```

Other uses of Workers AI on the same account are not counted here. They have the other 2,000 neurons: if they need more, lower `CALLS_PER_DAY`.
