import type { Estimate, Ingredient, Recipe } from "../types.ts";
import { type Food, foods, nothing, priceMonths } from "./foods.ts";

const ONE: Record<string, string> = { cans: "can", cloves: "clove", cubes: "cube", leaves: "leaf", slices: "slice", stalks: "stalk" };
const GRAMS: Record<string, number> = { g: 1, kg: 1000 };
/** Millilitres, so a food with the weight of one spoon has the weight of them all. */
const VOLUMES: Record<string, number> = { ml: 1, tsp: 5, tbsp: 15, l: 1000 };
/** Our own guess: a tenth of a teaspoon. */
const PINCH = 0.5;

const table = Object.values(foods);

/** Grams in one unit of a food. null: left out on purpose. undefined: the table has to say, and does not. */
export const gramsIn = (food: Food, unit: string, name = ""): number | null | undefined => {
  const { grams = {} } = food;
  const one = ONE[unit] ?? unit;
  if (GRAMS[one]) return GRAMS[one];
  if (one === "" && name in grams) return grams[name];
  if (one in grams) return grams[one];
  const ml = one === "pinch" ? PINCH : VOLUMES[one];
  const known = Object.keys(VOLUMES).find((measure) => grams[measure]);
  return ml && known ? (ml * grams[known]!) / VOLUMES[known] : undefined;
};

/** "pepper" is a spice by the teaspoon and a vegetable by the piece, so the unit has a say. */
export const foodFor = ({ name, unit }: Pick<Ingredient, "name" | "unit">) => {
  const named = table.filter((food) => food.names.includes(name));
  return named.find((food) => gramsIn(food, unit, name) !== undefined) ?? named[0];
};

/** kcal, protein, carbohydrate without fibre, fat and fibre. null: not known. */
const holds = ({ nutrition }: Food, grams: number) => {
  if ("none" in nutrition) return [0, 0, 0, 0, 0];
  if ("unknown" in nutrition || !grams) return null;
  const [kcal, protein, carbs, fat, fibre] = nutrition.per100g;
  const eaten = "usda" in nutrition ? carbs - (fibre ?? 0) : carbs;
  return [kcal, protein, eaten, fat, fibre].map((value) => value && (value * grams) / 100);
};

/** Pounds. null: not known. */
const costs = (food: Food, grams: number) => {
  const { price } = food;
  if ("none" in price) return 0;
  if ("unknown" in price || !grams) return null;
  const [amount, unit] = price.buys;
  return (price.pounds * grams) / (amount * gramsIn(food, unit)!);
};

/** What the whole recipe holds and costs, before any rounding. */
export const add = (ingredients: Pick<Ingredient, "name" | "quantity" | "unit">[]) => {
  const sums = [0, 0, 0, 0, 0];
  let pounds = 0;
  const leftOut: Estimate["leftOut"] = { nutrition: [], fibre: [], cost: [] };
  for (const { name, quantity, unit } of ingredients) {
    if (nothing.includes(name)) continue;
    const food = foodFor({ name, unit });
    // An amount of 0 is one the recipe leaves to the cook: "a generous pour".
    const grams = quantity * ((food && gramsIn(food, unit, name)) ?? 0);

    const held = food ? holds(food, grams) : null;
    held?.forEach((value, i) => (sums[i] += value ?? 0));
    if (!held) leftOut.nutrition.push(name);
    else if (held[4] === null) leftOut.fibre.push(name);

    const cost = food ? costs(food, grams) : null;
    if (cost === null) leftOut.cost.push(name);
    else pounds += cost;
  }
  const [kcal, protein, carbs, fat, fibre] = sums;
  return { kcal, protein, carbs, fat, fibre, pounds, leftOut };
};

const to = (step: number, n: number) => Math.round(n / step) * step;

/** One serving, rounded to what a guess like this can bear. null without a number of servings. */
export const estimate = ({ servings, ingredients }: Pick<Recipe, "servings" | "ingredients">): Estimate | null => {
  if (!servings) return null;
  const { kcal, protein, carbs, fat, fibre, pounds, leftOut } = add(ingredients);
  return {
    kcal: to(10, kcal / servings),
    protein: Math.round(protein / servings),
    carbs: Math.round(carbs / servings),
    fat: Math.round(fat / servings),
    fibre: Math.round(fibre / servings),
    pounds: to(10, (pounds / servings) * 100) / 100,
    leftOut,
    prices: priceMonths,
  };
};
