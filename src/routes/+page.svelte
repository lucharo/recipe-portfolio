<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "#lib/Icon.svelte";
  import { view } from "#lib/choice.svelte.ts";

  let { data } = $props();
</script>

<svelte:head>
  <title>luis's recipes</title>
  <meta name="description" content="Recipes from Instagram, YouTube and the web, all tested and cooked again and again." />
</svelte:head>

<main class="page">
  <h1><span>#</span> recipe portfolio</h1>
  <p class="about">
    this is my personal recipe collection — recipes I've gathered from instagram, youtube and the
    web more broadly, all tested and cooked on a recurrent basis. built to make it easier to keep
    cooking them and to share them with others.
  </p>
  <p class="yours"><a href={resolve("/import")}>cook a recipe of your own</a></p>

  <div class="bar">
    <h2>recipes</h2>
    <span>({data.recipes.length})</span>
    {#each ["grid", "list"] as const as option (option)}
      <button class="icon-button" aria-label="{option} view" title="{option} view" aria-pressed={view.value === option} onclick={() => (view.value = option)}>
        <Icon name={option} />
      </button>
    {/each}
  </div>

  <ul>
    {#each data.recipes as recipe, i (recipe.slug)}
      <li>
        <a href={resolve("/[slug]", { slug: recipe.slug })}>
          <img class="photo" src="/images/small/{recipe.image}" alt="" loading={i < 4 ? "eager" : "lazy"} />
          <span class="text">
            <strong>{recipe.name.toLowerCase()}</strong>
            <span>{recipe.steps} steps · {recipe.ingredients} ingredients</span>
          </span>
        </a>
      </li>
    {/each}
  </ul>

  <footer>by <a href="https://github.com/lucharo">@lucharo</a>, 2023</footer>
</main>

<style>
  .page { padding-top: 40px; }
  h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.15; letter-spacing: -0.01em; margin-bottom: 12px; }
  h1 span { color: var(--accent); }
  .about { max-width: 680px; color: var(--fg-2); }
  .yours { margin-top: 4px; color: var(--fg-2); }
  .yours a { display: inline-flex; align-items: center; min-height: 44px; }

  .bar { display: flex; align-items: center; gap: 4px; margin: 30px 0 20px; padding-bottom: 6px; border-bottom: 1px dashed var(--rule); }
  .bar h2 { font-size: 15px; }
  .bar span { margin: 0 auto 0 8px; font-size: 13px; color: var(--fg-3); }
  .bar button { border: 1px solid transparent; }
  .bar button[aria-pressed="true"] { border-color: var(--rule); background: var(--bg-2); color: var(--fg); }

  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 24px 18px; }
  li a { display: block; text-decoration: none; }
  img { transition: transform 0.25s ease; }
  .text { display: block; margin-top: 8px; }
  strong { display: block; font-size: 14px; line-height: 1.3; }
  .text span { display: block; margin-top: 3px; font-size: 12px; color: var(--fg-3); }
  @media (hover: hover) {
    li a:hover img { transform: translateY(-2px); }
  }

  :global([data-view="list"]) {
    ul { display: block; }
    li { border-bottom: 1px dashed var(--rule-soft); }
    li a { display: flex; align-items: center; gap: 14px; padding: 10px 4px; }
    li img { width: 60px; }
    .text { margin: 0; }
  }

  footer { margin-top: 64px; padding-top: 24px; border-top: 1px dashed var(--rule); font-size: 13px; color: var(--fg-3); }

  @media (max-width: 700px) {
    .page { padding-top: 28px; }
    ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 14px; }
  }
</style>
