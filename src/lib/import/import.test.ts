import { describe, expect, test } from "vitest";
import { fromPage, fromText } from "./import.ts";

const ADDRESS = "https://example.com/soup";
const page = (data: unknown, body = "") =>
  `<html><head><script type="application/ld+json">${JSON.stringify(data)}</script></head><body>${body}</body></html>`;

const soup = {
  "@type": "Recipe",
  name: "Leek Soup",
  author: { "@type": "Person", name: "Ana" },
  recipeYield: "4",
  recipeIngredient: ["2 leeks", "1 cup water"],
  recipeInstructions: ["Slice the leeks.", "Add the water."],
};
const read = {
  name: "Leek Soup",
  source: ADDRESS,
  creator: "Ana",
  servings: 4,
  ingredients: [
    { name: "leeks", quantity: 2, unit: "", steps: [1] },
    { name: "water", quantity: 250, unit: "ml", steps: [2] },
  ],
  methods: ["Slice the leeks.", "Add the water."],
  check: [],
};

describe("a page with recipe data", () => {
  test.each([
    ["on its own", soup],
    ["in a list", [{ "@type": "WebSite", name: "Site" }, soup]],
    ["in a @graph", { "@graph": [{ "@type": "WebPage" }, soup] }],
    ["with several types", { ...soup, "@type": ["NewsArticle", "Recipe"] }],
    ["with a full type address", { ...soup, "@type": "http://schema.org/Recipe" }],
    ["with the author elsewhere", { "@graph": [{ ...soup, author: { "@id": "#ana" } }, { "@id": "#ana", name: "Ana" }] }],
    ["with double brackets", { ...soup, recipeIngredient: ["2 leeks", "1 cup water ((cold))"] }, "water (cold)"],
    ["with several yields", { ...soup, recipeYield: ["4", "4 (Servings)"] }],
    ["with a yield in words", { ...soup, recipeYield: "Serves 4 people" }],
    ["with steps in one text", { ...soup, recipeInstructions: "Slice the leeks.\nAdd the water." }],
    ["with numbered steps on one line", { ...soup, recipeInstructions: "1. Slice the leeks. 2. Add the water." }],
    ["with steps as HTML", { ...soup, recipeInstructions: "<ol><li>Slice the leeks.</li><li><p>Add the <b>water</b>.</p></li></ol>" }],
    [
      "with HowToStep",
      { ...soup, recipeInstructions: [{ "@type": "HowToStep", text: "Slice the leeks." }, { "@type": "HowToStep", name: "Add the water." }] },
    ],
  ])("%s", (_, data, water = "water") => {
    const ingredients = [read.ingredients[0], { ...read.ingredients[1], name: water }];
    expect(fromPage(page(data), ADDRESS)).toEqual({ ...read, ingredients });
  });

  test("keeps the steps of each section, and says the headings went", () => {
    const recipeInstructions = [
      { "@type": "HowToSection", name: "Prepare", itemListElement: [{ "@type": "HowToStep", text: "Slice the leeks." }] },
      { "@type": "HowToSection", name: "Cook", itemListElement: [{ "@type": "HowToStep", text: "Add the water." }] },
    ];
    expect(fromPage(page({ ...soup, recipeInstructions }), ADDRESS)).toEqual({
      ...read,
      check: ["We left out these headings and put everything in one list: Prepare; Cook."],
    });
  });

  test("a broken block beside a good one is skipped", () => {
    expect(fromPage(`<script type="application/ld+json">{"@type": "Recipe", </script>${page(soup)}`, ADDRESS)).toEqual(read);
  });

  test("a line break inside a string is forgiven", () => {
    const broken = page(soup).replace("Slice the leeks.", "Slice\nthe leeks.");
    expect(fromPage(broken, ADDRESS)).toEqual(read);
  });

  test("returns plain text, even when the HTML is hidden", () => {
    const data = {
      ...soup,
      name: "Leek &amp; &lt;b&gt;Soup&lt;/b&gt;",
      recipeIngredient: ["2 leeks<script>alert(1)</script>", "&frac12; cup water"],
      recipeInstructions: ["Slice &amp;lt;img src=x onerror=alert(1)&amp;gt;the leeks.", "Add <<b>i>the water at 5 < 6."],
    };
    // "</script>" inside the data would end the block, as in a browser, so real pages escape it.
    const html = page(data).replace("alert(1)</script>", "alert(1)<\\/script>");
    expect(fromPage(html, ADDRESS)).toEqual({
      ...read,
      name: "Leek & Soup",
      ingredients: [read.ingredients[0], { name: "water", quantity: 125, unit: "ml", steps: [2] }],
      methods: ["Slice the leeks.", "Add i>the water at 5 < 6."],
    });
  });

  test("says what is missing instead of guessing", () => {
    const data = { "@type": "Recipe", name: "Rice", recipeYield: "4 cups rice", recipeIngredient: ["2 cups rice", "1-2 tbsp oil", "1 1/2-inch piece ginger"] };
    expect(fromPage(page(data), "javascript:alert(1)")).toEqual({
      name: "Rice",
      source: null,
      creator: null,
      servings: null,
      ingredients: [
        { name: "cups rice", quantity: 2, unit: "", steps: [] },
        { name: "oil", quantity: 1, unit: "tbsp", steps: [] },
        { name: "1 1/2-inch piece ginger", quantity: 0, unit: "", steps: [] },
      ],
      methods: [],
      check: [
        "We could not find the steps.",
        "The page says it makes “4 cups rice”, not how many it serves.",
        "We could not read these amounts, so we kept the text: 1 1/2-inch piece ginger.",
        "We used the lower amount of: 1-2 tbsp oil.",
        "Still in cups, because the weight depends on the food: 2 cups rice.",
      ],
    });
  });
});

