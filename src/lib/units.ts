import { formatQuantity } from "./amounts.ts";

export type Units = "metric" | "US";

export interface Measure {
  amount: number;
  unit: string;
  /** Grams or millilitres in one unit, to turn a typed amount back. */
  size: number;
}

// Pasted recipes are read with the same three, so "1 cup water" comes back as 1 cup.
export const OZ = 28.35;
export const LB = 453.6;
export const CUP = 250;
const TSP = 5;
const TBSP = 15;

const CUPS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
const SPOONS = [0, 1 / 3, 1 / 2, 2 / 3, 1];
const QUARTERS = [0, 1 / 4, 1 / 2, 3 / 4, 1];

/** 1.6 → 1 2/3, when those are the fractions you can measure. */
const nearest = (n: number, fractions: number[]) => {
  const whole = Math.floor(n);
  const off = (fraction: number) => Math.abs(n - whole - fraction);
  return whole + fractions.reduce((best, fraction) => (off(fraction) < off(best) ? fraction : best));
};

/** What a kitchen scale shows. A pinch keeps its decimals, or it would be 0. */
const weighed = (n: number) => (n < 0.1 ? n : +n.toFixed(1));

const volume = (ml: number): Measure => {
  // Less than any spoon keeps its decimals, or it would be 0.
  if (ml < TBSP) return { amount: nearest(ml / TSP, CUPS) || ml / TSP, unit: "tsp", size: TSP };
  if (ml < 4 * TBSP) return { amount: nearest(ml / TBSP, SPOONS), unit: "tbsp", size: TBSP };
  const cups = nearest(ml / CUP, CUPS);
  // 100 ml is 7 tablespoons: 1/3 cup would leave out a sixth of it.
  if (ml < CUP && Math.abs(cups * CUP - ml) > 0.07 * ml) return { amount: Math.round(ml / TBSP), unit: "tbsp", size: TBSP };
  return { amount: cups, unit: cups > 1 ? "cups" : "cup", size: CUP };
};

/** Only these change: spoons are the same in both, and a can is a can. */
export const canSwitch = (quantity: number, unit: string) => quantity > 0 && (unit === "g" || unit === "ml");

/** An amount as it is shown. Weight stays weight and volume stays volume, as a cup of flour is not a cup of rice. */
export const inUnits = (quantity: number, unit: string, units: Units): Measure => {
  if (units === "metric" || !canSwitch(quantity, unit)) return { amount: quantity, unit, size: 1 };
  // Scaling can leave 59.9999999.
  const q = +quantity.toFixed(3) || quantity;
  if (unit === "ml") return volume(q);
  // 450 g and not 453.6: that is how a pasted pound is kept.
  return q >= 450 ? { amount: weighed(q / LB), unit: "lb", size: LB } : { amount: weighed(q / OZ), unit: "oz", size: OZ };
};

// Ovens go in steps of 25 °F. Below that the number matters: 74 °C inside a chicken is 165 °F.
const fahrenheit = (c: number) => {
  const f = (c * 9) / 5 + 32;
  return String(c >= 120 ? Math.round(f / 25) * 25 : Math.round(f));
};

// Tins come in whole inches.
const inches = (cm: number) => {
  const n = cm / 2.54;
  return n >= 4 ? String(Math.round(n)) : formatQuantity(nearest(n, QUARTERS)) || "1/8";
};

const NUMBER = String.raw`\d+(?:[.,]\d{1,2})?`;
const FRACTION = "¼-¾⅐-⅞";

/** Rewrites every "180°C", "20×20 cm" and "400-500 g". A number without a unit has the last one's.
 *  "250 ml (1 cup)" gives both already, so it stays as it is. */
const rewrite = (
  text: string,
  { unit, between, us: other, sign = "" }: { unit: string; between: string; us: string; sign?: string },
  convert: (n: number, unit: string) => [amount: string, unit: string],
) => {
  // Not part of a word, a web address, a fraction or 1,000.
  const list = new RegExp(
    String.raw`(?:\b([Aa])n? )?(?<![\w.,/–-])(?:${sign}${NUMBER}(?: ?(?:${unit}))? ?(?:${between}) ?){0,3}${sign}${NUMBER} ?(${unit})(?![\p{L}\d])`,
    "gu",
  );
  // The dash in "180-200" is not a minus.
  const one = new RegExp(String.raw`((?:(?<=^|(?:${between}) ?)${sign})?${NUMBER})(?: ?(${unit}))?`, "gu");
  // "(", " milk (", "/", " or ", "(about ": what stands between the two when a text gives both.
  const beside = String.raw`(?:(?: \p{L}+){0,3} ?\((?:[^()]*, ?)?| fan ?/| ?[/=]| or) ?(?:(?:about|approx\.?|or) |~ ?)?`;
  const before = new RegExp(String.raw`[\d${FRACTION}] ?-?(?:${other})${beside}$`, "iu");
  const after = new RegExp(String.raw`^${beside}-?[\d${FRACTION}][\d\s.,/x×–${FRACTION}-]*(?:${other})`, "iu");
  return text.replace(list, (found: string, article: string | undefined, last: string, at: number) => {
    if (before.test(text.slice(Math.max(0, at - 50), at)) || after.test(text.slice(at + found.length, at + found.length + 50))) return found;
    const all = article ? found.slice(found.indexOf(" ") + 1) : found;
    const numbers = [...all.matchAll(one)].map(([, n, own]) => convert(Number(n.replace(",", ".")), own ?? last));
    const lastUnit = numbers[numbers.length - 1][1];
    let i = 0;
    const us = all.replace(one, (_, __, own?: string) => {
      const [amount, unit] = numbers[i++];
      return own || unit !== lastUnit ? amount + unit : amount;
    });
    // "a 20 cm tin" is "an 8 inch tin".
    return article ? `${article}${/^(?:8|1[18](?!\d))/.test(us) ? "n" : ""} ${us}` : us;
  });
};

const CELSIUS = {
  unit: String.raw`(?:°|º|degrees?) ?C(?:elsius)?|(?<=\d\d ?)C`,
  between: "-|–|to|/",
  us: String.raw`(?:°|º|degrees?)? ?F(?:ahrenheit)?(?!\p{L})`,
  sign: "-?",
};
const CENTIMETRES = { unit: "cm|mm", between: "x|×|by|-|–|to", us: String.raw`inch(?:es)?|["”″]` };
// Longest first, or "litres" would be read as "l".
const AMOUNT = {
  unit: "kg|grams?|g|m[lL]|litres?|liters?|[lL]",
  between: "-|–|to",
  us: String.raw`(?:fl ?)?oz|ounces?|lbs?|pounds?|cups?`,
};

/** A step or note with its temperatures, sizes and amounts switched. */
export const textInUnits = (text: string, units: Units): string => {
  if (units === "metric") return text;
  return rewrite(
    rewrite(
      rewrite(text, CELSIUS, (c) => [fahrenheit(c), "°F"])
        // 170 and 180 °C are the same oven step.
        .replace(/\b(\d+)(?:-|–| to )\1°F/g, "$1°F"),
      CENTIMETRES,
      (n, unit) => [inches(unit === "mm" ? n / 10 : n), " inch"],
    ),
    AMOUNT,
    (n, word) => {
      const large = /^(?:kg|l)/i.test(word) ? 1000 : 1;
      const { amount, unit } = inUnits(n * large, /^k?g/.test(word) ? "g" : "ml", "US");
      return [formatQuantity(amount), ` ${unit}`];
    },
  );
};
