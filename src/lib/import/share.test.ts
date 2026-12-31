import { expect, test } from "vitest";
import { recipes } from "../server/recipes.ts";
import type { ImportedRecipe } from "./import.ts";
import { isShared, pack, sharedIn, unpack } from "./share.ts";

const soup: ImportedRecipe = {
  name: "Crème de poireaux 🥣",
  source: "https://example.com/soup",
  creator: "Zoë",
  servings: 2,
  ingredients: [{ name: "leeks", quantity: 0.333, unit: "g", steps: [1] }],
  methods: ["Cook at 180°C."],
  check: ["We used the first amount."],
};
const squeeze = async (text: string) => {
  const bytes = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
  return `r.${Buffer.from(bytes).toString("base64url")}.r`;
};

test("a shared recipe arrives as it was sent", async () => {
  const hash = (await pack(soup))!;
  expect(isShared(hash)).toBe(true);
  // Nothing a chat app would break a link on.
  expect(hash).toMatch(/^r\.[\w-]+\.r$/);
  expect(await unpack(hash)).toEqual(soup);
});

test("every recipe here fits in a link that apps do not cut", async () => {
  const lengths = await Promise.all(
    recipes.map(async ({ name, source, creator = null, servings, ingredients, methods }) =>
      (await pack({ name, source, creator, servings, ingredients, methods, check: [] }))!.length),
  );
  expect(Math.max(...lengths)).toBeLessThan(4000);
});

test("a recipe too long for a link is not packed", async () => {
  // Random, so it does not get shorter.
  const step = () => Array.from({ length: 20 }, () => Math.random().toString(36)).join(" ");
  expect(await pack({ ...soup, methods: Array.from({ length: 200 }, step) })).toBeNull();
  // Three bytes a letter, so it is short packed and more than we unpack.
  expect(await pack({ ...soup, methods: Array(200).fill("汁".repeat(5000)) })).toBeNull();
});

test("a link that is cut short, broken or not a recipe opens nothing", async () => {
  const hash = (await pack(soup))!;
  const links = [hash.slice(0, -10), `${hash.slice(0, 40)}.r`, "r..r", "r.!!.r", "r.aaaa.r", await squeeze("null"), await squeeze('{"name":1}')];
  expect(await Promise.all(links.map(unpack))).toEqual(links.map(() => null));
});

test("a small link that unpacks to something huge opens nothing", async () => {
  const hash = await squeeze(JSON.stringify({ ...soup, name: "a".repeat(5_000_000) }));
  expect(hash.length).toBeLessThan(10_000);
  expect(await unpack(hash)).toBeNull();
});

test("a link with more in it than a recipe can have opens nothing", async () => {
  const [leeks] = soup.ingredients;
  const tooMuch: ImportedRecipe[] = [
    { ...soup, methods: Array(201).fill("Mix.") },
    { ...soup, ingredients: Array(201).fill(leeks) },
    { ...soup, check: Array(201).fill("Look.") },
    { ...soup, ingredients: [{ ...leeks, steps: [1, 1] }] },
  ];
  expect(await Promise.all(tooMuch.map(async (recipe) => unpack(await squeeze(JSON.stringify(recipe)))))).toEqual(tooMuch.map(() => null));
  expect(await Promise.all(tooMuch.map(pack))).toEqual(tooMuch.map(() => null));

  const most = { ...soup, methods: Array(200).fill("Mix."), ingredients: Array(200).fill(leeks), check: Array(200).fill("Look.") };
  expect(await unpack((await pack(most))!)).toEqual(most);
});

test.each([
  ["https://cook.luischav.es/import#r.abc.r", "r.abc.r"],
  ["http://localhost:4190/import/#r.abc", "r.abc"],
  ["https://cook.luischav.es/import#k3j2", null],
  ["https://example.com/soup#r.abc.r", null],
])("the recipe in %s is %s", (link, end) => {
  expect(sharedIn(link)).toBe(end);
});
