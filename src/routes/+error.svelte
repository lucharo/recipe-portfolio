<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
</script>

<svelte:head><title>not found · luis's recipes</title></svelte:head>

<main class="page">
  <h1 class="heading">{page.status === 404 ? "there's no recipe here" : "something went wrong"}</h1>
  <p><a href={resolve("/")}>see all recipes</a></p>
</main>
