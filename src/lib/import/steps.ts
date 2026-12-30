import { parseQuantity } from "../amounts.ts";
import { spellFractions } from "./ingredients.ts";

// "1-1/2" is 1 1/2: a range goes up.
const N = String.raw`\d{1,3}(?:(?: ?[-–] ?| )\d/\d{1,2}|/\d{1,2}|\.\d{1,2})?`;
const RANGE = String.raw`(${N})(?: ?(-|–|to|x|×|by) ?(${N}))?(?: ?[x×] ?(${N}))?`;
const CELSIUS = String.raw`\d{2,3}(?: ?(?:-|–) ?\d{2,3})? ?(?:°|º|degrees )? ?C\b`;
const FAHRENHEIT = String.raw`(?<![\d.])(\d{2,3})(?: ?(?:-|–|to) ?(\d{2,3}))? ?(?:°|º|degrees? )? ?(?:F\b|Fahrenheit\b)`;
const SHAPE = "long|wide|thick|deep|round|square|across|diameter|pieces?|cubes?|slices?|chunks?|pan|tin|dish|x";
const INCHES = String.raw`(?<![\d.])${RANGE}(?: ?-?(?:inch(?:es)?|pulgadas?)\b|[ -]?in\b\.?(?= (?:${SHAPE})\b|\))|″|["”](?= (?:${SHAPE})\b))`;
const CM = String.raw`\d[\d., x×–-]{0,12} ?cm\b`;

// Ovens go in tens. Below that the number matters: 165 °F inside a chicken is 74 °C, not 70.
const celsius = (f: string) => {
  const c = ((Number(f) - 32) * 5) / 9;
  return Number(f) >= 250 ? Math.round(c / 10) * 10 : Math.round(c);
};

const centimetres = (inches: string) => {
  const cm = (parseQuantity(inches.replace(/[-–]/, " ")) ?? 0) * 2.54;
  return cm >= 5 ? Math.round(cm) : +cm.toFixed(1);
};

/** The page already gives the metric number beside ours, before or after: keep only that one. */
const keepWritten = (step: string, ours: string, metric: string) =>
  step
    .replace(new RegExp(String.raw`(${metric}) ?(?:/ ?|\( ?)${ours}(?: ?\))?`, "gi"), "$1")
    .replace(new RegExp(String.raw`${ours} ?(?:/ ?|\( ?)(${metric})(?: ?\))?`, "gi"), (...all) =>
      // The metric part is the last group before the position and the whole text.
      String(all[all.length - 3]),
    );

/** °F to °C and inches to cm. */
export const metricStep = (step: string): string => {
  const text = keepWritten(spellFractions(step).trim(), FAHRENHEIT, CELSIUS).replace(new RegExp(FAHRENHEIT, "gi"), (_, low, high) =>
    high ? `${celsius(low)}-${celsius(high)}°C` : `${celsius(low)}°C`,
  );
  return keepWritten(text, INCHES, CM).replace(new RegExp(INCHES, "gi"), (_, first, between, second, third) => {
    if (!second) return `${centimetres(first)} cm`;
    const sizes = [first, second, ...(third ? [third] : [])].map(centimetres);
    return `${sizes.join(/^(x|×|by)$/i.test(between) ? "x" : "-")} cm`;
  });
};

// Words that say how much or how it is cut, not what it is.
const NOT_NAMES = new Set(
  stems(
    `a an the of and or to for with in into about some more extra fresh freshly dried large small medium big ripe
    cubed frozen chopped diced minced sliced grated crushed shredded peeled drained rinsed cooked softened melted
    finely roughly thinly halved quartered divided optional taste serve serving garnish needed good quality
    cup cups piece slice block thumb sprig bunch pinch dash stick head stalk handful clove can tin packet
    de del la el los las un una y o con al para gusto opcional picado picada rallado fresco fresca mediano mediana
    grande pequeño pequeña taza tazas pizca rama hoja diente trozo chorrito`,
  ),
);

// Too common alone: "the sauce" is not the soy sauce, and "golden brown" is not the brown mustard.
const VAGUE = new Set(
  stems("juice sauce powder paste seasoning mix mixture ring brown golden white black red green yellow hot cold warm sweet spicy dark light whole salsa zumo"),
);

