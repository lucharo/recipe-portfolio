# Recipe Portfolio

The recipes we cook at home, at [cook.luischav.es](https://cook.luischav.es). They come from Instagram, YouTube and blogs, each with a link back to whoever made it and a note of what we changed.

- Every recipe has its own page, so you can share it or keep it open in the kitchen.
- Cooking Mode takes you through it step by step. Tap the right side to go on, the left side to go back, or hold a step to jump to it.
- Tap a time in a step to start a timer.
- Type the amount you have and the rest scales to match.
- [Paste a recipe of your own](https://cook.luischav.es/import), or a link to one, and cook it the same way. It stays in your browser.

## Run it

You need the Node version in [`.node-version`](.node-version).

```sh
git clone https://github.com/lucharo/recipe-portfolio.git
cd recipe-portfolio
npm install
npm run dev
```

## How it is built

[SvelteKit](https://svelte.dev/docs/kit) turns each file in `src/recipes/` into a static page, and Cloudflare Pages serves them. There is no database. The only code on a server is `functions/api/read.ts`, which opens a link someone pastes and sends back the recipe it finds.

- `src/recipes/`: one YAML file per recipe. The file name is its web address.
- `public/images/`: the photos.
- `src/routes/`: the pages.
- `src/lib/`: amounts, times, timers and Cooking Mode, with their tests. `src/lib/import/` reads pasted recipes.
- [`docs/faq/`](docs/faq/README.md): how things work and why.

To add a recipe, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
