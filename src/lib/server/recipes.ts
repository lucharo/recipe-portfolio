import { load } from "js-yaml";
import type { Recipe, RecipeSummary } from "#lib/types.ts";

const files = import.meta.glob<string>("/src/recipes/*.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Files starting with `_` (such as _template.yaml) are not recipes.
export const recipes: Recipe[] = Object.entries(files)
  .map(([path, text]) => ({
    slug: path.split("/").pop()!.replace(/\.yaml$/, ""),
    ...(load(text) as Omit<Recipe, "slug">),
  }))
  .filter((r) => !r.slug.startsWith("_"))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export const findRecipe = (slug: string) => recipes.find((r) => r.slug === slug);

export const summaries: RecipeSummary[] = recipes.map((r) => ({
  slug: r.slug,
  name: r.name,
  image: r.image,
  ingredients: r.ingredients.map((i) => i.name),
  steps: r.methods.length,
}));
