<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import Icon from "#lib/Icon.svelte";
  import RecipeView from "#lib/RecipeView.svelte";
  import type { ImportedRecipe } from "#lib/import/import.ts";
  import { fitsAi } from "#lib/import/ai-text.ts";
  import { askAi, linkIn, problemWords, readLink } from "#lib/import/link.ts";
  import { PROBLEMS } from "#lib/import/problems.ts";
  import { isShared, pack, sharedIn, unpack } from "#lib/import/share.ts";
  import { shelf } from "#lib/import/shelf.svelte.ts";
  import { readEdited, readRecipe, toText } from "#lib/import/text.ts";

  const HOW = "Put the word Ingredients on a line above the ingredients, and Method on a line above the steps.";
  const EXAMPLE = "https://… or\n\nPancakes\nServes 2\n\nIngredients\n200 g flour\n300 ml milk\n\nMethod\nMix the flour and milk.\nFry for 2 minutes.";

  // The page is built before anyone's recipes or address are known.
  let ready = $state(false);
  let text = $state("");
  let problem = $state("");
  let reading = $state(false);
  /** The link we could not read, to offer pasting its text. */
  let failed = $state<string | null>(null);
  /** The link the pasted text comes from. */
  let source = $state<string | null>(null);
  let box = $state<HTMLTextAreaElement>();
  /** The text our own reader could not sort, to offer asking an AI. A changed text goes to our reader first. */
  let unsorted = $state<string | null>(null);
  const offerAi = $derived(unsorted !== null && text === unsorted);
  let asking = $state(false);
  let gone = false;

  const id = $derived(ready ? page.url.hash.slice(1) : "");
  const saved = $derived(shelf.list.find((one) => one.id === id));

  let editing = $state<{ id: string; text: string; problem: string } | null>(null);
  const edit = $derived(editing?.id === id ? editing : null);

  /** A recipe that came in the link. It is not saved until someone keeps it. */
  let shared = $state.raw<{ id: string; recipe: ImportedRecipe | null } | null>(null);
  const opened = $derived(shared?.id === id ? shared : null);
  $effect(() => {
    const from = id;
    if (isShared(from)) void unpack(from).then((recipe) => id === from && (shared = { id: from, recipe }));
  });

  /** The end of a link that holds the recipe on show. It is made before anyone taps share, as Safari only copies right after a tap. */
  let packed = $state.raw<{ recipe: ImportedRecipe; end: string | null } | null>(null);
  let sharing = $state("");
  $effect(() => {
    const recipe = saved?.recipe;
    sharing = "";
    if (recipe) void pack(recipe).catch(() => null).then((end) => saved?.recipe === recipe && (packed = { recipe, end }));
  });

  const share = async (recipe: ImportedRecipe) => {
    if (packed?.recipe !== recipe) return;
    if (!packed.end) {
      sharing = "This recipe is too long for a link.";
      return;
    }
    const url = `${location.origin}${resolve("/import")}#${packed.end}`;
    try {
      // Phones have a menu for this. On a computer, copying is quicker.
      if (matchMedia("(pointer: coarse)").matches && "share" in navigator) await navigator.share({ title: title(recipe), url });
      else {
        await navigator.clipboard.writeText(url);
        sharing = "Link copied. It holds the whole recipe.";
      }
    } catch (error) {
      // Closing the menu is not a problem.
      if (!(error instanceof DOMException && error.name === "AbortError")) sharing = "This browser does not let us copy the link.";
    }
  };

  const keep = (recipe: ImportedRecipe) => void goto(`${resolve("/import")}#${shelf.add(recipe)}`, { replaceState: true });

  onMount(() => {
    ready = true;
    return shelf.open();
  });
  onDestroy(() => (gone = true));

  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const title = (recipe: ImportedRecipe) => recipe.name.toLowerCase() || "untitled recipe";

  const add = (recipe: ImportedRecipe) => {
    const added = shelf.add(recipe);
    text = "";
    source = null;
    // Someone who opened another recipe meanwhile stays there.
    if (!id) void goto(`${resolve("/import")}#${added}`);
  };

  const read = async (event: SubmitEvent) => {
    event.preventDefault();
    problem = "";
    failed = null;
    unsorted = null;
    if (!text.trim()) {
      problem = "Paste a recipe or a link first.";
      return;
    }
    const recipe = readRecipe(text);
    if (recipe) return add({ ...recipe, source: recipe.source ?? source });
    const link = linkIn(text);
    if (!link) {
      problem = `We could not tell which part is which. ${HOW}`;
      if (fitsAi(text)) unsorted = text;
      else problem += ` ${PROBLEMS["ai-long"]}`;
      return;
    }
    const end = sharedIn(link);
    if (end) {
      text = "";
      return void goto(`${resolve("/import")}#${end}`);
    }
    reading = true;
    const result = await readLink(link);
    reading = false;
    if (gone) return;
    if (typeof result !== "string") return add(result);
    problem = problemWords(result, link);
    failed = link;
  };

  const sortWithAi = async () => {
    if (unsorted === null) return;
    problem = "";
    reading = asking = true;
    const result = await askAi(unsorted);
    reading = asking = false;
    if (gone) return;
    if (typeof result !== "string") {
      unsorted = null;
      return add({ ...result, source });
    }
    // Asking again only helps when it never got there.
    if (result === "offline" || result === "too-many") problem = PROBLEMS[result];
    else {
      problem = `${PROBLEMS[result]} ${HOW}`;
      unsorted = null;
    }
  };

  const pasteInstead = () => {
    source = failed;
    failed = null;
    problem = "";
    text = "";
    box?.focus();
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    if (!edit || !saved) return;
    const recipe = readEdited(edit.text, saved.recipe);
    if (!recipe) {
      edit.problem = `We could not find any ingredients or steps. ${HOW}`;
      return;
    }
    if (recipe !== saved.recipe) shelf.replace(saved.id, recipe);
    editing = null;
    scrollTo(0, 0);
  };
