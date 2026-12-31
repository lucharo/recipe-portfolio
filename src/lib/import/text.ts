import { formatQuantity, parseQuantity } from "../amounts.ts";
import type { Ingredient, Recipe } from "../types.ts";
import { finish, fromText, MAX_INPUT, servingsIn, webAddress, type ImportedRecipe } from "./import.ts";

// Reading an amount keeps three decimals.
const same = (text: string, quantity: number) => parseQuantity(text)?.toFixed(3) === quantity.toFixed(3);

/** An amount that reads back as the same number: 0.5 is "1/2", and 1.125 is "1 1/8" because "1.125" may be a thousand. */
const amountText = (quantity: number): string => {
  const nice = formatQuantity(quantity);
  if (!quantity || same(nice, quantity)) return nice;
  const whole = Math.floor(quantity);
  // Below 1 the decimals are safe, and easier to read than 7/57.
  for (let bottom = 3; bottom <= (whole ? 99 : 16); bottom++) {
    const text = `${whole || ""} ${Math.round((quantity - whole) * bottom)}/${bottom}`.trim();
    if (same(text, quantity)) return text;
  }
  return String(+quantity.toFixed(whole ? 2 : 3));
};

const ingredientText = ({ quantity, unit, name }: Ingredient) =>
  [amountText(quantity), unit, name].filter(Boolean).join(" ");

/** A recipe as text to edit. `readRecipe` reads it back. */
export const toText = (
  recipe: Pick<Recipe, "name" | "source" | "creator" | "servings" | "ingredients" | "methods">,
): string => `Title: ${recipe.name}
Serves: ${recipe.servings ?? ""}
By: ${recipe.creator ?? ""}
From: ${recipe.source ?? ""}

Ingredients
${recipe.ingredients.map(ingredientText).join("\n")}

Method
${recipe.methods.map((step, i) => `${i + 1}. ${step}`).join("\n")}
`;

export const withoutBullet = (line: string) => line.replace(/^[-•*] /, "");
export const withoutNumber = (line: string) => line.replace(/^\d{1,3}[.)] /, "");

/** Reads text laid out as above. Every line counts: nothing is guessed or left out. */
const fromLayout = (text: string): ImportedRecipe | null => {
  const lines = text.slice(0, MAX_INPUT).split(/\r\n?|\n/).map((line) => line.trim());
  const find = (heading: RegExp, from = 0) => lines.findIndex((line, i) => i >= from && heading.test(line));
  const top = find(/^ingredients:?$/i);
  if (top < 0) return null;
  const middle = find(/^method:?$/i, top);
  const end = middle < 0 ? lines.length : middle;
  const about = (label: string) => {
    const line = lines.slice(0, top).find((l) => l.toLowerCase().startsWith(`${label}:`));
    return line?.slice(label.length + 1).trim() ?? "";
  };
  const ingredients = lines.slice(top + 1, end).map(withoutBullet).filter(Boolean);
  const steps = lines.slice(end + 1).map(withoutNumber).filter(Boolean);
  if (!ingredients.length && !steps.length) return null;
  const servings = servingsIn(`serves ${about("serves")}`) ?? { number: null };
  const name = about("title") || lines.slice(0, top).find((line) => line && !/^(?:title|serves|by|from):/i.test(line)) || "";
  return finish({ name, servings, ingredients, steps, groups: [], check: [] }, webAddress(about("from")), about("by") || null);
};

/** Reads pasted or edited text, or null when it is not a recipe. */
export const readRecipe = (text: string): ImportedRecipe | null =>
  (/^\s*title:/i.test(text) && fromLayout(text)) || fromText(text) || fromLayout(text);

/** Reads a recipe again after a person changed its text. */
export const readEdited = (text: string, before: ImportedRecipe): ImportedRecipe | null => {
  if (text.trim() === toText(before).trim()) return before;
  const read = readRecipe(text);
  // Pasting other text over it leaves out where it came from.
  return read && { ...read, source: read.source ?? (/^from:/im.test(text) ? null : before.source) };
};
