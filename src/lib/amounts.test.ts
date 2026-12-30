import { describe, expect, test } from "vitest";
import { formatQuantity, parseQuantity } from "./amounts.ts";

describe("showing an amount", () => {
  test.each([
    [1.5, "1 1/2"],
    [0.25, "1/4"],
    [1 / 3, "1/3"],
    [2, "2"],
    [0.4, "0.4"],
    [333.33, "333"],
    [0, ""],
  ])("%d is shown as %j", (quantity, shown) => {
    expect(formatQuantity(quantity)).toBe(shown);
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
