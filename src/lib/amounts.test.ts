import { describe, expect, test } from "vitest";
import { formatAmount, parseQuantity } from "./amounts.ts";

describe("showing an amount", () => {
  test.each([
    [1.5, "tsp", "1½ tsp"],
    [0.25, "", "¼"],
    [1 / 3, "", "⅓"],
    [2, "can", "2 can"],
    [0.4, "tsp", "0.4 tsp"],
    [333.33, "g", "333 g"],
    [0, "", ""],
  ])("%d %s is shown as %s", (quantity, unit, shown) => {
    expect(formatAmount(quantity, unit)).toBe(shown);
  });
});

describe("reading a typed amount", () => {
  test.each([
    ["250", 250],
    [" 1.5 ", 1.5],
    ["1,5", 1.5],
    ["1/2", 0.5],
    ["1 1/2", 1.5],
    ["½", 0.5],
    ["1½", 1.5],
  ])("%s is read as %d", (typed, quantity) => {
    expect(parseQuantity(typed)).toBe(quantity);
  });

  test.each(["", "0", "1/0", "-2", "some", "2 cans"])("%j is refused", (typed) => {
    expect(parseQuantity(typed)).toBeNull();
  });
});
