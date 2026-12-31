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
