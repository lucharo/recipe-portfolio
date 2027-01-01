import { describe, expect, test } from "vitest";
import { Cooking } from "../cooking.svelte.ts";
import { add, estimate, foodFor, gramsIn } from "./estimate.ts";
import { foods, nothing } from "./foods.ts";
import { findRecipe, recipes } from "./recipes.ts";

/** Everything the estimates do without. A new recipe that is not here has to be in the table in full. */
const LEFT_OUT: Record<string, { nutrition?: string[]; cost?: string[] }> = {
  "black-bean-chocolate-brownie": {
    nutrition: ["lions mane mushroom powder", "chaga mushroom powder"],
    cost: ["chaga mushroom powder"],
  },
  "cilantro-scotch-bonnet-tempeh": { nutrition: ["oil for frying"], cost: ["oil for frying"] },
  "tempeh-bolognese": { nutrition: ["fresh basil"], cost: ["fresh basil"] },
  tomyum: { cost: ["lemongrass", "kaffir lime leaves"] },
  "vegan-paella": {
    nutrition: ["olive oil", "crushed tomato", "paella seasoning", "rosemary (optional)"],
    cost: ["olive oil", "crushed tomato", "rosemary (optional)"],
  },
};

describe.each(recipes.map((r) => [r.slug, r] as const))("%s", (slug, recipe) => {
  test("has every ingredient, in its unit, in foods.ts", () => {
    const missing = recipe.ingredients.filter((i) => {
      if (nothing.includes(i.name)) return false;
      const food = foodFor(i);
      return !food || (i.quantity > 0 && gramsIn(food, i.unit, i.name) === undefined);
    });
    expect(missing.map((i) => `${i.name} (${i.unit})`)).toEqual([]);
  });

  test("leaves out only what is known to be missing", () => {
    const { nutrition, cost } = add(recipe.ingredients).leftOut;
    expect({ nutrition, cost }).toEqual({ nutrition: [], cost: [], ...LEFT_OUT[slug] });
  });

  test("comes to an amount a person could eat and pay for", () => {
    const one = estimate(recipe)!;
    // What is left out can be most of the dish.
    if (!one.leftOut.nutrition.length) expect(one.kcal).toBeGreaterThanOrEqual(100);
    expect(one.kcal).toBeLessThanOrEqual(1100);
    if (!one.leftOut.cost.length) expect(one.pounds).toBeGreaterThanOrEqual(0.2);
    expect(one.pounds).toBeLessThanOrEqual(6);
  });
});

const table = Object.entries(foods);
const measured = table.flatMap(([key, { nutrition }]) => ("per100g" in nutrition ? [[key, nutrition] as const] : []));
const sold = table.flatMap(([key, food]) => ("pounds" in food.price ? [[key, food, food.price] as const] : []));

/** Alcohol and acid have energy too. */
const MORE_ENERGY = ["whiteWine", "redWine", "riceVinegar", "ciderVinegar", "vanilla"];
/** Little of the carbohydrate in these can be used, so USDA counts less for it. */
const LESS_ENERGY = ["cacao", "bakingPowder"];

test.each(measured)("%s holds no more than 100 g in 100 g, and the energy that makes", (key, nutrition) => {
  const [kcal, protein, carbs, fat, fibre] = nutrition.per100g;
  // The carbohydrate from USDA has the fibre in it, and gives less energy for it.
  const usda = "usda" in nutrition;
  expect(protein + carbs + fat + (usda ? 0 : (fibre ?? 0))).toBeLessThanOrEqual(101);
  const energy = 4 * protein + 9 * fat + 4 * carbs + (fibre ?? 0) * (usda ? -2 : 2);
  if (MORE_ENERGY.includes(key)) expect(kcal).toBeGreaterThanOrEqual(energy);
  else if (LESS_ENERGY.includes(key)) expect(kcal).toBeLessThanOrEqual(energy);
  else expect(Math.abs(kcal - energy)).toBeLessThanOrEqual(Math.max(20, 0.25 * kcal));
});

// The ends are 1,000 times apart, so grams taken for kilograms cannot pass.
test.each(sold)("%s costs between 7p and £70 for 100 g", (_, food, price) => {
  const [amount, unit] = price.buys;
  const per100g = (price.pounds / (amount * gramsIn(food, unit)!)) * 100;
  expect(per100g).toBeGreaterThanOrEqual(0.07);
  expect(per100g).toBeLessThanOrEqual(70);
});

