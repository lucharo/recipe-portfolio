// @vitest-environment jsdom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Page from "./+page.svelte";

vi.mock("$app/navigation", () => ({ goto: vi.fn() }));
vi.mock("$app/paths", () => ({ resolve: (path: string) => path }));
vi.mock("$app/state", () => ({ page: { url: new URL("https://cook.example/import") } }));

const UNSORTED = "Leek soup for 2. You need 3 leeks. Chop and boil them.";
const RECIPE = {
  name: "Leek soup",
  source: null,
  creator: null,
  servings: 2,
  ingredients: [{ name: "leeks", quantity: 3, unit: "", steps: [1] }],
  methods: ["Chop and boil them."],
  check: ["An AI sorted your text into this recipe, so compare it with the original."],
};
const OFFER = "your text goes to Cloudflare, which does not keep it";

let page: Record<string, unknown>;
const fetched = vi.fn<typeof fetch>();
const button = (text: string) => [...document.querySelectorAll("button")].find((one) => one.textContent?.trim() === text);
const says = (text: string) => document.body.textContent!.replace(/\s+/g, " ").includes(text);
const problem = () => document.querySelector("[role=alert]")?.textContent?.trim();
const type = (text: string) => {
  const box = document.querySelector("textarea")!;
  box.value = text;
  box.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
};
const paste = (text: string) => {
  type(text);
  button("read recipe")!.click();
  flushSync();
};
const offered = () => [button("ask AI to sort it") !== undefined, says(OFFER)];
const saved = () => JSON.parse(localStorage.getItem("imported-recipes-v1") ?? "[]").map((one: { recipe: object }) => one.recipe);

beforeEach(() => {
  localStorage.clear();
  fetched.mockReset();
  vi.stubGlobal("fetch", fetched);
  page = mount(Page, { target: document.body });
  flushSync();
});
afterEach(async () => {
  await unmount(page);
  vi.unstubAllGlobals();
});

test("offers the AI only for text we could not read, and sends nothing before the tap", async () => {
  expect(offered()).toEqual([false, false]);
  paste(UNSORTED);
  expect(offered()).toEqual([true, true]);
  expect(problem()).toMatch(/^We could not tell which part is which\. Put the word Ingredients/);
  expect(fetched).not.toHaveBeenCalled();

  let answer = (_: Response) => {};
  fetched.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  button("ask AI to sort it")!.click();
  flushSync();
  expect([button("asking…")!.disabled, button("read recipe")!.disabled, document.querySelector("textarea")!.readOnly]).toEqual([true, true, true]);
  expect(fetched.mock.calls.map(([url, options]) => [url, options!.body])).toEqual([["/api/read", JSON.stringify({ text: UNSORTED })]]);

  answer(Response.json({ recipe: RECIPE }));
  await vi.waitFor(() => expect(saved()).toEqual([RECIPE]));
  flushSync();
  expect([offered(), document.querySelector("textarea")!.value]).toEqual([[false, false], ""]);
});

test("text that we can read never goes to the AI", () => {
  paste("Soup\nServes 2\n\nIngredients\n3 leeks\n\nMethod\nBoil them.");
  expect([offered(), saved().length, fetched.mock.calls]).toEqual([[false, false], 1, []]);
});

test("a changed text goes to our own reader first", () => {
  paste(UNSORTED);
  type(`${UNSORTED} Eat.`);
  expect(offered()).toEqual([false, false]);
});

test("a text that is too long for the AI is not offered it", () => {
  paste("a".repeat(8000));
  expect(offered()).toEqual([true, true]);
  paste("a".repeat(8001));
  expect(offered()).toEqual([false, false]);
  expect(problem()).toMatch(/This text is too long for the AI\. Paste only the recipe\.$/);
});

test("a link that fails is not offered it", async () => {
  fetched.mockResolvedValue(Response.json({ error: "blocked" }, { status: 422 }));
  paste("https://example.com/soup");
  await vi.waitFor(() => expect(problem()).toMatch(/^That site does not let us read its pages\./));
  expect(offered()).toEqual([false, false]);
});

test.each<[string, () => Promise<Response>, RegExp, boolean]>([
  ["is used up", async () => Response.json({ error: "ai-full" }, { status: 422 }), /^The free AI is used up for today\. Try again tomorrow\./, false],
  ["is not set up", async () => Response.json({ error: "ai-off" }, { status: 422 }), /^The AI is not working right now\./, false],
  ["cannot do it", async () => Response.json({ error: "ai-failed" }, { status: 422 }), /^The AI could not sort it out\. Put the word/, false],
  ["takes too long", async () => { throw new DOMException("", "TimeoutError"); }, /^The AI could not sort it out\./, false],
  ["is not there", async () => new Response("<h1>Not found</h1>", { status: 404 }), /^The AI is not working right now\./, false],
  ["cannot be reached", async () => { throw new TypeError("failed"); }, /^We could not get through\./, true],
  ["is asked too often", async () => new Response("", { status: 429 }), /^Too many tries at once\./, true],
])("says so when the AI %s, and offers it again only when that can help", async (_, answer, words, again) => {
  fetched.mockImplementation(answer);
  paste(UNSORTED);
  button("ask AI to sort it")!.click();
  await vi.waitFor(() => expect(problem()).toMatch(words));
  expect([offered(), document.querySelector("textarea")!.value, saved()]).toEqual([[again, again], UNSORTED, []]);
});
