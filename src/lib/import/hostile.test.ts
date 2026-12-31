import { describe, expect, test } from "vitest";
import { splitTimes } from "../times.ts";
import { fromPage, fromText } from "./import.ts";

/** Counts only this program's own work, since the computer may be busy. A bad pattern is slow every time. */
const fastest = (run: () => void) => {
  let best = Infinity;
  for (let i = 0; i < 3 && best >= 1000; i++) {
    const start = process.cpuUsage();
    run();
    const { user, system } = process.cpuUsage(start);
    best = Math.min(best, (user + system) / 1000);
  }
  return best;
};

describe("hostile input of 2 MB", () => {
  const fill = (piece: string) => piece.repeat(Math.ceil(2_000_000 / piece.length));
  const data = (text: string) => `<script type="application/ld+json">${text}</script>`;
  const recipe = (part: object) =>
    data(JSON.stringify({ "@type": "Recipe", name: "Soup", recipeIngredient: ["1 egg"], recipeInstructions: "Mix.", ...part }));
  const inText = (text: string) => `Ingredients\n1 egg\n${text}`;

  test.each<[string, string]>([
    ["open tags", fill("<")],
    ["tags that never end", fill("<a ")],
    ["quotes that never close", fill('<a ">"')],
    ["scripts that never close", fill("<script>")],
    ["navs that never close", fill("<nav>")],
    ["comments that never close", fill("<!-- ")],
    ["data blocks", fill(data("{"))],
    ["deep lists", data("[".repeat(1_000_000) + "]".repeat(1_000_000))],
    ["one long attribute", `<meta ${fill(' name="')}>`],
    ["entities", fill("&amp;")],
    ["spaces", `<p>1${fill(" ")}x</p>`],
    ["a long video text", `<script>"shortDescription":"${fill("\\n")}"</script>`],
    ["a long ingredient", recipe({ recipeIngredient: [fill("1 ")] })],
    ["many ingredients", recipe({ recipeIngredient: Array(200_000).fill("1 g a"), recipeInstructions: Array(200_000).fill("a b") })],
    ["a long step", recipe({ recipeInstructions: fill("1/2 x ") })],
    ["a long name", recipe({ name: fill("a - ") })],
    ["a long yield", recipe({ recipeYield: fill("serves 1 ") })],
  ])("a page of %s takes under a second", (_, html) => {
    expect(fastest(() => fromPage(html, "https://example.com"))).toBeLessThan(1000);
  });

  test.each<[string, string]>([
    ["amounts", fill("1 g a\n")],
    ["amounts under a heading", inText(fill("1 g a\n"))],
    ["headings", fill("Ingredients\n1 g a\n1 g b\n")],
    ["colons", inText(fill(":"))],
    ["hashtags", `${fill("#a")}!\n${inText("Method\nMix.")}`],
    ["fractions", inText(fill("1/2 "))],
    ["brackets", inText(fill("("))],
    ["numbers", inText(`Method\n${fill("1")}`)],
    ["numbers and x", inText(`Method\n${fill("1 x ")}`)],
    ["one long word", inText(`Method\n${fill("a")}`)],
  ])("text of %s takes under a second", (_, text) => {
    expect(fastest(() => fromText(text))).toBeLessThan(1000);
  });
});

// A shared link can hold a step this long.
test("looking for times in a long number takes under a second", () => {
  const step = "1".repeat(20_000);
  expect(fastest(() => splitTimes(step))).toBeLessThan(1000);
});
