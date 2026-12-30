// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ImportedRecipe } from "./import.ts";
import { asRecipe, Shelf } from "./shelf.svelte.ts";

const KEY = "imported-recipes-v1";
const soup: ImportedRecipe = {
  name: "Soup",
  source: null,
  creator: null,
  servings: null,
  ingredients: [{ name: "leeks", quantity: 2, unit: "", steps: [1] }],
  methods: ["Boil the leeks."],
  check: ["We could not find how many it serves."],
};
const named = (name: string) => ({ ...soup, name });
const stored = () => JSON.parse(localStorage.getItem(KEY)!);

let close: (() => void)[] = [];
const open = () => {
  const shelf = new Shelf();
  close.push(shelf.open());
  return shelf;
};
const names = (shelf: Shelf) => shelf.list.map((saved) => saved.recipe.name);

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  close.forEach((stop) => stop());
  close = [];
});

test("what you add is there after a reload, newest first", () => {
  const shelf = open();
  const first = shelf.add(soup);
  const second = shelf.add(named("Eggs"));
  expect(open().list).toEqual([{ id: second, recipe: named("Eggs") }, { id: first, recipe: soup }]);
});

test("an edit replaces only that recipe", () => {
  const shelf = open();
  const id = shelf.add(soup);
  shelf.add(named("Eggs"));
  shelf.replace(id, named("Leek soup"));
  expect(names(open())).toEqual(["Eggs", "Leek soup"]);
});

test("undo puts a deleted recipe back in its place", () => {
  const shelf = open();
  shelf.add(named("C"));
  const id = shelf.add(named("B"));
  shelf.add(named("A"));
  shelf.remove(id);
  expect(names(open())).toEqual(["A", "C"]);
  shelf.undo();
  shelf.undo();
  expect(names(open())).toEqual(["A", "B", "C"]);
  expect(open().list[1].id).toBe(id);
});

describe("two tabs", () => {
  test("neither loses what the other added", () => {
    const [one, two] = [open(), open()];
    one.add(named("One"));
    two.add(named("Two"));
    expect(names(open())).toEqual(["Two", "One"]);
  });

  test("a change elsewhere shows here, without replacing the recipe you are cooking", () => {
    const [one, two] = [open(), open()];
    one.add(soup);
    const cooking = one.list[0];
    two.add(named("Two"));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(names(one)).toEqual(["Two", "Soup"]);
    expect(one.list[1]).toBe(cooking);
  });
});

describe("damaged data", () => {
  test.each(["{", "null", "7", '{"recipes": []}', '"text"'])("%s reads as no recipes", (data) => {
    localStorage.setItem(KEY, data);
    expect(open().list).toEqual([]);
  });

  test("a bad entry is skipped and the good ones stay", () => {
    const good = { id: "good", recipe: soup };
    const bad = [null, 7, { id: "a" }, { id: 7, recipe: soup }, { id: "../x", recipe: soup }, { id: "good", recipe: named("Same id") }];
    localStorage.setItem(KEY, JSON.stringify([...bad.slice(0, 5), good, bad[5]]));
    expect(open().list).toEqual([good]);
  });

  test.each<[string, object]>([
    ["no name", { name: undefined }],
    ["a source that is not text", { source: {} }],
    ["no servings at all", { servings: 0 }],
    ["servings as text", { servings: "4" }],
    ["steps that are not text", { methods: [{}] }],
    ["ingredients that are not a list", { ingredients: { length: 1 } }],
    ["a step number that does not exist", { ingredients: [{ ...soup.ingredients[0], steps: [2] }] }],
    ["an amount below 0", { ingredients: [{ ...soup.ingredients[0], quantity: -1 }] }],
    ["an amount that is not a number", { ingredients: [{ ...soup.ingredients[0], quantity: null }] }],
  ])("a recipe with %s is refused", (_, change) => {
    expect(asRecipe(soup)).toEqual(soup);
    expect(asRecipe({ ...soup, ...change })).toBeNull();
  });

  test("parts we do not know are left behind", () => {
    expect(asRecipe({ ...soup, image: "x.jpg", ingredients: [{ ...soup.ingredients[0], html: "<b>" }] })).toEqual(soup);
  });
});

describe("when the browser will not store", () => {
  const refuse = (method: "getItem" | "setItem", name: string) =>
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("no", name);
    });

  test("full: says so, keeps the recipe on the page, and saves once there is room", () => {
    const shelf = open();
    shelf.add(soup);
    const full = refuse("setItem", "QuotaExceededError");
    const id = shelf.add(named("Big"));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect([shelf.problem, names(shelf), stored().length]).toEqual(["full", ["Big", "Soup"], 1]);
    full.mockRestore();
    shelf.replace(id, named("Small"));
    expect([shelf.problem, names(open())]).toEqual([null, ["Small", "Soup"]]);
  });

  test("full: what another tab saves meanwhile is kept, and so is every change made here", () => {
    const [one, two] = [open(), open()];
    const edited = one.add(named("Edited"));
    const deleted = one.add(named("Deleted"));
    const both = one.add(named("Edited here, deleted there"));
    const full = refuse("setItem", "QuotaExceededError");
    one.add(named("Unsaved"));
    one.replace(edited, named("Edited twice"));
    one.replace(both, named("Still here"));
    one.remove(deleted);
    full.mockRestore();
    two.add(named("Elsewhere"));
    two.remove(both);
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    const all = ["Still here", "Unsaved", "Elsewhere", "Edited twice"];
    expect([one.problem, names(one)]).toEqual(["full", all]);
    one.add(named("Last"));
    expect([one.problem, names(open())]).toEqual([null, ["Last", ...all]]);
  });

  test("a failed read never overwrites what is stored", () => {
    const shelf = open();
    shelf.add(soup);
    const blocked = refuse("getItem", "SecurityError");
    shelf.add(named("Eggs"));
    expect([shelf.problem, names(shelf)]).toEqual(["blocked", ["Eggs", "Soup"]]);
    blocked.mockRestore();
    expect(names(open())).toEqual(["Soup"]);
    shelf.add(named("Last"));
    expect([shelf.problem, names(open())]).toEqual([null, ["Last", "Eggs", "Soup"]]);
  });

  test("blocked: says so, and the recipes work until the page closes", () => {
    refuse("getItem", "SecurityError");
    refuse("setItem", "SecurityError");
    const shelf = open();
    shelf.add(soup);
    shelf.add(named("Eggs"));
    expect([shelf.problem, names(shelf)]).toEqual(["blocked", ["Eggs", "Soup"]]);
  });
});
