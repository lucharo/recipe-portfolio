<script lang="ts">
  import "@fontsource/space-mono/400.css";
  import "@fontsource/space-mono/700.css";
  import "../app.css";
  import { resolve } from "$app/paths";
  import Icon from "#lib/Icon.svelte";
  import TimerTray from "#lib/TimerTray.svelte";
  import { theme } from "#lib/choice.svelte.ts";

  let { children } = $props();
  const other = $derived(theme.value === "dark" ? "light" : "dark");
</script>

<header>
  <div>
    <a class="home" href={resolve("/")}><Icon name="home" size={15} /> recipe portfolio</a>
    <a class="icon-button" href="https://github.com/lucharo/recipe-portfolio" target="_blank" rel="noreferrer" aria-label="Source on GitHub" title="source on github">
      <Icon name="github" size={18} />
    </a>
    <button class="icon-button" onclick={() => (theme.value = other)} aria-label="Switch to {other} mode" title="{other} mode">
      <!-- Both icons, picked by the styles: the page is built before anyone's choice is known. -->
      <span class="sun"><Icon name="sun" size={18} /></span>
      <span class="moon"><Icon name="moon" size={18} /></span>
    </button>
  </div>
</header>

{@render children()}

<TimerTray />

<style>
  header { border-bottom: 1px solid var(--rule); }
  div { display: flex; align-items: center; gap: 4px; max-width: var(--page); margin: 0 auto; padding: 10px var(--gutter); }
  .home {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    margin-right: auto;
    min-height: 44px;
    padding: 0 14px;
    border: 1px solid var(--rule);
    border-radius: 3px;
    font-weight: 700;
    text-decoration: none;
  }
  span { display: grid; }
  :global([data-theme="light"]) .sun, :global([data-theme="dark"]) .moon { display: none; }
</style>
