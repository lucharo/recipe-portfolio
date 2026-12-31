import { sourceLabel } from "../source.ts";
import type { ImportedRecipe } from "./import.ts";
import { PROBLEMS, type Problem } from "./problems.ts";
import { asRecipe } from "./shelf.svelte.ts";

// A little more than the 10 seconds the reader gives itself.
const PATIENCE_MS = 15_000;

/** The one link in what was pasted: on its own, or in the few words an app adds when you share it. */
export const linkIn = (text: string): string | null => {
  const pasted = text.trim();
  if (/^(?:https?:\/\/)?[^\s/.]+(?:\.[^\s/.]+)+(?:[/?#]\S*)?$/i.test(pasted)) {
    return /^https?:/i.test(pasted) ? pasted : `https://${pasted}`;
  }
  const links = pasted.match(/https?:\/\/\S+/gi);
  return links?.length === 1 && pasted.length - links[0].length < 500 ? links[0].replace(/[.,!?)]+$/, "") : null;
};

/** Asks our reader for the recipe at a link. The browser cannot open other sites' pages itself. */
export const readLink = async (url: string, get: typeof fetch = fetch): Promise<ImportedRecipe | Problem> => {
  let response: Response;
  try {
    response = await get("/api/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
  } catch (error) {
    return error instanceof DOMException && error.name === "TimeoutError" ? "slow" : "offline";
  }
  // Cloudflare's own answer, from the limit per visitor.
  if (response.status === 429) return "too-many";
  try {
    const { recipe, error } = await response.json();
    return asRecipe(recipe) ?? (Object.hasOwn(PROBLEMS, error) ? (error as Problem) : "unavailable");
  } catch {
    return "unavailable";
  }
};

/** "We could not … Instagram often blocks this." */
export const problemWords = (problem: Problem, url: string): string => {
  const { text } = sourceLabel({ source: url });
  const site = ["Instagram", "YouTube", "TikTok"].find((name) => text.endsWith(name));
  return site && !["offline", "too-many", "unavailable"].includes(problem) ? `${PROBLEMS[problem]} ${site} often blocks this.` : PROBLEMS[problem];
};
