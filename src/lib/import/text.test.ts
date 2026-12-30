import { describe, expect, test } from "vitest";
import { recipes } from "../server/recipes.ts";
import { fromPage, type ImportedRecipe } from "./import.ts";
import { readEdited, readRecipe, toText } from "./text.ts";

const soup: ImportedRecipe = {
  name: "Leek Soup",
  source: "https://example.com/soup",
  creator: "Ana",
  servings: 4,
  ingredients: [
    { name: "leeks", quantity: 2, unit: "", steps: [1] },
    { name: "cream", quantity: 0.5, unit: "tbsp", steps: [2] },
    { name: "salt", quantity: 0, unit: "", steps: [2] },
  ],
  methods: ["Slice the leeks.", "2 minutes later, add the cream and salt."],
  check: [],
};
const text = `Title: Leek Soup
Serves: 4
By: Ana
From: https://example.com/soup

Ingredients
2 leeks
1/2 tbsp cream
salt

Method
1. Slice the leeks.
2. 2 minutes later, add the cream and salt.
`;

test("writes a recipe as text, and reads that text as the same recipe", () => {
  expect(toText(soup)).toBe(text);
  expect(readRecipe(text)).toEqual(soup);
});

describe.each(recipes.map((recipe) => [recipe.slug, recipe] as const))("%s", (_, recipe) => {
  const { name, source, creator = null, servings, ingredients, methods } = recipe;

  test("comes back the same from its text", () => {
    const read = readRecipe(toText(recipe))!;
    expect([read.name, read.source, read.creator, read.servings, read.methods]).toEqual([name, source, creator, servings, methods]);
    // "1 pinch paprika" has no unit we know, so the word joins the name: compare what a person sees.
    // It also reads "2 cloves" as the unit "clove".
    const seen = (list: typeof ingredients) =>
      list.map((i) => [i.quantity, `${i.unit} ${i.name}`.trim().replace(/^(can|clove|handful)s /, "$1 ").replace("grams of", "g")]);
    expect(seen(read.ingredients)).toEqual(seen(ingredients));
    expect(readRecipe(toText(read))).toEqual(read);
  });

  test("keeps its links between ingredients and steps when the text did not change", () => {
    const before = { name, source, creator, servings, ingredients, methods, check: ["Check this."] };
    expect(readEdited(`${toText(before)}\n`, before)).toEqual(before);
  });
});

test.each([0.33, 0.333, 1.125, 0.2, 2.6, 1500, 12.5])("%d g comes back as the same amount", (quantity) => {
  const recipe = { ...soup, ingredients: [{ name: "leeks", quantity, unit: "g", steps: [1] }], methods: ["Slice the leeks."] };
  expect(readRecipe(toText(recipe))?.ingredients).toEqual(recipe.ingredients);
});

test("every amount we can read comes back the same to three decimals", () => {
  const amounts = Array.from({ length: 999 }, (_, i) => (i + 1) / 1000);
  for (let bottom = 2; bottom <= 99; bottom++) for (let top = 1; top < bottom; top++) amounts.push(+(1 + top / bottom).toFixed(3));
  const wrong = amounts.filter((quantity) => {
    const recipe = { ...soup, ingredients: [{ name: "salt", quantity, unit: "tsp", steps: [] }] };
    const [read] = readRecipe(toText(recipe))!.ingredients;
    return read.quantity !== quantity || read.name !== "salt";
  });
  expect(wrong).toEqual([]);
});

test("lines the page reader would skip are kept, because a person typed them", () => {
  const odd = { ...soup, name: "5 Method Soup", methods: ["Make the sauce:", "Step 2", "https://example.com/video"] };
  expect(readRecipe(toText(odd))).toMatchObject({ name: odd.name, methods: odd.methods });
});

test("a missing title and servings stay missing", () => {
  const page = `<script type="application/ld+json">{"@type": "Recipe", "recipeIngredient": ["1-2 leeks"], "recipeInstructions": "Boil the leeks."}</script>`;
  const read = fromPage(page, "https://example.com/soup")!;
  expect(readRecipe(toText(read))).toMatchObject({ name: "", servings: null, ingredients: read.ingredients, methods: read.methods });
});

describe("after an edit", () => {
  test("a changed line is read again and the rest stays", () => {
    const edited = text.replace("2 leeks", "3 leeks").replace("Serves: 4", "Serves: 6");
    expect(readEdited(edited, soup)).toEqual({ ...soup, servings: 6, ingredients: [{ ...soup.ingredients[0], quantity: 3 }, ...soup.ingredients.slice(1)] });
  });

  test("a new step moves the links with it", () => {
    const edited = text.replace("Method\n", "Method\nWash your hands.\n");
    expect(readEdited(edited, soup)?.ingredients.map((i) => i.steps)).toEqual([[2], [3], [3]]);
  });

  test("another recipe pasted over it keeps the link, and clearing the link removes it", () => {
    expect(readEdited("Eggs\nIngredients\n2 eggs\nMethod\nBoil the eggs.", soup)?.source).toBe(soup.source);
    expect(readEdited(text.replace("https://example.com/soup", ""), soup)?.source).toBeNull();
  });

  test("a link that is not a web address is dropped", () => {
    expect(readEdited(text.replace("https://example.com/soup", "javascript:alert(1)"), soup)?.source).toBeNull();
  });
});

describe("text the page reader cannot read", () => {
  test("works once the two headings are there", () => {
    expect(readRecipe("Toast\nbread\nToast the bread.")).toBeNull();
    expect(readRecipe("Toast\nIngredients\nbread\nMethod\nToast the bread.")).toMatchObject({
      name: "Toast",
      ingredients: [{ name: "bread", quantity: 0, unit: "", steps: [1] }],
      methods: ["Toast the bread."],
    });
    expect(readRecipe("Toast\nIngredients\nsliced bread")).toMatchObject({ name: "Toast", methods: [] });
  });

  test("headings with nothing under them are not a recipe", () => {
    expect(readRecipe("Ingredients\n\nMethod\n")).toBeNull();
  });
});
