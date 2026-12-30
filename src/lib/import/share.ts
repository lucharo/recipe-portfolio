import { MAX_INPUT, MAX_LINES, type ImportedRecipe } from "./import.ts";
import { asRecipe } from "./shelf.svelte.ts";

// The part of an address after # never leaves the browser, so nobody stores the recipe.
// It ends in a letter, since some apps leave a last - or _ out of a link, and to notice when a link was cut short.
const SHARED = /^r\.([\w-]+)\.r$/;
/** Apps cut very long links. A long recipe takes about 2,000. */
const LONGEST = 20_000;

const pass = async (bytes: BlobPart, through: CompressionStream | DecompressionStream, most: number) => {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  // Safari cannot loop over a stream with for await.
  const reader = new Blob([bytes]).stream().pipeThrough<Uint8Array<ArrayBuffer>>(through).getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    size += next.value.length;
    // A short link can unpack to gigabytes.
    if (size > most) {
      void reader.cancel();
      return null;
    }
    chunks.push(next.value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
};

/** An import never has more than this. A link can hold anything, and a page with 600,000 steps never opens. */
const fits = ({ ingredients, methods, check }: ImportedRecipe) =>
  Math.max(ingredients.length, methods.length, check.length) <= MAX_LINES &&
  ingredients.every(({ steps }) => steps.length <= methods.length);

export const isShared = (hash: string) => hash.startsWith("r.");

/** The recipe part of a link that was made here, so a pasted one is opened here and not sent to our reader. */
export const sharedIn = (link: string): string | null => link.match(/^[^#]*\/import\/?#(r\..*)$/)?.[1] ?? null;

/** The recipe itself as the end of a link, or null when it is too long for one. */
export const pack = async (recipe: ImportedRecipe): Promise<string | null> => {
  const json = new TextEncoder().encode(JSON.stringify(recipe));
  if (!fits(recipe) || json.length > MAX_INPUT) return null;
  const bytes = await pass(json, new CompressionStream("deflate-raw"), LONGEST);
  const text = bytes && btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  return text && `r.${text.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}.r`;
};

export const unpack = async (hash: string): Promise<ImportedRecipe | null> => {
  const [, text] = hash.match(SHARED) ?? [];
  if (!text) return null;
  try {
    const packed = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
    const bytes = await pass(packed, new DecompressionStream("deflate-raw"), MAX_INPUT);
    const recipe = bytes && asRecipe(JSON.parse(new TextDecoder().decode(bytes)));
    return recipe && fits(recipe) ? recipe : null;
  } catch {
    return null;
  }
};