</script>

<svelte:head>
  <title>{saved ? title(saved.recipe) : opened?.recipe ? title(opened.recipe) : "your own recipes"} · luis's recipes</title>
  <meta name="description" content="Paste a recipe or a link to one, and cook it step by step with scaling and timers." />
</svelte:head>

{#snippet toCheck(recipe: ImportedRecipe)}
  {#if recipe.check.length}
    <h2 class="heading">check before you cook</h2>
    <ul>
      {#each recipe.check as note, i (i)}<li>{note}</li>{/each}
    </ul>
  {/if}
{/snippet}

{#snippet notSaved()}
  {#if shelf.problem}
    <p class="problem" role="alert">
      {shelf.problem === "full"
        ? "This browser has no room left, so your last change is gone when you close this page. Delete a recipe to make room."
        : "This browser does not let us save, so your recipes are gone when you close this page."}
    </p>
  {/if}
{/snippet}

{#if saved && edit}
  <main class="page">
    <h1>edit {title(saved.recipe)}</h1>
    <form onsubmit={save}>
      <label for="edited">One ingredient or step on each line.</label>
      <textarea id="edited" class="long" bind:value={edit.text} spellcheck="false"></textarea>
      {#if edit.problem}<p class="problem" role="alert">{edit.problem}</p>{/if}
      <div class="buttons">
        <button class="main-button">save</button>
        <button class="box" type="button" onclick={() => (editing = null)}>cancel</button>
      </div>
    </form>
  </main>
{:else if saved}
  <RecipeView recipe={saved.recipe} back={{ href: resolve("/import"), text: "your own recipes" }}>
    <div class="yours">
      {@render notSaved()}
      {@render toCheck(saved.recipe)}
      <div class="buttons">
        <button class="box" onclick={() => (editing = { id, text: toText(saved.recipe), problem: "" })}>edit</button>
        <button class="box" onclick={() => share(saved.recipe)}>share</button>
      </div>
      {#if sharing}<p class="shared" role="status">{sharing}</p>{/if}
    </div>
  </RecipeView>
{:else if opened?.recipe}
  {const recipe = $derived(opened.recipe)}
  <RecipeView {recipe} back={{ href: resolve("/import"), text: "your own recipes" }}>
    <div class="yours">
      {@render toCheck(recipe)}
      <p class="shared">this recipe came with the link. keep it to find it here again.</p>
      <div class="buttons"><button class="box" onclick={() => keep(recipe)}>keep in this browser</button></div>
    </div>
  </RecipeView>
{:else}
  <main class="page">
    <a class="back" href={resolve("/")}><Icon name="left" size={14} /> all recipes</a>
    <h1>cook a recipe of your own</h1>
    <p class="about">
      paste a recipe or a link to one, and cook it with the same steps, scaling and timers as mine. what you add stays in
      this browser.
    </p>
    {#if opened}<p class="problem" role="alert">That link is cut short or broken. Ask for it again.</p>
    {:else if id && !isShared(id)}<p class="problem" role="alert">That recipe is not in this browser.</p>{/if}
    {@render notSaved()}

    <form onsubmit={read}>
      <label for="recipe">{source ? `Text of the recipe at ${source}` : "Recipe text or link"}</label>
      <textarea id="recipe" bind:this={box} bind:value={text} placeholder={EXAMPLE} readonly={reading} spellcheck="false"></textarea>
      {#if problem}
        <p class="problem" role="alert">
          {problem}
          {#if failed}You can copy the recipe from the page and paste it here.{/if}
        </p>
      {/if}
      {#if offerAi}
        <p class="shared" id="ai-note">
          an AI can try to sort it into ingredients and steps. if you ask it, your text goes to Cloudflare, which does not keep it.
        </p>
      {/if}
      <div class="buttons">
        <button class="main-button" disabled={!ready || reading}>{reading && !asking ? "reading…" : "read recipe"}</button>
        {#if offerAi}
          <button class="box" type="button" disabled={reading} aria-describedby="ai-note" onclick={sortWithAi}>
            {asking ? "asking…" : "ask AI to sort it"}
          </button>
        {/if}
        {#if failed}<button class="box" type="button" onclick={pasteInstead}>paste the text instead</button>{/if}
      </div>
    </form>

    {#if shelf.list.length || shelf.removed}
      <h2 class="heading">your recipes</h2>
      {#if shelf.removed}
        <p class="removed" role="status">
          deleted {title(shelf.removed.saved.recipe)} <button class="box" onclick={() => shelf.undo()}>undo</button>
        </p>
      {/if}
      <ul class="list">
        {#each shelf.list as { id, recipe } (id)}
          <li>
            <a href="{resolve('/import')}#{id}">
              <strong>{title(recipe)}</strong>
              <span>{count(recipe.methods.length, "step")} · {count(recipe.ingredients.length, "ingredient")}</span>
            </a>
            <button class="icon-button" aria-label="Delete {title(recipe)}" title="delete" onclick={() => shelf.remove(id)}><Icon name="x" /></button>
          </li>
        {/each}
      </ul>
    {/if}
  </main>
{/if}

<style>
  .page { overflow-wrap: anywhere; }
  h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.15; letter-spacing: -0.01em; margin-bottom: 12px; text-wrap: balance; }
  .about { max-width: 680px; color: var(--fg-2); }
  .problem { max-width: 680px; margin: 12px 0; padding: 10px 14px; border: 1px dashed var(--accent); border-radius: 3px; }

  form { max-width: 680px; margin: 24px 0 40px; }
  label { display: block; margin-bottom: 8px; color: var(--fg-2); }
  textarea { display: block; width: 100%; height: 330px; padding: 12px 14px; border: 1px solid var(--rule); border-radius: 3px; background: var(--bg-2); color: inherit; font: 16px/1.5 var(--mono); resize: vertical; }
  textarea::placeholder { color: var(--fg-3); opacity: 1; }
  .long { height: max(330px, 100dvh - 320px); }
  .buttons { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }

  .list { border-top: 1px dashed var(--rule-soft); }
  .list li { display: flex; align-items: center; border-bottom: 1px dashed var(--rule-soft); }
  .list a { flex: 1; padding: 12px 4px; text-decoration: none; }
  .list strong { display: block; font-size: 14px; line-height: 1.3; }
  .list span { font-size: 12px; color: var(--fg-3); }
  .removed { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 10px; color: var(--fg-2); }

  .yours { max-width: 680px; margin: 28px 0 20px; overflow-wrap: anywhere; }
  .shared { margin-top: 12px; color: var(--fg-2); }
  .yours ul { margin-bottom: 14px; color: var(--fg-2); }
  .yours li { padding: 0 0 6px 18px; text-indent: -18px; }
  .yours li::before { content: "- "; color: var(--fg-3); }
</style>
