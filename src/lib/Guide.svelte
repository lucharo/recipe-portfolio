<script lang="ts">
  import Icon from "./Icon.svelte";
  import { hideGuideForAWeek } from "./guide.ts";

  let { onclose }: { onclose: () => void } = $props();
</script>

<!-- A modal <dialog> keeps the focus inside and closes on Escape by itself. -->
<dialog
  aria-labelledby="guide-title"
  {@attach (dialog) => dialog.showModal()}
  onclose={() => {
    hideGuideForAWeek();
    onclose();
  }}
>
  <header><p>first time here?</p><h2 id="guide-title">cooking mode controls</h2></header>
  <div class="zone"><Icon name="left" size={34} /><strong>tap left</strong><p>previous step</p></div>
  <div class="zone"><Icon name="right" size={34} /><strong>tap right</strong><p>next step</p></div>
  <div class="hold"><i></i><strong>hold a step</strong><p>jump straight there</p></div>
  <form method="dialog"><button>start cooking</button><p>we'll show this reminder again in a week</p></form>
</dialog>

<style>
  dialog {
    width: 100vw; height: 100dvh; max-width: none; max-height: none;
    margin: 0; padding: 0; border: 0;
    color: #f7f3ec; background: rgb(25 24 22 / 88%);
    animation: arrive 180ms ease-out;
  }
  dialog[open] { display: grid; grid-template-columns: 1fr 1fr; }
  dialog::backdrop { background: none; }
  p { font-size: 13px; color: rgb(255 255 255 / 75%); }
  strong { font-size: clamp(17px, 2vw, 20px); }
  header { position: absolute; top: clamp(28px, 7vh, 72px); inset-inline: 0; text-align: center; }
  h2 { margin-top: 5px; font-size: clamp(20px, 3vw, 28px); }
  .zone { display: grid; place-content: center; justify-items: center; gap: 7px; padding: 112px 18px 160px; text-align: center; }
  .zone:nth-of-type(1) { border-right: 1px dashed rgb(255 255 255 / 26%); }
  .hold {
    position: absolute; bottom: clamp(140px, 19vh, 188px); left: 50%; translate: -50%;
    display: grid; justify-items: center; gap: 4px; width: min(86vw, 260px); padding: 14px 20px;
    background: #403e3b; border: 1px solid rgb(255 255 255 / 18%); border-radius: 4px;
  }
  .hold i { width: 20px; height: 20px; margin-bottom: 6px; border: 1px solid; border-radius: 50%; box-shadow: 0 0 0 6px rgb(255 255 255 / 10%); }
  form { position: absolute; bottom: max(28px, env(safe-area-inset-bottom)); inset-inline: 0; display: grid; justify-items: center; gap: 9px; }
  button { min-width: 190px; min-height: 48px; padding: 0 22px; background: #f7f3ec; color: #2b2520; border-radius: 3px; font-weight: 700; }
  button:focus-visible { outline: 2px solid #fff; outline-offset: 4px; }
  @keyframes arrive { from { opacity: 0; } }
</style>
