import { describe, expect, test } from "vitest";
import { parseIngredient } from "./ingredients.ts";

describe("reads the amount, unit and name", () => {
  test.each([
    ["400g plain flour", 400, "g", "plain flour"],
    ["1/2 tsp salt", 0.5, "tsp", "salt"],
    ["½ tsp salt", 0.5, "tsp", "salt"],
    ["1 1/2 tbsp soy sauce", 1.5, "tbsp", "soy sauce"],
    ["1⅛ tsp salt", 1.125, "tsp", "salt"],
    ["1,5 kg de patatas", 1500, "g", "patatas"],
    ["2 onions, diced", 2, "", "onions, diced"],
    ["3 cloves garlic", 3, "clove", "garlic"],
    ["4 cloves", 4, "", "cloves"],
    ["3 dientes de ajo", 3, "clove", "ajo"],
    ["2 cucharadas de aceite", 2, "tbsp", "aceite"],
    ["1 (400 g) can chickpeas", 1, "can", "chickpeas (400 g)"],
    ["1 can (400 ml) coconut milk", 1, "can", "coconut milk (400 ml)"],
    ["Flour: 200 g", 200, "g", "Flour"],
    ["3 cups water (divided)", 750, "ml", "water (divided)"],
  ])("%s", (line, quantity, unit, name) => {
    expect(parseIngredient(line)).toEqual({ name, quantity, unit });
  });
});

describe("changes cups, oz and lb to metric", () => {
  test.each([
    ["1/2 cup water", 125, "ml", "water"],
    ["1 taza de caldo de verduras", 250, "ml", "caldo de verduras"],
    ["8 fl. oz. milk", 240, "ml", "milk"],
    ["8 oz milk", 240, "ml", "milk"],
    ["8 oz cream cheese", 230, "g", "cream cheese"],
    ["1 lb potatoes", 450, "g", "potatoes"],
    ["8 oz dry white wine", 240, "ml", "dry white wine"],
    ["1 cup milk or milk powder", 250, "ml", "milk or milk powder"],
    // Dry forms are weighed.
    ["1 oz powdered milk", 30, "g", "powdered milk"],
    ["1 oz nonfat dry milk", 30, "g", "nonfat dry milk"],
    ["1 oz dried skimmed milk", 30, "g", "dried skimmed milk"],
    ["1 oz milk, powdered", 30, "g", "milk, powdered"],
    ["1 oz coconut milk powder", 30, "g", "coconut milk powder"],
    ["1 oz leche en polvo", 30, "g", "leche en polvo"],
    // The line already says it in metric.
    ["1 cup (120 g) flour", 120, "g", "flour"],
    ["1 cup flour (120 g)", 120, "g", "flour"],
    ["200g/7oz plain flour", 200, "g", "plain flour"],
    ["1 tbsp (15 ml) olive oil", 1, "tbsp", "olive oil"],
  ])("%s", (line, quantity, unit, name) => {
    expect(parseIngredient(line)).toEqual({ name, quantity, unit });
  });
});

test.each(["cups of rice", "cups powdered milk", "cups milk powder"])("2 %s stays in cups, because its weight is not known", (name) => {
  expect(parseIngredient(`2 ${name}`)).toEqual({ name, quantity: 2, unit: "", cups: true });
});

test.each([
  ["1-2 tbsp lime juice", 1],
  ["2 to 3 tbsp lime juice", 2],
  ["1/4–1/3 tbsp lime juice", 0.25],
])("%s uses the lower amount and says so", (line, quantity) => {
  expect(parseIngredient(line)).toEqual({ name: "lime juice", quantity, unit: "tbsp", range: true });
});

test.each([
  "salt to taste",
  "Juice of 1 lemon",
  "1-1/2 cups milk",
  "1,000 g flour",
  "1.000 g harina",
  "1/0 cup milk",
  "1 cup + 2 tbsp flour",
  "2 x 400g tins chickpeas",
  "1 14-oz can chickpeas",
  "1 1/2-inch piece ginger",
  "2% milk",
  "00 flour",
  "10 minutes",
  "200 g",
])("%s is kept whole, with no amount", (line) => {
  expect(parseIngredient(line)).toEqual({ name: line, quantity: 0, unit: "" });
});
