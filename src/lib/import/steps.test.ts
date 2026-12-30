import { expect, test } from "vitest";
import { linkSteps, metricStep } from "./steps.ts";

test.each([
  ["Bake at 350°F.", "Bake at 180°C."],
  ["Bake at 350-375 degrees F.", "Bake at 180-190°C."],
  // Below oven heat every degree counts.
  ["Cook to 165 °F inside.", "Cook to 74°C inside."],
  ["Heat to 180°C (350°F).", "Heat to 180°C."],
  ["Heat to 350F/175C.", "Heat to 175C."],
  ["Use a 9-inch tin.", "Use a 23 cm tin."],
  ["Use a 9-inch (22 cm) tin.", "Use a 22 cm tin."],
  ["Roll to 12x8x2 inches.", "Roll to 30x20x5 cm."],
  ["Cut into ½ inch cubes.", "Cut into 1.3 cm cubes."],
  ["Cut it 1 to 2 in thick.", "Cut it 2.5-5 cm thick."],
  // Not inches.
  ["Put 2 in the pan.", "Put 2 in the pan."],
])("%s", (step, metric) => {
  expect(metricStep(step)).toBe(metric);
});

const link = (names: string[], methods: string[]) =>
  Object.fromEntries(linkSteps(names.map((name) => ({ name, quantity: 1 })), methods).map((steps, i) => [names[i], steps]));

test("links an ingredient to the steps that say its name, or the end of it", () => {
  const steps = ["Rinse the rice.", "Mix the vinegar and tomato.", "Pour it over the rice with the thyme."];
  expect(link(["sushi rice", "rice vinegar", "tomatoes, chopped", "sprigs fresh thyme", "tofu"], steps)).toEqual({
    "sushi rice": [1, 3],
    "rice vinegar": [2],
    "tomatoes, chopped": [2],
    "sprigs fresh thyme": [3],
    tofu: [],
  });
});

test("the longest name wins", () => {
  expect(link(["water", "sparkling water"], ["Boil the water.", "Top with sparkling water."])).toEqual({
    water: [1],
    "sparkling water": [2],
  });
});

test("a common word alone is not a mention", () => {
  expect(link(["soy sauce", "brown mustard"], ["Simmer the sauce and bake until golden brown."])).toEqual({
    "soy sauce": [],
    "brown mustard": [],
  });
});

test("falls back to a word only one ingredient has", () => {
  expect(link(["dried hibiscus flowers"], ["Add the hibiscus."])).toEqual({ "dried hibiscus flowers": [1] });
});

test("in Spanish the name comes first", () => {
  expect(link(["lenteja pardina", "limones"], ["Lava las lentejas con el agua.", "Añade el limón y la sal."])).toEqual({
    "lenteja pardina": [1],
    limones: [2],
  });
});

test("a line with several things is linked to each of them", () => {
  expect(linkSteps([{ name: "Salt and pepper", quantity: 0 }], ["Add salt.", "Stir.", "Add pepper."])).toEqual([[1, 3]]);
});
