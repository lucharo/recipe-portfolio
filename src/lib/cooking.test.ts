// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Cooking } from "./cooking.svelte.ts";
import type { Recipe } from "./types.ts";

const recipe: Recipe = {
  slug: "risotto",
  name: "Risotto",
  source: "https://example.com/risotto",
  image: null,
  servings: 4,
  ingredients: [
    { name: "stock", quantity: 500, unit: "ml", steps: [1, 2] },
    { name: "rice", quantity: 300, unit: "g", steps: [2] },
    { name: "salt", quantity: 0, unit: "", steps: [3] },
  ],
  methods: ["Warm the stock.", "Add the rice.", "Season."],
};
const [stock, rice, salt] = recipe.ingredients;

describe("amounts", () => {
  test("typing what you have scales the whole recipe", () => {
    const cooking = new Cooking(recipe);
    cooking.setAmount(rice, 150);
    expect([cooking.servings, cooking.amount(stock), cooking.amount(rice), cooking.amount(salt)]).toEqual([2, 250, 150, 0]);
  });

  test("an ingredient without an amount cannot scale the recipe", () => {
    const cooking = new Cooking(recipe);
    cooking.setAmount(salt, 5);
    expect(cooking.servings).toBe(4);
  });

  test("without servings the amounts still scale", () => {
    const cooking = new Cooking({ ...recipe, servings: null });
    cooking.changeServings(1);
    expect([cooking.servings, cooking.factor]).toEqual([null, 1]);
    cooking.factor = 2;
    expect([cooking.servings, cooking.amount(rice)]).toEqual([null, 600]);
  });

  test("typing what you have counts in the unit shown", () => {
    const cooking = new Cooking(recipe);
    cooking.setAmount(stock, 4, "US");
    expect([cooking.servings, cooking.amount(stock)]).toEqual([8, 1000]);
    cooking.switchUnit(stock, "US");
    cooking.setAmount(stock, 250, "US");
    expect([cooking.servings, cooking.amount(stock)]).toEqual([2, 250]);
  });

  test("switching one ingredient leaves the others, and switching back returns it", () => {
    const cooking = new Cooking(recipe);
    const seen = () => [stock, rice].map((i) => cooking.shownAmount(i, "metric").unit);
    cooking.switchUnit(rice, "metric");
    expect(seen()).toEqual(["ml", "oz"]);
    cooking.switchUnit(rice, "metric");
    expect(seen()).toEqual(["ml", "g"]);
  });

  test("scaling and switching in any order give the same numbers", () => {
    const scaleFirst = new Cooking(recipe);
    scaleFirst.factor = 3;
    scaleFirst.switchUnit(rice, "metric");
    const switchFirst = new Cooking(recipe);
    switchFirst.switchUnit(rice, "metric");
    switchFirst.shownAmount(rice, "metric");
    switchFirst.factor = 3;
    expect(scaleFirst.shownAmount(rice, "metric")).toEqual({ amount: 2, unit: "lb", size: 453.6 });
    expect(switchFirst.shownAmount(rice, "metric")).toEqual(scaleFirst.shownAmount(rice, "metric"));
    for (let i = 0; i < 9; i++) switchFirst.switchUnit(rice, "metric");
    expect([switchFirst.amount(rice), switchFirst.shownAmount(rice, "metric")]).toEqual([900, { amount: 900, unit: "g", size: 1 }]);
  });

  test("servings go to the next whole number and stop at 1", () => {
    const cooking = new Cooking(recipe);
    cooking.setAmount(rice, 200);
    expect(cooking.servings).toBe(2.7);
    cooking.changeServings(1);
    expect(cooking.servings).toBe(3);
    for (let i = 0; i < 5; i++) cooking.changeServings(-1);
    expect(cooking.servings).toBe(1);
  });
});

test("an ingredient is finished only after its last step", () => {
  const cooking = new Cooking(recipe);
  cooking.start();
  const finished = () => recipe.ingredients.filter((i) => cooking.finished(i)).map((i) => i.name);
  expect(finished()).toEqual([]);
  cooking.next();
  expect(finished()).toEqual([]);
  cooking.next();
  expect(finished()).toEqual(["stock", "rice"]);
  cooking.stop();
  expect(finished()).toEqual([]);
});

