<script lang="ts">
  import Icon from "./Icon.svelte";
  import { clock } from "./times.ts";
  import { timers } from "./timers.svelte.ts";
</script>

{#if timers.list.length}
  <ul aria-label="Timers">
    {#each timers.list as timer (timer.id)}
      <li class={{ done: timers.left(timer) === 0 }}>
        <strong role={timers.left(timer) === 0 ? "alert" : undefined}>
          {timers.left(timer) === 0 ? "done!" : clock(timers.left(timer))}
        </strong>
        <span>{timer.label}</span>
        <button class="icon-button" aria-label="Stop the timer for {timer.label}" onclick={() => timers.remove(timer.id)}>
          <Icon name="x" />
        </button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    position: fixed;
    z-index: 20;
    inset: auto 0 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    padding: 0 12px max(12px, env(safe-area-inset-bottom));
    pointer-events: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 4px 4px 4px 16px;
    background: var(--fg);
    color: var(--bg);
    border-radius: 4px;
    pointer-events: auto;
  }
  strong { font-size: 24px; line-height: 1; font-variant-numeric: tabular-nums; }
  span { font-size: 13px; }
  button { color: inherit; }
  .done { background: var(--accent); }
</style>
