import { summaries } from "#lib/server/recipes.ts";

export const load = () => ({ recipes: summaries });
