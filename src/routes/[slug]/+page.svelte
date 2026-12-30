<script lang="ts">
  import { resolve } from "$app/paths";
  import { prefersReducedMotion } from "svelte/motion";
  import Guide from "#lib/Guide.svelte";
  import Icon from "#lib/Icon.svelte";
  import { formatQuantity, parseQuantity } from "#lib/amounts.ts";
  import { Cooking, keepAwake } from "#lib/cooking.svelte.ts";
  import { shouldShowGuide } from "#lib/guide.ts";
  import { sourceLabel } from "#lib/source.ts";
  import { splitTimes } from "#lib/times.ts";
  import { timers } from "#lib/timers.svelte.ts";
  import type { Ingredient } from "#lib/types.ts";

  let { data } = $props();

  const recipe = $derived(data.recipe);
  const cooking = $derived(new Cooking(recipe));
  const source = $derived(sourceLabel(recipe));
  const name = $derived(recipe.name.toLowerCase());

  let guide = $state(false);
  let steps = $state<HTMLElement>();
  let split = $state<HTMLElement>();

  const start = () => {
    cooking.start();
    guide = shouldShowGuide();
  };

  const typeAmount = (input: HTMLInputElement, ingredient: Ingredient) => {
    const amount = parseQuantity(input.value);
    if (amount) cooking.setAmount(ingredient, amount);
    // Shows the old amount again when the text was not one, and tidies "0.5" to "1/2".
    input.value = formatQuantity(cooking.amount(ingredient));
  };

  $effect(() => {
    if (cooking.on) return keepAwake();
  });

  $effect(() => {
    if (!cooking.on) return;
    const behavior = prefersReducedMotion.current ? "auto" : "smooth";
    const step = steps?.children[cooking.step - 1];
    // A phone shows only this step and its ingredients, so start from the top of those.
    if (matchMedia("(max-width: 700px)").matches) split?.scrollIntoView({ block: "start", behavior });
    else step?.scrollIntoView({ block: "center", behavior });
  });
</script>

<svelte:head>
  <title>{name} · luis's recipes</title>
  <meta name="description" content="{recipe.ingredients.length} ingredients, {recipe.methods.length} steps. From {source.text}." />
  <meta property="og:title" content={name} />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="https://cook.luischav.es/{recipe.slug}" />
  <meta property="og:image" content="https://cook.luischav.es/images/{recipe.image}" />
</svelte:head>

<svelte:window onkeydown={guide ? undefined : cooking.onKeydown} />

