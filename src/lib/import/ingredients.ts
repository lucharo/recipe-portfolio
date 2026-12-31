import { parseQuantity } from "../amounts.ts";
import type { Ingredient } from "../types.ts";
import { CUP, LB, OZ } from "../units.ts";

export interface IngredientLine extends Pick<Ingredient, "name" | "quantity" | "unit"> {
  /** The first amount of "1-2 tbsp" was used. */
  range?: boolean;
  /** A solid still measured in cups. */
  cups?: boolean;
}

const words = (unit: string, times: number, list: string) =>
  list.split(" ").map((word) => [word, { unit, times }] as const);

// Cups and ounces of a liquid follow the recipe-import workflow: 1 cup is 250 ml.
const UNITS = new Map([
  ...words("tsp", 1, "tsp tsps teaspoon teaspoons cdta cdtas cdita cditas cucharadita cucharaditas"),
  ...words("tbsp", 1, "tbsp tbsps tbs tbls tablespoon tablespoons cda cdas cucharada cucharadas"),
  ...words("can", 1, "can cans tin tins lata latas bote botes"),
  ...words("clove", 1, "clove cloves diente dientes"),
  ...words("handful", 1, "handful handfuls puñado puñados"),
  ...words("g", 1, "g gr grs gram grams gramme grammes gramo gramos"),
  ...words("g", 1000, "kg kgs kilo kilos kilogram kilograms kilogramo kilogramos"),
  ...words("ml", 1, "ml mls millilitre millilitres milliliter milliliters mililitro mililitros cc"),
  ...words("ml", 10, "cl"),
  ...words("ml", 100, "dl"),
  ...words("ml", 1000, "l lt litre litres liter liters litro litros"),
  ...words("ml", 30, "floz"),
  ...words("cup", CUP, "cup cups taza tazas"),
  ...words("oz", OZ, "oz ounce ounces onza onzas"),
  ...words("lb", LB, "lb lbs pound pounds libra libras"),
]);

const LIQUID =
  /(?:^|\s)(?:water|milk|buttermilk|cream|broth|stock|juice|wine|vinegar|oil|syrup|sauce|beer|soda|coffee|tea|mirin|sake|brine|passata)$|^(?:agua|leche|caldo|zumo|jugo|vino|aceite|vinagre|nata|cerveza|salsa|sirope)(?:\s|$)/;

