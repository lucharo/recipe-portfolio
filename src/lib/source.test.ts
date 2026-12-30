import { expect, test } from "vitest";
import { sourceLabel } from "./source.ts";

test("names the person and the site", () => {
  expect(sourceLabel({ source: "https://www.recetasveganas.net/paella", creator: "Jenny" })).toEqual({
    text: "Jenny on recetasveganas.net",
    link: "https://www.recetasveganas.net/paella",
  });
});

test("takes the Instagram name from the link when the recipe has no creator", () => {
  expect(sourceLabel({ source: "https://instagram.com/someone/reel/abc" }).text).toBe("@someone on Instagram");
  expect(sourceLabel({ source: "https://instagram.com/p/abc" }).text).toBe("Instagram");
});

test("a deleted post is named but not linked", () => {
  expect(sourceLabel({ source: "https://instagram.com/p/abc", creator: "@someone", deleted: true })).toEqual({
    text: "@someone on Instagram (deleted)",
    link: null,
  });
});

test("with no source it names the person, or nobody", () => {
  expect(sourceLabel({ source: null, creator: "Ana" })).toEqual({ text: "Ana", link: null });
  expect(sourceLabel({ source: null })).toEqual({ text: "", link: null });
});

test.each(["my grandmother", "javascript:alert(1)"])("%s never becomes a link", (source) => {
  expect(sourceLabel({ source }).link).toBeNull();
});
