import type { Recipe } from "./types.ts";

interface SourceLabel {
  text: string;
  link: string | null;
}

const PLATFORMS: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
];

/** "Jenny on recetasveganas.net", "@name on Instagram (deleted)" */
export const sourceLabel = (recipe: Pick<Recipe, "source" | "creator" | "deleted">): SourceLabel => {
  let where = "source";
  let who = recipe.creator?.trim() || null;
  let link: string | null = null;
  if (!recipe.source) return { text: who ?? "", link };
  try {
    const url = new URL(recipe.source);
    if (url.protocol === "https:" || url.protocol === "http:") link = url.href;
    const host = url.hostname.replace(/^www\./, "");
    where = PLATFORMS.find(([pattern]) => pattern.test(host))?.[1] ?? host;
    const first = url.pathname.split("/").filter(Boolean)[0];
    if (!who && where === "Instagram" && first && !["p", "reel", "reels", "tv"].includes(first)) {
      who = `@${first.replace(/^@/, "")}`;
    }
  } catch {
    // Not a web address: show it as plain text without a link.
  }
  const text = who ? `${who} on ${where}` : where;
  return recipe.deleted ? { text: `${text} (deleted)`, link: null } : { text, link };
};
