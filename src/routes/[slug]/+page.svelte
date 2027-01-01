<script lang="ts">
  import RecipeView from "#lib/RecipeView.svelte";
  import { sourceLabel } from "#lib/source.ts";

  let { data } = $props();

  const recipe = $derived(data.recipe);
</script>

<svelte:head>
  <title>{recipe.name.toLowerCase()} · luis's recipes</title>
  <meta name="description" content="{recipe.ingredients.length} ingredients, {recipe.methods.length} steps. From {sourceLabel(recipe).text}." />
  <meta property="og:title" content={recipe.name.toLowerCase()} />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="https://cook.luischav.es/{recipe.slug}" />
  <meta property="og:image" content="https://cook.luischav.es/images/{recipe.image}" />
</svelte:head>

<RecipeView {recipe} estimate={data.estimate} />