describe("a page without recipe data", () => {
  test("reads the lists under the headings and stops at the footer", () => {
    const html = `<head><title>Lentejas - Mi Cocina</title><meta property="og:title" content="Lentejas - Mi Cocina">
      <meta property="og:site_name" content="Mi Cocina"><meta name="author" content="Ana"></head>
      <nav><li>Recetas</li></nav><h1>Lentejas</h1><p>Para 2 personas</p>
      <h2>Ingredientes</h2><ul><li>1 puerro</li><li><p>400 g de lentejas</p></li></ul>
      <h2>Elaboraci&oacute;n</h2><ol><li>Pica el puerro.</li><li>A&ntilde;ade las lentejas y el agua.</li></ol>
      <p>Compra mi libro</p><p>Contacto</p><p>Aviso legal</p><p>Inicio</p><ul><li>Cookies</li></ul>`;
    expect(fromPage(html, ADDRESS)).toEqual({
      name: "Lentejas",
      source: ADDRESS,
      creator: "Ana",
      servings: 2,
      ingredients: [
        { name: "puerro", quantity: 1, unit: "", steps: [1] },
        { name: "lentejas", quantity: 400, unit: "g", steps: [2] },
      ],
      methods: ["Pica el puerro.", "Añade las lentejas y el agua."],
      check: ["We stopped reading the steps at “Compra mi libro”: check nothing is missing."],
    });
  });

  test("reads the words under a video", () => {
    const text = "Tofu\n\nIngredients:\n1 block tofu\n\nMethod:\n1. Fry the tofu.\n2. Eat the tofu.";
    const html = `<meta property="og:title" content="Best Tofu"><script>var a = {"shortDescription":${JSON.stringify(text)}};</script>`;
    expect(fromPage(html, ADDRESS)).toEqual({
      name: "Best Tofu",
      source: ADDRESS,
      creator: null,
      servings: null,
      ingredients: [{ name: "block tofu", quantity: 1, unit: "", steps: [1, 2] }],
      methods: ["Fry the tofu.", "Eat the tofu."],
      check: ["We could not find how many it serves."],
    });
  });

  test.each([
    ["an error page", "<h1>404</h1><p>Page not found</p>"],
    ["a shop", "<h1>Shop</h1><ul><li>200 g coffee</li><li>1 kg rice</li><li>500 ml oil</li></ul><p>Free delivery on orders today.</p>"],
    ["a manual", "<h2>Instructions</h2><ol><li>Open the box.</li><li>Fit the legs.</li></ol>"],
    ["nothing", ""],
  ])("%s is not a recipe", (_, html) => {
    expect(fromPage(html, ADDRESS)).toBeNull();
  });
});