/** Powdered milk is weighed, but dry wine is poured. */
const DRY =
  /^[^,(]*\b(?:powdered|dehydrated|en polvo|(?:dry|dried) (?:[\p{L}-]+ )*(?:butter)?milk)\b|[,(] ?(?:powdered|dried|dehydrated|en polvo)\b/u;

const NUMBER = String.raw`\d{1,5}(?:[.,]\d{1,3})?(?: \d{1,2}/\d{1,2}|/\d{1,2})?`;
const AMOUNT = new RegExp(String.raw`^(${NUMBER})(?: ?(?:-|–|—) ?(${NUMBER})| (?:to|or|a|o) (${NUMBER}))?`, "i");
const SAME = String.raw`(?:about |approx\.? |~ ?)?(${NUMBER}) ?(\p{L}+)\.?`;
const SLASH_SAME = new RegExp(String.raw`^( ?)[/|] ?${SAME}(?= |$)`, "iu");
const BRACKET_SAME = new RegExp(String.raw`^([^,(]{0,60})\( ?${SAME} ?\)`, "iu");
const AT_THE_END = new RegExp(String.raw`^([^\d]{2,60}?) ?[-–—:,]? ?(${NUMBER}) ?(\p{L}+)\.?$`, "iu");
const NOT_FOOD = /^(?:mins?|minutes?|minutos?|hours?|hrs?|horas?|h|secs?|seconds?|segundos?|days?|días?)(?!\p{L})/iu;
const ANOTHER_AMOUNT = /^ ?(?:[+x×&%=]|(?:plus|and|or|to|y|o|más) (?=\d))/i;

/** "1½" → "1 1/2" */
export const spellFractions = (text: string) =>
  text.replace(/ ?([¼-¾⅐-⅞]) ?/g, (_, symbol) => ` ${symbol.normalize("NFKC").replace("⁄", "/")} `);

/** Reads a number, or nothing when "1,000" could be a thousand or one. */
const amountOf = (text: string) => (/^[1-9]\d*[.,]\d{3}/.test(text) ? null : parseQuantity(text));

/** Rounds as a cook would: 453.6 g → 450, 62.5 ml → 65. */
const round = (n: number, unit: string) => {
  const to = n >= 100 && unit === "g" ? 10 : n >= 10 ? 5 : 1;
  return Math.max(1, Math.round(n / to) * to);
};

const isLiquid = (name: string) => {
  const [first] = name.toLowerCase().split(/ (?:or|plus|at|of choice|for) /);
  return LIQUID.test(first.split(/[,(]/)[0].trim()) && !DRY.test(first);
};

const tidy = (name: string) =>
  name.replace(/^[\s,.:)–—-]+/, "").replace(/[\s,;:–—-]+$/, "").replace(/ +,/g, ",");

/** "400 g de lentejas" → "lentejas" */
const withoutOf = (name: string) => tidy(name).replace(/^(?:of|de|del) |^d['’]/i, "");

const measure = (name: string, amount: number, word: string): IngredientLine | null => {
  const measured = UNITS.get(word.toLowerCase());
  if (!measured || !name) return null;
  const { unit, times } = measured;
  if (unit === "cup" && !isLiquid(name)) return { name: `${word} ${name}`, quantity: amount, unit: "", cups: true };
  if (unit === "oz" && isLiquid(name)) return { name, quantity: round(amount * 30, "ml"), unit: "ml" };
  if (unit === "cup") return { name, quantity: round(amount * times, "ml"), unit: "ml" };
  if (unit === "oz" || unit === "lb") return { name, quantity: round(amount * times, "g"), unit: "g" };
  return { name, quantity: word === "floz" ? round(amount * times, unit) : +(amount * times).toFixed(3), unit };
};

/** Reads one line of an ingredient list. A line it cannot read safely stays whole, with no amount. */
export const parseIngredient = (line: string): IngredientLine => {
  const text = spellFractions(line)
    .replace(/(\d) (?:and|&|y) (?=\d{1,2}\/\d)/g, "$1 ")
    .trim();
  const kept = { name: tidy(line), quantity: 0, unit: "" };
  const read = text.replace(/\bfl(?:uid|\.)? ?(?:oz|ounces?)\b/gi, "floz").replace(/^(?:about|approx\.?|~|unos|unas) ?(?=\d)/i, "");

  const start = AMOUNT.exec(read);
  if (!start) {
    const [, name, number, word] = (read.length <= 100 && AT_THE_END.exec(read)) || [];
    const amount = number ? amountOf(number) : null;
    if (!amount || /(?:^|[\s(])(?:plus|and|or|y|o|x|to|of|de|más)$|[+×=(/]$/i.test(name)) return kept;
    return measure(tidy(name.replace(/[ ,](?:about|approx\.?)$/i, "")), amount, word) ?? kept;
  }

  const last = start[2] ?? start[3];
  const amount = amountOf(start[1]);
  const highest = last ? amountOf(last) : null;
  // "1-1/2 cups" is not a range: nobody can say if it means 1 1/2.
  if (!amount || (last && (!highest || highest <= amount))) return kept;
  const range = last ? { range: true } : {};

  let rest = read.slice(start[0].length);
  if (/^[^\s\p{L}(]/u.test(rest) || /^ ?\d/.test(rest) || ANOTHER_AMOUNT.test(rest)) return kept;
  if (NOT_FOOD.test(rest.trim())) return kept;
  // "1 (400 g) can chickpeas"
  const [, size, afterSize] = /^ ?(\([^()]{1,40}\)) (.+)$/.exec(rest) ?? [];
  if (size) rest = afterSize;

  const [found = "", word] = /^ ?(\p{L}+)\.?/u.exec(rest) ?? [];
  const known = word ? UNITS.get(word.toLowerCase()) : undefined;
  if (!word || !known) {
    // "274K" and "7up" are not amounts of anything.
    if (!word || (/^\p{L}/u.test(rest) && !size)) return kept;
    return { name: tidy(size ? `${rest} ${size}` : rest), quantity: amount, unit: "", ...range };
  }

  rest = rest.slice(found.length);
  if (/^[^\s,(/|]/.test(rest) || ANOTHER_AMOUNT.test(rest)) return kept;
  if (["can", "clove", "handful"].includes(known.unit)) {
    // "4 cloves" may be the spice, so the word stays as the name.
    if (!withoutOf(rest)) return { name: tidy(word), quantity: amount, unit: "", ...range };
    // "1 can (400 ml) coconut milk"
    rest = rest.replace(/^ (\([^()]{1,40}\)) (.+)$/, " $2 $1");
  } else {
    // "200g/7oz flour" and "1 cup (120 g) flour" say the same amount twice.
    const same = SLASH_SAME.exec(rest) ?? BRACKET_SAME.exec(rest);
    const other = same && UNITS.get(same[3].toLowerCase());
    if (same && other && !["can", "clove", "handful"].includes(other.unit)) {
      const name = withoutOf(`${same[1]} ${rest.slice(same[0].length)}`.replace(/ {2,}/g, " "));
      const metric = !["cup", "oz", "lb"].includes(known.unit) && word !== "floz";
      const written = amountOf(same[2]);
      const better = !metric && written && ["g", "ml"].includes(other.unit) ? measure(name, written, same[3]) : null;
      const result = better ?? measure(name, amount, word);
      return result ? { ...result, ...range } : kept;
    }
  }
  const name = withoutOf(rest);
  const result = measure(name && size ? `${name} ${size}` : name, amount, word);
  if (result?.cups) result.name = `${word} ${tidy(rest)}`;
  return result ? { ...result, ...range } : kept;
};
