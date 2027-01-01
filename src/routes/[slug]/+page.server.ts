import { error } from "@sveltejs/kit";
import { estimate } from "#lib/server/estimate.ts";
import { findRecipe, recipes } from "#lib/server/recipes.ts";

export const entries = () => recipes.map(({ slug }) => ({ slug }));

export const load = ({ params }) => {
  const recipe = findRecipe(params.slug);
  if (!recipe) error(404, "There is no recipe at this address.");
  return { recipe, estimate: estimate(recipe) };
};