describe("pasted text", () => {
  const pancakes = {
    name: "Pancakes",
    source: null,
    creator: null,
    servings: 2,
    ingredients: [
      { name: "flour", quantity: 200, unit: "g", steps: [1] },
      { name: "milk", quantity: 300, unit: "ml", steps: [1] },
      { name: "salt", quantity: 0, unit: "", steps: [2] },
    ],
    methods: ["Mix the flour and milk.", "Add salt and fry."],
    check: [],
  };

  test.each([
    ["plain", "Pancakes\nServes 2\n\nIngredients\n200g flour\n300ml milk\nsalt\n\nMethod\nMix the flour and milk.\nAdd salt and fry."],
    ["bulleted", "Pancakes\n\nIngredients (serves 2):\n- 200g flour\n• 300ml milk\n* salt\n\nDirections:\n- Mix the flour and milk.\n- Add salt and fry."],
    ["numbered", "Pancakes 🥞\nServes 2\nINGREDIENTS\n200g flour\n300ml milk\nsalt\nINSTRUCTIONS\n1. Mix the flour\nand milk.\n2) Add salt and fry."],
    ["with number emoji", "Pancakes\nServes 2\nIngredients\n200g flour\n300ml milk\nsalt\nSteps\n1️⃣ Mix the flour and milk.\n2️⃣ Add salt and fry."],
    ["Markdown", "# Pancakes\nServes 2\n## Ingredients\n- 200g flour\n- 300ml milk\n- salt\n## Method\n1. Mix the flour and milk.\n2. Add salt and fry.\n## Notes\nEat them hot."],
    ["Windows lines", "Pancakes\r\nServes 2\r\nIngredients\r\n200g flour\r\n300ml milk\r\nsalt\r\nMethod\r\nMix the flour and milk.\r\nAdd salt and fry."],
    ["with no heading for the steps", "Pancakes\nServes 2\nIngredients\n200g flour\n300ml milk\nsalt\n1. Mix the flour and milk.\n2. Add salt and fry."],
  ])("%s", (_, text) => {
    const result = fromText(text);
    expect({ ...result, name: result?.name.replace(" 🥞", "") }).toEqual(pancakes);
  });

  test.each([
    ["one line", "in cold water for 5 minutes.", "Cool the eggs in cold water for 5 minutes."],
    ["two lines", "in cold water\nfor 5 minutes.\nPrint this recipe.", "Cool the eggs in cold water for 5 minutes."],
    ["a line from a number", "5 minutes in cold water.", "Cool the eggs 5 minutes in cold water."],
    ["a footer", "Print this recipe.\nin cold water.", "Cool the eggs"],
    ["a footer in small letters", "share on facebook\nprint", "Cool the eggs"],
    ["a link", "https://example.com/eggs.", "Cool the eggs"],
  ])("after the last numbered step: %s", (_, after, last) => {
    const result = fromText(`Eggs\nIngredients\n2 eggs\n1 tsp salt\nMethod\n1. Boil the eggs.\n2. Cool the eggs\n${after}`);
    expect(result?.methods).toEqual(["Boil the eggs.", last]);
  });

  test("a small-letter line after a finished last step is not part of it", () => {
    const result = fromText("Eggs\nIngredients\n2 eggs\n1 tsp salt\nMethod\n1. Boil the eggs.\n2. Cool the eggs.\nmade by a friend.");
    expect(result?.methods).toEqual(["Boil the eggs.", "Cool the eggs."]);
  });

  test("Spanish headings", () => {
    expect(fromText("Tortilla\nRaciones: 4\nIngredientes:\n3 huevos\n1 cucharadita de sal\nPreparación:\nBate los huevos con la sal.")).toEqual({
      name: "Tortilla",
      source: null,
      creator: null,
      servings: 4,
      ingredients: [
        { name: "huevos", quantity: 3, unit: "", steps: [1] },
        { name: "sal", quantity: 1, unit: "tsp", steps: [1] },
      ],
      methods: ["Bate los huevos con la sal."],
      check: [],
    });
  });

  test("a caption without headings, up to the line that ends it", () => {
    const text = "Tofu tacos\nRECIPE (3-4 servings):\n-400g tofu\nShred the tofu with a grater.\n-1 tbsp oil\n-a bunch parsley\n-1 tsp cumin\n-salt to taste\nFry it in the oil.\n-\nTofu-Tacos\n-400g fester Tofu";
    expect(fromText(text)).toEqual({
      name: "Tofu tacos",
      source: null,
      creator: null,
      servings: 3,
      ingredients: [
        { name: "tofu", quantity: 400, unit: "g", steps: [1] },
        { name: "oil", quantity: 1, unit: "tbsp", steps: [2] },
        { name: "a bunch parsley", quantity: 0, unit: "", steps: [] },
        { name: "cumin", quantity: 1, unit: "tsp", steps: [] },
        { name: "salt to taste", quantity: 0, unit: "", steps: [] },
      ],
      methods: ["Shred the tofu with a grater.", "Fry it in the oil."],
      check: [
        "It serves 3 to 4: we used 3.",
        "No step mentions: a bunch parsley; cumin; salt to taste.",
        "There were no headings, so we guessed which lines are ingredients and which are steps.",
      ],
    });
  });

  test("only a heading for the steps: the ingredients are the amounts above it", () => {
    const result = fromText("Sauce\nI love this one\n2 tbsp soy sauce\n1 tsp sugar\nDirections:\nMix the soy sauce and sugar.");
    expect(result?.ingredients).toEqual([
      { name: "soy sauce", quantity: 2, unit: "tbsp", steps: [1] },
      { name: "sugar", quantity: 1, unit: "tsp", steps: [1] },
    ]);
  });

  test.each(["", "Hello there", "My 3 favourite films\n1. Alien\n2. Heat\n3. Up", "0:00 Intro\n1:32 The tortillas\n2:25 Making rice"])(
    "%j is not a recipe",
    (text) => {
      expect(fromText(text)).toBeNull();
    },
  );
});

test("anything past 2 MB is left out, and it says so", () => {
  const text = `Eggs\nServes 1\nIngredients\n2 eggs\nMethod\nBoil the eggs.\nNotes\n`;
  const result = fromText(text + " ".repeat(2_000_000));
  expect(result).toEqual({
    name: "Eggs",
    source: null,
    creator: null,
    servings: 1,
    ingredients: [{ name: "eggs", quantity: 2, unit: "", steps: [1] }],
    methods: ["Boil the eggs."],
    check: ["It was too long, so we only read the first part."],
  });
  expect(fromText(" ".repeat(2_000_000) + text)).toBeNull();
});