// "Basil leaves" are also "basil", but "vegetable stock" is not "vegetables".
const PARTS = new Set(stems("leaf leaves flowers florets fillets breasts thighs wings drumsticks stems seeds kernels"));

/** Tomatoes and tomato, limones and limón, berries and berry come out the same. */
function stems(text: string): string[] {
  const plain = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return (plain.match(/[\p{L}]+/gu) ?? []).map((word) =>
    word.length < 4 ? word : word.replace(/s$/, "").replace(/e$/, "").replace(/y$/, "i"),
  );
}

const nameWords = (text: string) => stems(text).filter((word) => !NOT_NAMES.has(word));

/** Every way a step may call this ingredient: "rice vinegar" is also "vinegar", and in Spanish
 *  "lenteja pardina" is also "lenteja". */
const callings = (name: string, spanish: boolean, amount: number): string[][] => {
  const whole = name.replace(/\([^()]*\)/g, " ");
  const parts = (amount ? whole.split(",")[0] : whole).split(/,|\/| (?:and|or|y|o|&) /i);
  return parts.flatMap((part) => {
    const all = nameWords(part.split(/ (?:to taste|al gusto|for|para) /i)[0]).slice(0, 8);
    const ways = all.map((_, i) => (spanish ? all.slice(0, all.length - i) : all.slice(i)));
    if (!spanish && PARTS.has(all[all.length - 1])) ways.push(...ways.slice(0, -1).map((words) => words.slice(0, -1)));
    return ways.filter((words, i) => !i || words.length > 1 || !VAGUE.has(words[0]));
  });
};

/** The steps that mention each ingredient by name, counting from 1. None is an empty list. */
export const linkSteps = (ingredients: { name: string; quantity: number }[], methods: string[]): number[][] => {
  const all = methods.join(" ").toLowerCase();
  const count = (pattern: RegExp) => all.match(pattern)?.length ?? 0;
  const spanish = count(/ (?:el|la|los|las|de|con|en|y) /g) > count(/ (?:the|and|of|with|in|to|a) /g);

  const owners = new Map<string, number[]>();
  const add = (calling: string[], owner: number) => {
    const key = calling.join(" ");
    const known = owners.get(key);
    if (!known) owners.set(key, [owner]);
    else if (!known.includes(owner)) known.push(owner);
  };
  const called = ingredients.map(({ name, quantity }) => callings(name, spanish, quantity));
  // With both water and sparkling water in the list, "water" is the first one.
  const whole = new Set(called.map((ways) => ways[0]?.join(" ")));
  called.forEach((ways, i) => ways.forEach((words, way) => (!way || !whole.has(words.join(" "))) && add(words, i)));

  const found = ingredients.map(() => new Set<number>());
  // Each stretch of a step belongs to the longest name that fits it, so "sparkling water" is not "water".
  const search = (left: string[][]) => {
    const longest = Math.max(0, ...[...owners.keys()].map((key) => key.split(" ").length));
    left.forEach((words, step) => {
      for (let size = longest; size > 0; size--) {
        for (let at = 0; at + size <= words.length; at++) {
          const names = owners.get(words.slice(at, at + size).join(" "));
          if (!names) continue;
          names.forEach((i) => found[i].add(step + 1));
          words.fill("", at, at + size);
        }
      }
    });
  };
  const steps = methods.map(nameWords);
  search(steps);

  // "hibiscus flowers" may only ever be called "hibiscus": try single words no other ingredient has.
  owners.clear();
  const uses = new Map<string, number>();
  const singles = ingredients.map(({ name }) => new Set(nameWords(name.split(/[,(]/)[0]).filter((word) => word.length > 3 && !VAGUE.has(word))));
  singles.forEach((words) => words.forEach((word) => uses.set(word, (uses.get(word) ?? 0) + 1)));
  singles.forEach((words, i) => {
    if (!found[i].size) words.forEach((word) => uses.get(word) === 1 && add([word], i));
  });
  search(steps);
  return found.map((set) => [...set].sort((a, b) => a - b));
};
