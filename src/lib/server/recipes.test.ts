import { existsSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { findRecipe, recipes } from "./recipes.ts";

const NOT_METRIC =
  /^(cups?|oz|ounces?|lbs?|pounds?|teaspoons?|tablespoons?|tbsps|tsps|pints?|quarts?|gallons?|fl oz)$/i;

test("finds a recipe by its web address, and leaves the template out", () => {
  expect(findRecipe("vegan-paella")?.name).toBe("Vegan Paella");
  expect(findRecipe("_template")).toBeUndefined();
  expect(findRecipe("nope")).toBeUndefined();
});

describe.each(recipes.map((r) => [r.slug, r] as const))("%s", (slug, recipe) => {
  test("has a web address that is easy to type", () => {
    expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test("does not take the address of another page", () => {
    expect(["src/routes", "public", "functions"].filter((folder) => existsSync(`${folder}/${slug}`))).toEqual([]);
  });

  test("has its photo", () => {
    expect(recipe.image && existsSync(`public/images/${recipe.image}`)).toBe(true);
  });

  test.runIf(recipe.photo)("credits whoever took its photo", () => {
    expect(recipe.photo).toEqual({
      by: expect.stringMatching(/\S/),
      link: expect.stringMatching(/^https:\/\//),
      license: expect.stringMatching(/\S/),
      terms: expect.stringMatching(/^https:\/\//),
    });
  });

  test("links every ingredient to steps that exist", () => {
    const wrong = recipe.ingredients.filter(
      (i) => !i.steps.length || i.steps.some((s) => !Number.isInteger(s) || s < 1 || s > recipe.methods.length),
    );
    expect(wrong).toEqual([]);
  });

  test("uses metric units and plain ingredient names", () => {
    expect(recipe.ingredients.filter((i) => NOT_METRIC.test(i.unit) || /^of /.test(i.name))).toEqual([]);
  });
});
