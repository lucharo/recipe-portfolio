# Recipe portfolio FAQ

## How does Cooking Mode navigation work?

**Short answer:** Tap the left half of the ingredients and method to go back and the right half to go on. Hold a step for 600 ms to jump to it. Moving far enough to scroll cancels either.

On a touch screen the controls are shown before you start, once a week. On a keyboard, use ← and → or Space, Escape to stop, or press Enter on a step number.

### Sources

- [`cooking.svelte.ts`](../../src/lib/cooking.svelte.ts): steps, amounts, taps, holds and keys.
- [`cooking.test.ts`](../../src/lib/cooking.test.ts): the same, tested.
- [`guide.ts`](../../src/lib/guide.ts): when the controls are shown.

_Created: 2026-08-26 · Updated: 2026-12-30 · Verified: 2026-12-30_

## Will recipes have dependency and schedule views?

**Short answer:** Proposed. A dependency graph would show which steps can happen independently and where they join. A separate optional Gantt-style view would explore how parallel work fits around waits, preheating and cooking time.

### Sources

- [Issue #35](https://github.com/lucharo/recipe-portfolio/issues/35) — recipe dependency graph.
- [Issue #52](https://github.com/lucharo/recipe-portfolio/issues/52) — optional Gantt-style cooking schedule.

_Created: 2026-08-26 · Updated: 2026-08-26 · Verified: 2026-08-26_

## Which units should recipe authors use?

**Short answer:** Prefer the simplest natural measure for the ingredient. “Two medium onions” is usually clearer than cups or grams of onion. Use precise weight where it materially helps the recipe.

Write metric. A cook can switch the whole page to US units, or tap one ingredient's unit to switch only that one until the page closes. Grams become oz and lb, millilitres become cups and spoons, and °C and cm in the text switch too. Only what is shown changes.

Weight never becomes volume or the other way round: a cup of flour and a cup of rice weigh different amounts, so that needs each food's density. A cup is 250 ml, as when a recipe is pasted, and amounts are rounded to what a measuring cup or a kitchen scale shows.

### Sources

- [`units.ts`](../../src/lib/units.ts): the conversions.
- [Issue #53](https://github.com/lucharo/recipe-portfolio/issues/53).

_Created: 2026-08-26 · Updated: 2026-12-30 · Verified: 2026-12-30_

## Can a timed method step start a timer?

**Short answer:** Yes. Tap a time in a step and its timer starts. A range such as 15-18 minutes rings at the shorter time, when you should first look at the food. You can pause it, and tapping the time again after it rings starts it again. Timers keep running when you move to another step or recipe, but not when you close or reload the page.

### Sources

- [`times.ts`](../../src/lib/times.ts): finds the times in a step.
- [`timers.svelte.ts`](../../src/lib/timers.svelte.ts): runs and rings them.
- [Issue #11](https://github.com/lucharo/recipe-portfolio/issues/11).

_Created: 2026-08-26 · Updated: 2026-12-30 · Verified: 2026-12-30_

## When does Cooking Mode cross out an ingredient?

**Short answer:** After the last step that uses it. If onions are used in two steps, they stay until the second one is done.

### Sources

- [`cooking.svelte.ts`](../../src/lib/cooking.svelte.ts): `finished`.
- [Issue #54](https://github.com/lucharo/recipe-portfolio/issues/54).

_Created: 2026-08-26 · Updated: 2026-12-30 · Verified: 2026-12-30_

## How will steps represent inputs and produced outputs?

**Short answer:** Proposed. A step may consume ingredients or earlier outputs and produce a named preparation for a later step. That model supports clearer ingredient highlighting and provides the material flow behind a recipe dependency graph.

### Sources

- [Issue #55](https://github.com/lucharo/recipe-portfolio/issues/55) — step inputs and produced outputs.
- [Issue #35](https://github.com/lucharo/recipe-portfolio/issues/35) — dependency graph that can consume the same model.

_Created: 2026-08-26 · Updated: 2026-08-26 · Verified: 2026-08-26_

## Why is every recipe its own page?

**Short answer:** So a recipe can be shared, opened directly and found with the back button. The address is the YAML file's name: `vegan-paella.yaml` opens at `/vegan-paella`. SvelteKit builds all the pages ahead of time, so there is still no server.

### Sources

- [`src/routes/[slug]`](../../src/routes/%5Bslug%5D): the recipe page.
- [Issue #37](https://github.com/lucharo/recipe-portfolio/issues/37).

_Created: 2026-12-30 · Updated: 2026-12-30 · Verified: 2026-12-30_

## How are nutrition and cost worked out?

**Short answer:** Each ingredient is turned into grams, multiplied by what 100 g holds and costs, added up and divided by the recipe's own servings. It is an estimate: energy is rounded to 10 kcal, the rest to a gram, and the cost to 10p. The page says which ingredients are left out.

A serving stays the same when you change the servings or type the amount you have, because both scale the whole recipe. The sums are done when the site is built, so a page gets the result and not the table. A pasted recipe has no estimate.

Where the numbers come from:

- **Nutrition:** USDA FoodData Central, with the id in each entry. Foods it lacks use the label from the maker or a shop. Carbohydrate is shown without fibre, as on a UK label, so the fibre is taken off the USDA number.
- **Prices:** the middle price in the ONS survey for January 2026, the last month it published for groceries. The rest are ordinary shelf prices, without offers, read on 31 December 2026, mostly from Aldi. You pay for the amount used, not the whole pack.
- **Copies:** entries marked `copy` were read from a search engine's copy of the page, which has no date.

What is counted:

- Water, ice, pasta water, chickpea brine and salt count as nothing.
- Optional ingredients count when the recipe gives an amount.
- Oil counts in full, also when some stays in the pan. Oil without an amount, such as oil for frying, is left out.
- Beans in a can count as the drained weight. Tomatoes and coconut milk count as the whole can.
- Pasta counts dry.
- Lemongrass, lime leaves and galangal are taken out before serving, so they hold nothing. Only galangal has a price.
- Wine counts as poured, though cooking takes some of the alcohol away.
- Peel and stalks are not taken off, except the skin of a banana, which you pay for and do not eat.

What is our own guess: a handful of herbs is 15 g, a thumb of ginger is 20 g, a bulb of garlic has ten cloves, and a pinch is a tenth of a teaspoon. Some foods stand in for another, such as curry powder for garam masala. The entry says so.

### Sources

- [`foods.ts`](../../src/lib/server/foods.ts): the table.
- [`estimate.ts`](../../src/lib/server/estimate.ts) and [`estimate.test.ts`](../../src/lib/server/estimate.test.ts): the sums, tested.
- [USDA FoodData Central](https://fdc.nal.usda.gov): in the public domain.
- [ONS consumer price quotes](https://www.ons.gov.uk/economy/inflationandpriceindices/datasets/consumerpriceindicescpiandretailpricesindexrpiitemindicesandpricequotes): Open Government Licence v3.0.
- [BDA portion sizes](https://www.bda.uk.com/foodfacts/portion_sizes): a handful of nuts is 30 g.
- [Issue #6](https://github.com/lucharo/recipe-portfolio/issues/6) and [issue #42](https://github.com/lucharo/recipe-portfolio/issues/42).

_Created: 2026-12-31 · Updated: 2026-12-31 · Verified: 2026-12-31_

## What happens to a recipe I paste?

**Short answer:** It stays in your browser. Anyone can paste text or a link at [`/import`](https://cook.luischav.es/import), correct what was read and cook from it. It never goes into `src/recipes/`: the page is a scratchpad, not a way to add to the collection.

"Share" puts the whole recipe in the link, after the `#`. Browsers never send that part to a server, so nothing is stored.

Text works best. In our tries on 30 December 2026, food.com refused about half the links and YouTube most of them. The page then asks for the text.

### Sources

- [`src/lib/import/`](../../src/lib/import): reads, keeps and shares a pasted recipe.
- [CONTRIBUTING.md](../../CONTRIBUTING.md): how links are fetched, and the limit per visitor.

_Created: 2027-01-01 · Updated: 2027-01-01 · Verified: 2027-01-01_

## Is the AI that sorts a pasted recipe free?

**Short answer:** Yes. Cloudflare gives 10,000 units (neurons) a day, also on the paid plan, and charges for more. The site stops after 44 tries a day, which is at most 7,454 units. If the count cannot be read, the AI is not asked.

Short texts used 2 to 8 units, a long post 24. The count covers this site only: anything else that uses Workers AI on the same account uses the same allowance.

### Sources

- [`ask-ai.ts`](../../src/lib/server/ask-ai.ts): the limits, and a test that fails when they no longer fit.
- [CONTRIBUTING.md, "Asking an AI"](../../CONTRIBUTING.md#asking-an-ai).
- [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).

_Created: 2027-01-01 · Updated: 2027-01-01 · Verified: 2027-01-01_

## Why do only some recipes have a real photo?

**Short answer:** A photo is used only when it surely shows the dish, either our own or a free one with a credit at the end of the page. The other recipes keep their generated picture until there is one. Generated pictures that try to pass for real photos looked wrong, so they were not used.

### Sources

- Pull requests [#62](https://github.com/lucharo/recipe-portfolio/pull/62) and [#66](https://github.com/lucharo/recipe-portfolio/pull/66).

_Created: 2027-01-01 · Updated: 2027-01-01 · Verified: 2027-01-01_