<main class={["page", { cooking: cooking.on }]}>
  <a class="back" href={resolve("/")}><Icon name="left" size={14} /> all recipes</a>

  <header>
    <div>
      <h1>{name}</h1>
      <p class="source">
        {#if recipe.changes}modified<a class="mark" href="#our-changes" aria-label="see our changes">*</a> from{:else}from{/if}
        {#if source.link}
          <a href={source.link} target="_blank" rel="noreferrer">{source.text}</a>&nbsp;<Icon name="external" size={12} />
        {:else}{source.text}{/if}
      </p>

      <div class="servings" role="group" aria-label="Servings">
        <span>servings</span>
        <button class="box" onclick={() => cooking.changeServings(-1)} disabled={cooking.servings <= 1} aria-label="Fewer">−</button>
        <output>{cooking.servings}</output>
        <button class="box" onclick={() => cooking.changeServings(1)} aria-label="More">+</button>
        {#each [1, 2, 3, 4] as times (times)}
          <button class="box times" aria-pressed={cooking.factor === times} onclick={() => (cooking.factor = times)}>{times}x</button>
        {/each}
      </div>
    </div>
    <img class="photo" src="/images/{recipe.image}" alt="" />
  </header>

  <div class="controls">
    <button class="main-button" onclick={() => (cooking.on ? cooking.stop() : start())}>
      <Icon name={cooking.on ? "stop" : "play"} size={14} />
      {cooking.on ? "stop" : "cooking mode"}
    </button>
    {#if cooking.on}
      <button class="box" disabled={cooking.step === 1} onclick={cooking.previous}><Icon name="left" size={14} /> prev</button>
      <button class="box" disabled={cooking.step === cooking.total} onclick={cooking.next}>next <Icon name="right" size={14} /></button>
      <strong aria-live="polite"><span class="sr-only">Step </span>{cooking.step} / {cooking.total}</strong>
      <div
        class="progress"
        role="progressbar"
        aria-label="Recipe progress"
        aria-valuemin={1}
        aria-valuemax={cooking.total}
        aria-valuenow={cooking.step}
        style:--done={cooking.step / cooking.total}
      ></div>
    {/if}
  </div>

  <div class="split" bind:this={split} {@attach cooking.surface}>
    <section class="ingredients">
      <h2 class="heading">ingredients</h2>
      <ul>
        {#each recipe.ingredients as ingredient, i (i)}
          {const amount = $derived(formatQuantity(cooking.amount(ingredient)))}
          <li class={{ use: cooking.inUse(ingredient), used: cooking.finished(ingredient), dim: cooking.shown && !cooking.inUse(ingredient) }}>
            <span class="amount">
              {#if amount}
                <input
                  value={amount}
                  style:width="{amount.length}ch"
                  inputmode="decimal"
                  autocomplete="off"
                  aria-label="Amount of {ingredient.name}. Type what you have and the rest scales."
                  onfocus={(e) => e.currentTarget.select()}
                  onchange={(e) => typeAmount(e.currentTarget, ingredient)}
                  onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                />
              {/if}
              {ingredient.unit}
            </span>
            <span>{ingredient.name}{#if cooking.finished(ingredient)}<span class="sr-only"> (used)</span>{/if}</span>
          </li>
        {/each}
      </ul>
    </section>

    <section>
      <h2 class="heading">method</h2>
      <ol bind:this={steps}>
        {#each recipe.methods as method, i (i)}
          {const n = $derived(i + 1)}
          <!-- Hovering shows which ingredients a step uses. While cooking the same thing happens by step. -->
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <li
            data-step={n}
            class={{ now: cooking.shown === n, next: cooking.on && n === cooking.step + 1, holding: cooking.holding === n }}
            aria-current={cooking.on && cooking.step === n ? "step" : undefined}
            onpointerenter={(e) => e.pointerType === "mouse" && (cooking.hovered = n)}
            onpointerleave={() => (cooking.hovered = null)}
          >
            {#if cooking.on}
              <!-- Keyboard only: a tap here belongs to the step, and has no key press behind it (detail 1). -->
              <button class="number" data-step-number aria-label="Go to step {n}" onclick={(e) => e.detail === 0 && cooking.go(n)}>{n}.</button>
            {:else}
              <span class="number">{n}.</span>
            {/if}
            <p>
              {#each splitTimes(method) as part, k (k)}{#if part.seconds}<button
                    class="time"
                    aria-label="Start a timer for {part.text}"
                    onclick={() => timers.start(`${name}, step ${n}`, part.seconds!)}><Icon name="timer" size="1em" />{part.text}</button
                  >{:else}{part.text}{/if}{/each}
            </p>
          </li>
        {/each}
      </ol>

      {#if recipe.notes}
        <div class="notes">
          <h2 class="heading">notes</h2>
          <ul>
            {#each recipe.notes as note (note)}<li>{note}</li>{/each}
          </ul>
        </div>
      {/if}
      {#if recipe.changes}<p class="changes" id="our-changes">* our changes: {recipe.changes.join(". ")}.</p>{/if}
    </section>
  </div>
</main>

{#if guide}<Guide onclose={() => (guide = false)} />{/if}

<style>
  .back { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; margin: -10px 0 6px; font-size: 14px; color: var(--fg-2); text-decoration: none; }

  header { display: grid; grid-template-columns: minmax(0, 1fr) 240px; gap: 32px; margin-bottom: 20px; }
  h1 { font-size: clamp(28px, 4vw, 44px); line-height: 1.1; letter-spacing: -0.01em; margin-bottom: 10px; text-wrap: balance; }
  .source { color: var(--fg-2); }
  .mark { padding: 8px 6px 8px 1px; margin-right: -6px; text-decoration: none; }
  .source :global(svg) { vertical-align: -1px; }

  .servings { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 18px; }
  .servings > span { margin-right: 6px; color: var(--fg-2); }
  output { min-width: 2.2ch; margin: 0 4px; text-align: center; font-size: 20px; font-weight: 700; }

  .box { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 44px; height: 44px; padding: 0 12px; border: 1px solid var(--rule); border-radius: 3px; color: var(--fg-2); }
  .box:disabled { opacity: 0.4; cursor: default; }
  .times { padding: 0; font-size: 14px; }
  output + .box { margin-right: 10px; }
  .times[aria-pressed="true"] { background: var(--fg); border-color: var(--fg); color: var(--bg); }

  .controls { position: relative; display: flex; align-items: center; gap: 10px; padding: 12px 0; margin-bottom: 14px; border-top: 1px dashed var(--rule); }
  .controls strong { margin-left: 6px; }
  .main-button { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border-radius: 3px; background: var(--accent); color: var(--bg); font-weight: 700; }
  .cooking .main-button { background: var(--fg); }
  .cooking .controls { position: sticky; top: 0; z-index: 5; background: var(--bg); border-top: 0; }
  .progress { position: absolute; inset: auto 0 0; height: 3px; background: var(--rule-soft); }
  .progress::before { content: ""; display: block; height: 100%; background: var(--accent); transform: scaleX(var(--done)); transform-origin: left; transition: transform 0.3s ease; }

  .split { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 40px; align-items: start; }
  .cooking .split { scroll-margin-top: 84px; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: manipulation; }

  /* Ingredients stay in view next to the steps. */
  .ingredients { position: sticky; top: 16px; max-height: calc(100dvh - 32px); overflow-y: auto; }
  .cooking .ingredients { top: 84px; max-height: calc(100dvh - 100px); }
  .ingredients ul { display: grid; grid-template-columns: max-content minmax(0, 1fr); }
  .ingredients li { display: grid; grid-column: span 2; grid-template-columns: subgrid; column-gap: 16px; padding: 5px 0; transition: opacity 0.15s; }
  .amount { color: var(--fg-2); }
  input { font: inherit; font-size: max(16px, 1em); color: inherit; padding: 0; border: 0; border-bottom: 1px dashed var(--rule); border-radius: 0; background: none; box-sizing: content-box; }
  input:focus { min-width: 5ch; }
  .dim { opacity: 0.55; }
  .use, .use .amount { color: var(--accent); font-weight: 700; }
  .use > :last-child::after { content: "\00a0←"; }
  .used, .used input { text-decoration: line-through; }

  ol li { position: relative; display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 8px; padding: 9px 12px 9px 8px; border-left: 3px solid transparent; }
  .number { align-self: start; text-align: left; font-weight: 700; color: var(--fg-3); }
  .now { background: var(--bg-2); border-left-color: var(--accent); }
  .now .number { color: var(--accent); }
  .cooking ol li { font-size: 17px; cursor: pointer; }
  .cooking ol li:not(.now) > * { opacity: 0.55; }
  .cooking ol .now { font-size: 22px; line-height: 1.45; font-weight: 700; padding-block: 16px; }
  .cooking .ingredients li { font-size: 17px; }
  .holding::after { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--bg-3); transform-origin: left; animation: hold 600ms linear; }
  @keyframes hold { from { transform: scaleX(0); } }

  .time { padding: 1px 6px; border: 1px solid var(--rule); border-radius: 3px; font-weight: 700; white-space: nowrap; }
  .time :global(svg) { vertical-align: -0.14em; margin-right: 0.35em; stroke-width: 2; }

  .notes { margin-top: 28px; }
  .notes li { padding: 0 0 6px 63px; color: var(--fg-2); text-indent: -18px; }
  .notes li::before { content: "- "; color: var(--fg-3); }
  .changes { margin-top: 24px; padding: 12px 0 0 63px; border-top: 1px dashed var(--rule); font-size: 13px; color: var(--fg-2); text-indent: -2ch; }

  @media (max-width: 700px) {
    .page { padding-top: 12px; }
    .back { margin: 0 0 4px; }
    header { grid-template-columns: minmax(0, 1fr); gap: 20px; margin-bottom: 8px; }
    header img { aspect-ratio: 4 / 3; }
    .servings > span { display: none; }
    .split { grid-template-columns: minmax(0, 1fr); gap: 24px; }
    .ingredients { position: static; max-height: none; }

    /* Cooking on a phone: this step, what it needs, and a look at the next one. */
    .cooking header, .cooking .back, .cooking .notes, .cooking .changes { display: none; }
    .cooking .ingredients li:not(.use), .cooking ol li:not(.now, .next) { display: none; }
    .cooking .use > :last-child::after { content: none; }
    .cooking .controls .box { padding: 0 10px; }
    .cooking ol .next::before { content: "next"; grid-column: 1 / -1; font-size: 13px; color: var(--fg-2); }
    .cooking ol .next { margin-top: 14px; }
  }
</style>
