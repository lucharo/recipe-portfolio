import { describe, expect, test } from "vitest";
import { clock, splitTimes } from "./times.ts";

describe("finding times in a step", () => {
  test("keeps every word and marks each time", () => {
    expect(splitTimes("Fry for 2 minutes, then bake for 1 hour.")).toEqual([
      { text: "Fry for " },
      { text: "2 minutes", seconds: 120 },
      { text: ", then bake for " },
      { text: "1 hour", seconds: 3600 },
      { text: "." },
    ]);
  });

  test.each([
    ["Roast for 25-30 minutes", 1500],
    ["Wait 10 to 15 mins", 600],
    ["Blend for 30 seconds", 30],
    ["Rest for 1.5 hours", 5400],
    ["Heat for about a minute", 60],
    ["Use a 10-minute timer", 600],
  ])("%s rings after %d seconds", (step, seconds) => {
    expect(splitTimes(step).flatMap((p) => p.seconds ?? [])).toEqual([seconds]);
  });

  test.each(["Heat the oven to 180 C", "Add 2 minced cloves", "Cut into 3 cm pieces"])("%s has no time", (step) => {
    expect(splitTimes(step)).toEqual([{ text: step }]);
  });
});

test.each([
  [95, "1:35"],
  [3700, "1:01:40"],
  [0.2, "0:01"],
  [-5, "0:00"],
])("%d seconds left is shown as %s", (seconds, shown) => {
  expect(clock(seconds)).toBe(shown);
});
