export interface Ingredient {
  name: string;
  quantity: number;
  unit: string;
  /** Step numbers that use this ingredient, counting from 1. */
  steps: number[];
}

export interface Recipe {
  /** File name without .yaml, and the recipe's web address. */
  slug: string;
  name: string;
  source: string | null;
  image: string | null;
  /** null when we do not know, which only happens to a pasted recipe. */
  servings: number | null;
  ingredients: Ingredient[];
  methods: string[];
  notes?: string[];
  /** What we changed from the source recipe. */
  changes?: string[];
  /** Who took the photo, when it isn't ours. */
  photo?: { by: string; link: string; license: string; terms: string };
  creator?: string | null;
  deleted?: boolean;
}

export type RecipeSummary = Pick<Recipe, "slug" | "name" | "image"> & {
  ingredients: number;
  steps: number;
};

/** Roughly what one serving holds and costs. */
export interface Estimate {
  kcal: number;
  /** Grams, like the three below it. */
  protein: number;
  /** Without the fibre, as on a UK label. */
  carbs: number;
  fat: number;
  fibre: number;
  pounds: number;
  /** The ingredients missing from each sum. */
  leftOut: { nutrition: string[]; fibre: string[]; cost: string[] };
  /** The months the prices are from. */
  prices: string[];
}