test("adds up baba ganoush as done by hand", () => {
  // 600 g aubergine, 30 g tahini, 27 g olive oil, 6 g garlic, 24 g lemon juice and 11.4 g parsley.
  const all = add(findRecipe("babaganoush")!.ingredients);
  expect(all.kcal).toBeCloseTo(150 + 178.5 + 238.68 + 8.94 + 5.28 + 4.104, 3);
  expect(all.protein).toBeCloseTo(5.88 + 5.1 + 0 + 0.3816 + 0.084 + 0.3386, 3);
  expect(all.carbs).toBeCloseTo(17.28 + 3.567 + 0 + 1.8576 + 1.584 + 0.3454, 3);
  expect(all.fat).toBeCloseTo(1.08 + 16.128 + 27 + 0.03 + 0.0576 + 0.0901, 3);
  expect(all.fibre).toBeCloseTo(18 + 2.79 + 0 + 0.126 + 0.072 + 0.3762, 3);
  expect(all.pounds).toBeCloseTo(1.9 + 0.325 + 0.1564 + 0.0295 + 0.175 + 0.19, 3);
  expect(estimate(findRecipe("babaganoush")!)).toEqual({
    kcal: 150,
    protein: 3,
    carbs: 6,
    fat: 11,
    fibre: 5,
    pounds: 0.7,
    leftOut: { nutrition: [], fibre: [], cost: [] },
    prices: ["January 2026", "December 2026"],
  });
});

test("takes the carbohydrate on a UK label as it is, since the fibre is not in it", () => {
  expect(add([{ name: "tempeh", quantity: 100, unit: "g" }])).toMatchObject({ kcal: 207, carbs: 1, fibre: 6.1 });
});

test("does not call a food free of fibre when nobody measured it", () => {
  expect(add([{ name: "coconut milk", quantity: 1, unit: "can" }]).leftOut).toEqual({
    nutrition: [],
    fibre: ["coconut milk"],
    cost: [],
  });
});

test("counts what is taken out before serving in the cost only", () => {
  const { kcal, pounds, leftOut } = add([{ name: "fresh galangal", quantity: 3, unit: "slices" }]);
  expect(kcal).toBe(0);
  expect(pounds).toBeCloseTo((2.15 / 114) * 6.6);
  expect(leftOut).toEqual({ nutrition: [], fibre: [], cost: [] });
});

test("leaves out an ingredient it has never heard of", () => {
  expect(add([{ name: "moon dust", quantity: 1, unit: "g" }]).leftOut).toEqual({
    nutrition: ["moon dust"],
    fibre: [],
    cost: ["moon dust"],
  });
});

test("tells a pepper from a teaspoon of pepper", () => {
  expect(foodFor({ name: "pepper", unit: "" })).toBe(foods.sweetPepper);
  expect(foodFor({ name: "pepper", unit: "tsp" })).toBe(foods.blackPepper);
});

test.each([
  ["a large onion", foods.onion, "", "large onion", 150],
  ["any other onion", foods.onion, "", "red onion", 110],
  ["more than one clove", foods.garlic, "cloves", "garlic", 3],
  ["a kilogram", foods.garlic, "kg", "garlic", 1000],
  ["a tablespoon, from the teaspoon", foods.turmeric, "tbsp", "turmeric", 9],
  ["a pinch, from the teaspoon", foods.paprika, "pinch", "paprika", 0.23],
  ["an amount that cannot be weighed", foods.basil, "", "fresh basil", null],
  ["a unit that is not in the table", foods.garlic, "crate", "garlic", undefined],
])("weighs %s", (_, food, unit, name, grams) => {
  const weight = gramsIn(food, unit, name);
  if (typeof grams === "number") expect(weight).toBeCloseTo(grams);
  else expect(weight).toBe(grams);
});

test("has nothing to say without a number of servings", () => {
  expect(estimate({ servings: null, ingredients: findRecipe("babaganoush")!.ingredients })).toBeNull();
});

test("a serving stays the same when you cook more, or type what you have", () => {
  const recipe = findRecipe("red-lentil-dahl")!;
  const cooking = new Cooking(recipe);
  const lentils = recipe.ingredients.find((i) => i.name === "red lentils")!;
  const cooked = () =>
    estimate({
      servings: cooking.servings,
      ingredients: recipe.ingredients.map((i) => ({ ...i, quantity: cooking.amount(i) })),
    });

  cooking.changeServings(1);
  expect(cooking.servings).toBe(5);
  expect(cooked()).toEqual(estimate(recipe));

  cooking.setAmount(lentils, 200);
  expect(cooking.servings).toBe(2);
  expect(cooked()).toEqual(estimate(recipe));
});
