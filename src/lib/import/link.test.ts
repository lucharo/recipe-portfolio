import { expect, test } from "vitest";
import { linkIn, problemWords, readLink } from "./link.ts";

test.each([
  ["https://example.com/soup", "https://example.com/soup"],
  [" example.com/soup?x=1 ", "https://example.com/soup?x=1"],
  ["Look at this! https://example.com/soup.", "https://example.com/soup"],
  ["http://localhost:4188", "http://localhost:4188"],
  ["https://a.com https://b.com", null],
  [`Pancakes https://example.com/import#r.${"a".repeat(3000)}.r`, `https://example.com/import#r.${"a".repeat(3000)}.r`],
  ["Toast. Butter it.", null],
  [`https://example.com ${"word ".repeat(100)}`, null],
])("the link in %j", (text, link) => {
  expect(linkIn(text)).toBe(link);
});

const recipe = { name: "Eggs", source: null, creator: null, servings: 1, ingredients: [], methods: ["Boil."], check: [] };
const answer = (body: string) => async () => new Response(body);

test.each<[string, typeof fetch, unknown]>([
  ["a recipe", answer(JSON.stringify({ recipe })), recipe],
  ["a problem we know", answer('{"error": "too-big"}'), "too-big"],
  ["a problem we do not know", answer('{"error": "constructor"}'), "unavailable"],
  ["a recipe that is not one", answer('{"recipe": {"name": 1}}'), "unavailable"],
  ["an error page", answer("<h1>Error 1102</h1>"), "unavailable"],
  ["nothing", answer("null"), "unavailable"],
  ["too many links in a few seconds", async () => new Response("error code: 1015", { status: 429 }), "too-many"],
  ["no connection", async () => { throw new TypeError("failed"); }, "offline"],
  ["no answer in time", async () => { throw new DOMException("", "TimeoutError"); }, "slow"],
])("the reader answers with %s", async (_, get, result) => {
  expect(await readLink("https://example.com", get)).toEqual(result);
});

test("says that some sites often block this", () => {
  expect(problemWords("blocked", "https://www.instagram.com/p/abc")).toBe("That site does not let us read its pages. Instagram often blocks this.");
  expect(problemWords("too-many", "https://www.instagram.com/p/abc")).toBe("Too many links at once. Wait a few seconds and try again.");
  expect(problemWords("blocked", "https://example.com")).toBe("That site does not let us read its pages.");
});
