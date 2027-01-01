import { expect, test } from "vitest";
import { spellNumber } from "./numbers.ts";

test.each([
  ["three cloves of garlic", "3 cloves of garlic"],
  ["An onion", "1 onion"],
  ["a couple of spoons of oil", "2 spoons of oil"],
  ["half a lemon", "1/2 lemon"],
  ["medio kilo de lentejas", "1/2 kilo de lentejas"],
  ["dos zanahorias", "2 zanahorias"],
  ["doce huevos", "12 huevos"],
  ["four chicken thighs", "4 chicken thighs"],
])("%s → %s", (line, spelled) => expect(spellNumber(line)).toBe(spelled));

test.each(["half and half", "five spice powder", "four cheese tortellini", "seven seed bread", "a little oil", "a few leaves", "un poco de sal", "one or two chillies", "two hundred grams of rice", "two thirds of a cup", "one", "tenderloin steak", "a 400g tin", "3 eggs"])(
  "%s stays as it is",
  (line) => expect(spellNumber(line)).toBe(line),
);