describe("moving between steps", () => {
  let cooking: Cooking;
  let surface: HTMLElement;
  let remove: void | (() => void);

  beforeEach(() => {
    vi.useFakeTimers();
    window.innerWidth = 1000;
    document.body.innerHTML = `<main><p data-step="1">1</p><p data-step="3">3 <button>5 minutes</button></p></main>`;
    surface = document.querySelector("main")!;
    cooking = new Cooking(recipe);
    remove = cooking.surface(surface);
    cooking.start();
  });

  afterEach(() => {
    remove?.();
    vi.useRealTimers();
  });

  const pointer = (type: string, target: Element, x: number, y = 200) =>
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, isPrimary: true, pointerId: 1 }));
  const tap = (target: Element, x: number) => {
    pointer("pointerdown", target, x);
    pointer("pointerup", target, x);
  };
  const third = () => surface.querySelector(`[data-step="3"]`)!;

  test("tapping right goes on, tapping left goes back, on a step too", () => {
    tap(surface, 900);
    expect(cooking.step).toBe(2);
    tap(third(), 100);
    expect(cooking.step).toBe(1);
  });

  test("stays within the first and last step", () => {
    tap(surface, 100);
    expect(cooking.step).toBe(1);
    for (let i = 0; i < 5; i++) tap(surface, 900);
    expect(cooking.step).toBe(3);
  });

  test("holding a step jumps to it, and letting go does not move on", () => {
    pointer("pointerdown", third(), 100);
    vi.advanceTimersByTime(599);
    expect([cooking.step, cooking.holding]).toEqual([1, 3]);
    vi.advanceTimersByTime(1);
    pointer("pointerup", third(), 100);
    expect([cooking.step, cooking.holding]).toEqual([3, null]);
  });

  test("scrolling neither taps nor jumps", () => {
    pointer("pointerdown", third(), 900);
    pointer("pointermove", third(), 900, 213);
    vi.advanceTimersByTime(1000);
    pointer("pointerup", third(), 900, 213);
    expect(cooking.step).toBe(1);
  });

  test("a small wobble still counts as a tap", () => {
    pointer("pointerdown", surface, 900);
    pointer("pointermove", surface, 900, 212);
    pointer("pointerup", surface, 900, 212);
    expect(cooking.step).toBe(2);
  });

  test("tapping a button only presses the button", () => {
    tap(surface.querySelector("button")!, 900);
    expect(cooking.step).toBe(1);
  });

  test("stopping during a hold cancels it", () => {
    pointer("pointerdown", third(), 900);
    cooking.stop();
    vi.advanceTimersByTime(1000);
    pointer("pointerup", third(), 900);
    expect([cooking.on, cooking.step]).toEqual([false, 1]);
  });

  test("the long-press menu is blocked only while cooking", () => {
    const menu = () => third().dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(menu()).toBe(false);
    cooking.stop();
    expect(menu()).toBe(true);
  });

  test("the first tap after typing an amount puts the keyboard away and stays on the step", () => {
    const input = surface.appendChild(document.createElement("input"));
    input.focus();
    tap(surface, 900);
    expect([cooking.step, document.activeElement === input]).toEqual([1, false]);
    tap(surface, 900);
    expect(cooking.step).toBe(2);
  });

  test("the right mouse button does nothing", () => {
    surface.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 900, isPrimary: true, button: 2 }));
    pointer("pointerup", surface, 900);
    expect(cooking.step).toBe(1);
  });

  test("a finger on a step's number belongs to the step", () => {
    const number = third().appendChild(document.createElement("button"));
    number.dataset.stepNumber = "";
    tap(number, 900);
    expect(cooking.step).toBe(2);
  });

  test("arrows and Escape always work, Space not on a button, and no key while typing", () => {
    const press = (key: string, target: Element = document.body) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      target.addEventListener("keydown", (e) => cooking.onKeydown(e as KeyboardEvent), { once: true });
      target.dispatchEvent(event);
    };
    press("ArrowRight");
    press(" ");
    expect(cooking.step).toBe(3);
    press("ArrowLeft");
    expect(cooking.step).toBe(2);
    press(" ", surface.querySelector("button")!);
    expect(cooking.step).toBe(2);
    press("ArrowRight", surface.querySelector("button")!);
    expect(cooking.step).toBe(3);
    press("ArrowLeft", surface.appendChild(document.createElement("input")));
    expect(cooking.step).toBe(3);
    press("Escape");
    expect(cooking.on).toBe(false);
  });
});
