import { describe, expect, test } from "vitest";
import { formatQuantity } from "./amounts.ts";
import { parseIngredient } from "./import/ingredients.ts";
import { metricStep } from "./import/steps.ts";
import { inUnits, textInUnits } from "./units.ts";

const shown = (quantity: number, unit: string, units: "metric" | "US" = "US") => {
  const { amount, unit: word } = inUnits(quantity, unit, units);
  return `${formatQuantity(amount)} ${word}`.trim();
};

describe("an amount in US units", () => {
  test.each([
    [3, "g", "0.1 oz"],
    [1, "g", "0.04 oz"],
    [0.1, "g", "0.004 oz"],
    [100, "g", "3 1/2 oz"],
    [300, "g", "10.6 oz"],
    [449, "g", "15.8 oz"],
    // A pasted "1 lb" is kept as 450 g.
    [450, "g", "1 lb"],
    [1200, "g", "2.6 lb"],
    [0.3, "ml", "0.06 tsp"],
    [5, "ml", "1 tsp"],
    [15, "ml", "1 tbsp"],
    [20, "ml", "1 1/3 tbsp"],
    [60, "ml", "1/4 cup"],
    [80, "ml", "1/3 cup"],
    [125, "ml", "1/2 cup"],
    [250, "ml", "1 cup"],
    [400, "ml", "1 2/3 cups"],
    [1400, "ml", "5 2/3 cups"],
    // Too far from any measuring cup.
    [100, "ml", "7 tbsp"],
    [150, "ml", "10 tbsp"],
  ])("%d %s is %s", (quantity, unit, us) => {
    expect(shown(quantity, unit)).toBe(us);
  });

  test.each([[2, "tbsp"], [1.5, "tsp"], [2, "cans"], [1, "handful"], [4, "cloves"], [3, ""], [0, "g"]])(
    "%d %j stays as it is",
    (quantity, unit) => {
      expect(inUnits(quantity, unit, "US")).toEqual({ amount: quantity, unit, size: 1 });
    },
  );

  test("metric is what the recipe says", () => {
    expect([shown(1400, "ml", "metric"), shown(3, "g", "metric")]).toEqual(["1400 ml", "3 g"]);
  });

  test("the size of the unit turns what a person types back into metric", () => {
    const back = (quantity: number, unit: string, typed: number) => Math.round(typed * inUnits(quantity, unit, "US").size);
    expect([back(300, "g", 8), back(1200, "g", 2), back(250, "ml", 2), back(30, "ml", 3), back(5, "ml", 2)]).toEqual([227, 907, 500, 45, 10]);
  });

  test("a hair under a limit, after scaling, is the limit", () => {
    expect(shown(59.9999999, "ml")).toBe("1/4 cup");
  });

  test.each(["1/4 cup", "1/3 cup", "1/2 cup", "3/4 cup", "1 cup", "2 1/2 cups", "4 cups"])("a pasted %s comes back", (cups) => {
    const { quantity, unit } = parseIngredient(`${cups} water`);
    expect(shown(quantity, unit)).toBe(cups);
  });
});

describe("a text in US units", () => {
  test.each([
    ["Bake at 180°C for 50-60 minutes.", "Bake at 350°F for 50-60 minutes."],
    ["Heat to 200 C.", "Heat to 400°F."],
    ["Bake at 180-190 degrees C.", "Bake at 350-375°F."],
    ["Bake at 180°C to 200°C.", "Bake at 350°F to 400°F."],
    // One oven step apart from nothing: 170 and 180 are both 350.
    ["Bake at 170-180°C.", "Bake at 350°F."],
    ["Bake at 180C/160C fan.", "Bake at 350°F/325°F fan."],
    ["Grease an 18 cm tin, a 28 cm tin and an 800 g tin.", "Grease a 7 inch tin, an 11 inch tin and a 1.8 lb tin."],
    ["Pound 100 g of garlic in a cup.", "Pound 3 1/2 oz of garlic in a cup."],
    ["Cook to 74°C inside.", "Cook to 165°F inside."],
    ["Keep at 4°C, or freeze at -18°C.", "Keep at 39°F, or freeze at 0°F."],
    ["Keep at -20 to -18°C.", "Keep at -4 to 0°F."],
    ["Keep at -20–-18°C, not -5-0°C.", "Keep at -4–0°F, not 23-32°F."],
    // Only the amount that gives both stays.
    ["Add 100 g flour and 1 cup water.", "Add 3 1/2 oz flour and 1 cup water."],
    ["Add 1 cup water and 100 g flour.", "Add 1 cup water and 3 1/2 oz flour."],
    ["Add 250 ml (1 cup) milk, then 60 ml more.", "Add 250 ml (1 cup) milk, then 1/4 cup more."],
    ["Bake at 180°C (350°F), then at 200°C.", "Bake at 180°C (350°F), then at 400°F."],
    ["Use a 23 cm (9 inch) tin and 2 cm of batter.", "Use a 23 cm (9 inch) tin and 3/4 inch of batter."],
    ["Line a 20×20 cm dish.", "Line an 8×8 inch dish."],
    ["Roll to 30x20x5 cm.", "Roll to 12x8x2 inch."],
    ["Cut 2.5-5 cm pieces, 3 mm thick.", "Cut 1-2 inch pieces, 1/8 inch thick."],
    ["Cut into 1 cm cubes.", "Cut into 1/2 inch cubes."],
    ["Reserve 250 ml for every 4 servings.", "Reserve 1 cup for every 4 servings."],
    ["Add 100 g to 200 g flour.", "Add 3 1/2 oz to 7.1 oz flour."],
    ["Use 400-500 g rice and 1.5 litres water.", "Use 14.1 oz-1.1 lb rice and 6 cups water."],
  ])("%s", (metric, us) => {
    expect(textInUnits(metric, "US")).toBe(us);
    expect(textInUnits(metric, "metric")).toBe(metric);
  });

  test.each([
    "Bake at 180°C (350°F).",
    "Use a 23 cm (9 inch) tin.",
    "Add 250 ml (1 cup) water.",
    "Add 125 ml (½ cup) water.",
    "Add 1 cup (250 ml) water.",
    "Add 1 cup water (250 ml).",
    "Add 250 ml water (1 cup).",
    "Add 400 g/14 oz rice.",
    "Use a 20 x 30 cm (8 x 12 inch) tin.",
    "Add 1 cup (about 200 g) rice.",
    "Add 250 ml (approx. 1 cup) stock.",
    "Bake at 350°F (180°C, 160°C fan).",
    "Add 400-450 g (14-16 oz) rice.",
    "Add 2 cups or 500 ml stock.",
    "Bake at 180C/160C fan/350F.",
    "Bake at 350°F/180°C.",
    "See example.com/udon-noodles-250g/",
    "Add 1,000 g rice.",
    "Add 2 C of rice and 1/2 l water.",
    "Fry for 5 minutes with 2 tbsp oil, 3 cloves and 1 can.",
  ])("%s stays as it is", (text) => {
    expect(textInUnits(text, "US")).toBe(text);
  });

  test.each([250, 275, 300, 325, 350, 375, 400, 425, 450, 475, 500, 165, 145])("a pasted %d°F comes back", (f) => {
    expect(textInUnits(metricStep(`Heat to ${f}°F.`), "US")).toBe(`Heat to ${f}°F.`);
  });
});
