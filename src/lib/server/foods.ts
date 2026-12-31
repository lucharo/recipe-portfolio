/**
 * What each ingredient weighs, holds and costs. Only the server reads this: a page gets the sums, not the table.
 * docs/faq/README.md says where the numbers come from and how to add one.
 */

/** Energy in kcal, then protein, carbohydrate, fat and fibre in grams. null: the source does not say. */
type Per100g = [kcal: number, protein: number, carbs: number, fat: number, fibre: number | null];

/** `copy` marks a page that was only seen as a copy in a search result, with no date. */
type Nutrition =
  /** The id in USDA FoodData Central. Its carbohydrate includes the fibre. */
  | { usda: number; per100g: Per100g }
  /** The link to the maker's or shop's label. A UK label gives carbohydrate without the fibre. */
  | { label: string; copy?: true; per100g: Per100g }
  /** Counts as nothing, and why. */
  | { none: string }
  /** Left out of the sums on purpose, and why. */
  | { unknown: string };

type Price =
  | { pounds: number; buys: [amount: number, unit: string]; shop: string; link: string; copy?: true }
  | { none: string }
  | { unknown: string };

export interface Food {
  /** The ingredient names, as the recipes write them. */
  names: string[];
  /**
   * Grams in one of each unit. "" is one whole thing, and a name here is one whole thing of that name.
   * null: the recipe's amount cannot be weighed, on purpose.
   */
  grams?: Record<string, number | null>;
  nutrition: Nutrition;
  price: Price;
}

/** The months the prices are from: the ONS survey, then the shop pages. */
export const priceMonths = ["January 2026", "December 2026"];

/** The middle one of the prices the Office for National Statistics collected in shops across the UK in January 2026. */
const ons = {
  shop: "ONS",
  link: "https://www.ons.gov.uk/economy/inflationandpriceindices/datasets/consumerpriceindicescpiandretailpricesindexrpiitemindicesandpricequotes",
};

/** Water in all its forms, and salt: no energy, and less than a penny. */
export const nothing = [
  "water",
  "water (for the top)",
  "water or oil, divided",
  "pasta water",
  "noodle water",
  "ice cubes",
  "chickpea brine",
  "salt",
  "sea salt",
  "salt and pepper",
  "salt & pepper",
];

export const foods: Record<string, Food> = {
  // Vegetables, fruit and fresh herbs
  aubergine: {
    // One aubergine is 300 g on the M&S page: https://www.marksandspencer.com/food/aubergine/p/fdp21007099
    names: ["aubergines"],
    grams: { "": 300 },
    // Eggplant, raw
    nutrition: { usda: 169228, per100g: [25, 0.98, 5.88, 0.18, 3] },
    price: { pounds: 0.95, buys: [1, ""], shop: "Morrisons", link: "https://groceries.morrisons.com/products/morrisons-purple-aubergine/108392641" },
  },
  onion: {
    names: ["onion", "white onion", "red onion", "small onion", "medium onion", "large onion", "onion or shallot"],
    grams: { "": 110, "small onion": 70, "large onion": 150 },
    // Onions, raw
    nutrition: { usda: 170000, per100g: [40, 1.1, 9.34, 0.1, 1.7] },
    price: { pounds: 0.99, buys: [1, "kg"], ...ons },
  },
  shallot: {
    names: ["shallot, thinly sliced"],
    // Shallots, raw
    nutrition: { usda: 170499, per100g: [72, 2.5, 16.8, 0.1, 3.2] },
    price: { pounds: 1.19, buys: [400, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-british-shallots-400g-000000000340677001" },
  },
  springOnion: {
    names: ["spring onions"],
    grams: { "": 15 },
    // Onions, spring or scallions (includes tops and bulb), raw
    nutrition: { usda: 170005, per100g: [32, 1.83, 7.34, 0.19, 2.6] },
    price: { pounds: 0.49, buys: [100, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-spring-onions-000000000000339978" },
  },
  garlic: {
    // Our own guess: ten cloves in a bulb.
    names: ["garlic", "garlic clove", "garlic cloves", "garlic, crushed"],
    grams: { clove: 3, bulb: 30 },
    // Garlic, raw
    nutrition: { usda: 169230, per100g: [149, 6.36, 33.06, 0.5, 2.1] },
    price: { pounds: 0.59, buys: [4, "bulb"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-garlic-000000000000273810" },
  },
  ginger: {
    // Our own guess: a thumb is 20 g.
    names: ["ginger", "fresh ginger"],
    grams: { tsp: 2, thumb: 20 },
    // Ginger root, raw
    nutrition: { usda: 169231, per100g: [80, 1.82, 17.77, 0.75, 2] },
    price: { pounds: 0.99, buys: [125, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-ginger-000000000000266261" },
  },
  galangal: {
    // A slice weighs what USDA gives for a slice of ginger.
    names: ["fresh galangal"],
    grams: { slice: 2.2 },
    nutrition: { none: "taken out before serving" },
    price: { pounds: 2.15, buys: [114, "g"], shop: "Real Foods", link: "https://www.realfoods.co.uk/product/23165/galangal" },
  },
  lemongrass: {
    names: ["lemongrass"],
    grams: { stalk: null },
    nutrition: { none: "taken out before serving" },
    price: { unknown: "no price found for fresh stalks" },
  },
  limeLeaves: {
    names: ["kaffir lime leaves"],
    grams: { leaf: null },
    nutrition: { none: "taken out before serving" },
    price: { unknown: "sold by weight, and no weight found for a leaf" },
  },
  chilli: {
    // Small chillies, weighed and counted as serrano.
    names: ["green chillies", "bird eye chillies"],
    grams: { "": 6.1 },
    // Peppers, serrano, raw
    nutrition: { usda: 169395, per100g: [32, 1.74, 6.7, 0.44, 3.7] },
    price: { pounds: 0.79, buys: [80, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-finger-chillies-000000000556893002" },
  },
  sweetPepper: {
    names: ["pepper", "red peppers", "red pepper, thinly sliced"],
    grams: { "": 119 },
    // Peppers, sweet, red, raw
    nutrition: { usda: 170108, per100g: [26, 0.99, 6.03, 0.3, 2.1] },
    price: { pounds: 0.65, buys: [1, ""], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-red-pepper-000000000000275192" },
  },
  tomato: {
    names: ["small tomatoes", "crushed tomato"],
    grams: { "": 91 },
    // Tomatoes, red, ripe, raw, year round average
    nutrition: { usda: 170457, per100g: [18, 0.88, 3.89, 0.2, 1.2] },
    price: { pounds: 2.99, buys: [1, "kg"], ...ons },
  },
  spinach: {
    names: ["spinach"],
    // Spinach, raw
    nutrition: { usda: 168462, per100g: [23, 2.86, 3.63, 0.39, 2.2] },
    price: { pounds: 1.09, buys: [240, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-baby-spinach-000000000000339750" },
  },
  broccoli: {
    names: ["broccoli"],
    // Broccoli, raw
    nutrition: { usda: 170379, per100g: [34, 2.82, 6.64, 0.37, 2.6] },
    price: { pounds: 2.3, buys: [1, "kg"], ...ons },
  },
  cauliflower: {
    names: ["cauliflower"],
    grams: { "": 588 },
    // Cauliflower, raw
    nutrition: { usda: 169986, per100g: [25, 1.92, 4.97, 0.28, 2] },
    price: { pounds: 1.19, buys: [1, ""], ...ons },
  },
  asparagus: {
    // A small bunch is the bundle Aldi sells.
    names: ["asparagus or broccolini, trimmed and chopped"],
    grams: { "small bunch": 180 },
    // Asparagus, raw
    nutrition: { usda: 168389, per100g: [20, 2.2, 3.88, 0.12, 2.1] },
    price: { pounds: 1.55, buys: [180, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-green-asparagus-bundles-000000000000799262" },
  },
  greenBeans: {
    names: ["green beans"],
    // Beans, snap, green, raw
    nutrition: { usda: 169961, per100g: [31, 1.83, 6.97, 0.22, 2.7] },
    price: { pounds: 0.85, buys: [220, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-green-beans-000000000000339847" },
  },
  babyCorn: {
    names: ["baby corn"],
    nutrition: { label: "https://www.marksandspencer.com/food/baby-corn/p/fdp21007341", per100g: [42, 2, 6.4, 0.3, 2.6] },
    price: { pounds: 1.19, buys: [145, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-baby-corn-000000000000339754" },
  },
  mushroom: {
    names: ["mushrooms of choice"],
    // Mushrooms, white, raw
    nutrition: { usda: 169251, per100g: [22, 3.09, 3.26, 0.34, 1] },
    price: { pounds: 3.75, buys: [1, "kg"], ...ons },
  },
  shiitake: {
    names: ["shiitake or maitake mushrooms", "shiitake mushrooms, minced"],
    // Mushrooms, shiitake, raw
    nutrition: { usda: 169242, per100g: [34, 2.24, 6.79, 0.49, 2.5] },
    price: { pounds: 2.5, buys: [150, "g"], shop: "Ocado", link: "https://www.ocado.com/products/m-s-collection-british-shiitake-mushrooms/518659011", copy: true },
  },
  porcini: {
    names: ["dried porcini mushrooms"],
    nutrition: { label: "https://www.ocado.com/products/m-s-dried-porcini-mushrooms-505535011", per100g: [307, 26, 31.7, 3.7, 21.4] },
    price: { pounds: 3, buys: [25, "g"], shop: "Ocado", link: "https://www.ocado.com/products/m-s-dried-porcini-mushrooms-505535011" },
  },
  sweetPotato: {
    names: ["sweet potato"],
    // Sweet potato, raw, unprepared (Includes foods for USDA's Food Distribution Program)
    nutrition: { usda: 168482, per100g: [86, 1.57, 20.12, 0.05, 3] },
    price: { pounds: 0.89, buys: [1, "kg"], shop: "Aldi", link: "https://www.aldi.co.uk/product/nature-s-pick-sweet-potatoes-000000000000272328" },
  },
  artichoke: {
    // No price found for frozen ones: hearts in a tin, 61% of 390 g.
    names: ["frozen artichokes"],
    // Artichokes, (globe or french), frozen, unprepared
    nutrition: { usda: 168387, per100g: [38, 2.63, 7.75, 0.43, 3.9] },
    price: { pounds: 3.89, buys: [238, "g"], shop: "Real Foods", link: "https://www.realfoods.co.uk/product/44776/artichoke-hearts-in-brine" },
  },
  banana: {
    // You pay for the skin, 36% of the weight (USDA), and eat the rest.
    names: ["bananas"],
    // Bananas, raw
    nutrition: { usda: 173944, per100g: [89, 1.09, 22.84, 0.33, 2.6] },
    price: { pounds: 0.9, buys: [0.64, "kg"], ...ons },
  },
  lemon: {
    // Only the juice is eaten: 48 g from one lemon.
    names: ["lemon", "lemons", "lemon, juiced"],
    grams: { "": 48 },
    // Lemon juice, raw
    nutrition: { usda: 167747, per100g: [22, 0.35, 6.9, 0.24, 0.3] },
    price: { pounds: 0.35, buys: [1, ""], ...ons },
  },
  lemonZest: {
    names: ["lemon zest"],
    grams: { tsp: 2 },
    // Lemon peel, raw
    nutrition: { usda: 167749, per100g: [47, 1.5, 16, 0.3, 10.6] },
    price: { none: "from the lemons already in the recipe" },
  },
  preservedLemon: {
    // Weighed as a small fresh lemon.
    names: ["preserved lemon"],
    grams: { "": 58 },
    nutrition: { label: "https://www.marksandspencer.com/food/beldi-preserved-lemons/p/fdp60607902", per100g: [17, 0.2, 1, 0.4, 4.5] },
    price: { pounds: 3.99, buys: [750, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/preserved-lemons" },
  },
  limeJuice: {
    names: ["lime juice"],
    grams: { ml: 1.02 },
    // Lime juice, raw
    nutrition: { usda: 168156, per100g: [25, 0.42, 8.42, 0.07, 0.4] },
    price: { pounds: 1.15, buys: [250, "ml"], shop: "Morrisons", link: "https://groceries.morrisons.com/products/morrisons-lime-juice-250ml/107446782" },
  },
  coriander: {
    // Our own guess: a handful is 15 g.
    names: ["coriander", "cilantro"],
    grams: { handful: 15 },
    // Coriander (cilantro) leaves, raw
    nutrition: { usda: 169997, per100g: [23, 2.13, 3.67, 0.52, 2.8] },
    price: { pounds: 0.5, buys: [30, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-british-cut-coriander-000000000000339817" },
  },
  parsley: {
    // Our own guess: a handful is 15 g. Priced as cut coriander.
    names: ["parsley (optional)", "parsley, chopped (optional)", "parsley or basil", "parsley stems"],
    grams: { handful: 15, tbsp: 3.8 },
    // Parsley, fresh
    nutrition: { usda: 170416, per100g: [36, 2.97, 6.33, 0.79, 3.3] },
    price: { pounds: 0.5, buys: [30, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-british-cut-coriander-000000000000339817" },
  },
  basil: {
    // Our own guess: a handful is 15 g.
    names: ["fresh basil", "fresh basil (optional)"],
    grams: { handful: 15, "": null },
    // Basil, fresh
    nutrition: { usda: 172232, per100g: [23, 3.15, 2.65, 0.64, 1.6] },
    price: { pounds: 0.5, buys: [30, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-cut-basil-000000000000339815" },
  },
  freshOregano: {
    // Counted and priced as basil, weighed as parsley.
    names: ["fresh oregano"],
    grams: { tbsp: 3.8 },
    // Basil, fresh
    nutrition: { usda: 172232, per100g: [23, 3.15, 2.65, 0.64, 1.6] },
    price: { pounds: 0.5, buys: [30, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-cut-basil-000000000000339815" },
  },
  rosemary: {
    names: ["rosemary (optional)"],
    // Rosemary, fresh
    nutrition: { usda: 173473, per100g: [131, 3.31, 20.7, 5.86, 14.1] },
    price: { pounds: 0.5, buys: [20, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-cut-rosemary-000000000000339821" },
  },

  // Tins, pulses, tofu and tempeh
  cannedTomatoes: {
    names: ["tomatoes"],
    grams: { can: 400 },
    // Tomatoes, red, ripe, canned, packed in tomato juice
    nutrition: { usda: 170051, per100g: [16, 0.79, 3.47, 0.25, 1.9] },
    price: { pounds: 0.62, buys: [1, "can"], ...ons },
  },
  crushedTomatoes: {
    names: ["crushed tomatoes"],
    grams: { can: 400 },
    // Tomatoes, crushed, canned
    nutrition: { usda: 170501, per100g: [32, 1.64, 7.29, 0.28, 1.9] },
    price: { pounds: 0.62, buys: [1, "can"], ...ons },
  },
  tomatoPaste: {
    names: ["tomato paste"],
    grams: { tbsp: 16 },
    // Tomato products, canned, paste, without salt added (Includes foods for USDA's Food Distribution Program)
    nutrition: { usda: 170459, per100g: [82, 4.32, 18.91, 0.47, 4.1] },
    price: { pounds: 0.59, buys: [200, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/cucina-tomato-puree-double-concentrate-000000000000679898" },
  },
  sunDriedTomatoPaste: {
    // Weighed as tomato paste.
    names: ["sun-dried tomato paste"],
    grams: { tbsp: 16 },
    nutrition: { label: "https://www.marksandspencer.com/food/sundried-tomato-paste/p/fdp60468310", per100g: [492, 3, 14.9, 45.9, 3.8] },
    price: { pounds: 5, buys: [190, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/sundried-tomato-paste" },
  },
  sunDriedTomatoes: {
    // Priced by the full jar, oil included: the drained weight is not on the page.
    names: ["sun-dried tomatoes in oil"],
    // Tomatoes, sun-dried, packed in oil, drained
    nutrition: { usda: 169384, per100g: [213, 5.06, 23.33, 14.08, 5.8] },
    price: { pounds: 1.29, buys: [280, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-deli-sundried-tomatoes-000000000266488002" },
  },
  chickpeas: {
    // Drained weight, from the same page.
    names: ["chickpeas"],
    grams: { can: 265 },
    nutrition: { label: "https://www.aldi.co.uk/product/four-seasons-chickpeas-000000000000625258", per100g: [124.37, 7.03, 15.67, 2.17, 7.03] },
    price: { pounds: 0.65, buys: [1, "can"], ...ons },
  },
  cannelliniBeans: {
    // Drained weight, from https://www.aldi.co.uk/product/four-seasons-butter-cannellini-bea-cannellini-bean-000000000625454002
    names: ["cannellini beans, drained"],
    grams: { can: 240 },
    // Beans, white, mature seeds, canned
    nutrition: { usda: 175204, per100g: [114, 7.26, 21.2, 0.29, 4.8] },
    price: { pounds: 0.65, buys: [1, "can"], ...ons },
  },
  blackBeans: {
    // Drained weight taken from cannellini beans.
    names: ["black beans"],
    grams: { can: 240 },
    // Beans, black turtle, mature seeds, canned
    nutrition: { usda: 175188, per100g: [91, 6.03, 16.55, 0.29, 6.9] },
    price: { pounds: 0.65, buys: [1, "can"], ...ons },
  },
  blackLentils: {
    // Drained weight taken from cannellini beans.
    names: ["cooked black lentils"],
    grams: { can: 240 },
    // Lentils, mature seeds, cooked, boiled, without salt
    nutrition: { usda: 172421, per100g: [116, 9.02, 20.13, 0.38, 7.9] },
    price: { pounds: 1.35, buys: [1, "can"], shop: "Real Foods", link: "https://www.realfoods.co.uk/product/40420/organic-black-beluga-lentils" },
  },
  broadBeans: {
    // Drained weight taken from cannellini beans.
    names: ["broad beans"],
    grams: { can: 240 },
    // Broadbeans (fava beans), mature seeds, canned
    nutrition: { usda: 173754, per100g: [71, 5.47, 12.41, 0.22, 3.7] },
    price: { pounds: 2.99, buys: [1, "can"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/hodmedods-tinned-organic-whole-fava-beans-400g" },
  },
  redLentils: {
    names: ["red lentils"],
    // Lentils, pink or red, raw
    nutrition: { usda: 174284, per100g: [358, 23.91, 63.1, 2.17, 10.8] },
    price: { pounds: 0.89, buys: [500, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/worldwide-foods-red-lentils-000000000000336258" },
  },
  coconutMilk: {
    names: ["coconut milk"],
    grams: { can: 382, ml: 0.955 },
    // Nuts, coconut milk, canned (liquid expressed from grated meat and water)
    nutrition: { usda: 170173, per100g: [197, 2.02, 2.81, 21.33, null] },
    price: { pounds: 0.75, buys: [400, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/asia-green-garden-coconut-milk-400ml-full-fat-000000000635586001" },
  },
  tofu: {
    names: ["tofu"],
    grams: { block: 400 },
    nutrition: { label: "https://www.aldi.co.uk/product/plant-menu-organic-natural-tofu-000000000707290002", per100g: [133.02, 14.13, 0.7, 7.74, 2.01] },
    price: { pounds: 1.75, buys: [1, "block"], shop: "Aldi", link: "https://www.aldi.co.uk/product/plant-menu-organic-natural-tofu-000000000707290002" },
  },
  tempeh: {
    // One tempeh is the 200 g pack.
    names: ["tempeh", "tempeh block, cubed"],
    grams: { "": 200 },
    nutrition: { label: "https://tofoo.co.uk/products/tempeh/", per100g: [207, 22.2, 1, 11.3, 6.1] },
    price: { pounds: 2.85, buys: [1, ""], shop: "Morrisons", link: "https://groceries.morrisons.com/products/the-tofoo-co-tempeh-200g/112384521" },
  },
  fakeChicken: {
    names: ["fake chicken (e.g. Heura)"],
    grams: { pack: 160 },
    nutrition: { label: "https://www.ocado.com/products/heura-vegan-mediterranean-chicken-pieces-580651011", copy: true, per100g: [135, 18, 2, 4.2, 5.8] },
    price: { pounds: 3.5, buys: [1, "pack"], shop: "Ocado", link: "https://www.ocado.com/products/heura-vegan-mediterranean-chicken-pieces-580651011", copy: true },
  },

  // Pasta, rice, flour and baking
  pasta: {
    names: ["pasta", "spaghetti"],
    // Pasta, dry, unenriched
    nutrition: { usda: 168927, per100g: [371, 13.04, 74.67, 1.51, 3.2] },
    price: { pounds: 0.75, buys: [500, "g"], ...ons },
  },
  cookedPasta: {
    names: ["cooked pasta"],
    grams: { "": null },
    nutrition: { unknown: "the recipe gives no weight" },
    price: { unknown: "the recipe gives no weight" },
  },
  wheatNoodles: {
    // The packet Sous Chef sells. Counted as dry somen, a plain wheat noodle.
    names: ["knife-cut noodles"],
    grams: { packet: 400 },
    // Noodles, japanese, somen, dry
    nutrition: { usda: 168908, per100g: [356, 11.35, 74.1, 0.81, 4.3] },
    price: { pounds: 5.5, buys: [1, "packet"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/knife-cut-noodles" },
  },
  riceNoodles: {
    names: ["rice noodles"],
    // Rice noodles, dry
    nutrition: { usda: 169742, per100g: [364, 5.95, 80.18, 0.56, 1.6] },
    price: { pounds: 2.99, buys: [400, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/thai-rice-stick-noodle-5mm" },
  },
  arborioRice: {
    names: ["arborio rice"],
    // Rice, white, short-grain, enriched, uncooked
    nutrition: { usda: 168881, per100g: [358, 6.5, 79.15, 0.52, 2.8] },
    price: { pounds: 4.4, buys: [1, "kg"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/riseria-campanini-arborio-rice" },
  },
  paellaRice: {
    names: ["paella rice"],
    // Rice, white, short-grain, enriched, uncooked
    nutrition: { usda: 168881, per100g: [358, 6.5, 79.15, 0.52, 2.8] },
    price: { pounds: 2.4, buys: [500, "g"], shop: "Tesco", link: "https://www.tesco.com/groceries/en-GB/products/250351898", copy: true },
  },
  oatFlour: {
    // Priced as porridge oats, which you can grind.
    names: ["oat flour"],
    // Flour, oat, whole grain
    nutrition: { usda: 2261421, per100g: [389, 13.2, 69.9, 6.31, 10.5] },
    price: { pounds: 0.85, buys: [1, "kg"], shop: "Aldi", link: "https://www.aldi.co.uk/product/everyday-essentials-porridge-oats-000000000000337387" },
  },
  cornflour: {
    names: ["cornflour"],
    grams: { tbsp: 8 },
    // Cornstarch
    nutrition: { usda: 169698, per100g: [381, 0.26, 91.27, 0.05, 0.9] },
    price: { pounds: 1.35, buys: [400, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-pantry-cornflour-000000000000675134" },
  },
  bakingPowder: {
    names: ["baking powder"],
    grams: { tsp: 4.6 },
    // Leavening agents, baking powder, double-acting, straight phosphate
    nutrition: { usda: 172804, per100g: [51, 0.1, 24.1, 0, 0.2] },
    price: { pounds: 0.65, buys: [200, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-pantry-baking-powder-000000000387015001" },
  },
  bicarbonate: {
    names: ["bicarbonate"],
    grams: { tsp: 4.6 },
    // Leavening agents, baking soda
    nutrition: { usda: 175040, per100g: [0, 0, 0, 0, 0] },
    price: { pounds: 0.65, buys: [200, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-pantry-bicarbonate-of-soda-000000000387015002" },
  },
  vanilla: {
    names: ["vanilla extract"],
    grams: { tsp: 4.2, tbsp: 13, ml: 0.88 },
    // Vanilla extract
    nutrition: { usda: 173471, per100g: [288, 0.06, 12.65, 0.06, 0] },
    price: { pounds: 7.39, buys: [60, "ml"], shop: "Real Foods", link: "https://www.realfoods.co.uk/product/51172/organic-madagascan-extract-vanilla" },
  },
  cacao: {
    // Counted and priced as plain cocoa powder.
    names: ["cacao powder"],
    // Cocoa, dry powder, unsweetened
    nutrition: { usda: 169593, per100g: [228, 19.6, 57.9, 13.7, 37] },
    price: { pounds: 2.99, buys: [250, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-pantry-cocoa-powder-000000000000760817" },
  },
  chocolateChips: {
    names: ["dark chocolate chips"],
    // Chocolate, dark, 45- 59% cacao solids
    nutrition: { usda: 170271, per100g: [546, 4.88, 61.17, 31.28, 7] },
    price: { pounds: 1.19, buys: [100, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-pantry-dark-chocolate-chips-000000000383282003" },
  },
  darkChocolate: {
    // A handful weighs the same as one of nuts.
    names: ["dark chocolate"],
    grams: { handful: 30 },
    nutrition: { label: "https://www.aldi.co.uk/product/moser-roth-dark-70-cocoa-chocolate-000000000297252019", per100g: [578.5, 9.5, 33.6, 42.5, 11.8] },
    price: { pounds: 2.49, buys: [125, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/moser-roth-dark-70-cocoa-chocolate-000000000297252019" },
  },
  sugar: {
    names: ["sugar (normal, coconut or palm)", "sweetener of choice"],
    grams: { tsp: 4.2 },
    // Sugars, granulated
    nutrition: { usda: 169655, per100g: [387, 0, 99.98, 0, 0] },
    price: { pounds: 1.09, buys: [1, "kg"], ...ons },
  },
  brownSugar: {
    names: ["brown sugar"],
    grams: { tsp: 4.6 },
    // Sugars, brown
    nutrition: { usda: 168833, per100g: [380, 0.12, 98.09, 0, 0] },
    price: { pounds: 2.15, buys: [500, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-pantry-light-brown-sugar-000000000670891002" },
  },
  mapleSyrup: {
    names: ["maple syrup"],
    grams: { tbsp: 20, ml: 1.33 },
    // Syrups, maple
    nutrition: { usda: 169661, per100g: [260, 0.04, 67.04, 0.06, 0] },
    price: { pounds: 3.99, buys: [250, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/specially-selected-maple-syrup-000000000000263232" },
  },

  // Nuts, seeds and powders. A handful of nuts is 30 g: https://www.bda.uk.com/foodfacts/portion_sizes
  cashews: {
    names: ["cashews", "toasted cashews (optional)"],
    grams: { tbsp: 8.6 },
    // Nuts, cashew nuts, raw
    nutrition: { usda: 170162, per100g: [553, 18.22, 30.19, 43.85, 3.3] },
    price: { pounds: 1.69, buys: [200, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-foodie-market-cashew-nuts-000000000000384094" },
  },
  pistachios: {
    // The page does not say whether they are shelled.
    names: ["pistachios", "pistachio nuts"],
    grams: { handful: 30 },
    // Nuts, pistachio nuts, raw
    nutrition: { usda: 170184, per100g: [560, 20.16, 27.17, 45.32, 10.6] },
    price: { pounds: 2.09, buys: [250, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-foodie-market-unsalted-pistachios-000000000000717181" },
  },
  hazelnuts: {
    names: ["hazelnuts"],
    grams: { handful: 30 },
    // Nuts, hazelnuts or filberts
    nutrition: { usda: 170581, per100g: [628, 14.95, 16.7, 60.75, 9.7] },
    price: { pounds: 36, buys: [1, "kg"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/hazelnuts-roasted-and-blanched" },
  },
  pumpkinSeeds: {
    names: ["pumpkin seeds"],
    grams: { handful: 30 },
    // Seeds, pumpkin and squash seed kernels, dried
    nutrition: { usda: 170556, per100g: [559, 30.23, 10.71, 49.05, 6] },
    price: { pounds: 1.69, buys: [250, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-foodie-market-pumpkin-seeds-000000000309975001" },
  },
  hempSeeds: {
    names: ["hemp seeds"],
    grams: { tbsp: 10 },
    // Seeds, hemp seed, hulled
    nutrition: { usda: 170148, per100g: [553, 31.56, 8.67, 48.75, 4] },
    price: { pounds: 2.99, buys: [250, "g"], shop: "Real Foods", link: "https://www.realfoods.co.uk/product/8134/organic-hemp-seeds" },
  },
  chiaSeeds: {
    names: ["chia seeds"],
    grams: { tbsp: 10.5 },
    // Seeds, chia seeds, dried
    nutrition: { usda: 170554, per100g: [486, 16.54, 42.12, 30.74, 34.4] },
    price: { pounds: 1.79, buys: [200, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-foodie-market-whole-chia-seeds-000000000386021001" },
  },
  sesameSeeds: {
    names: ["sesame seeds (optional)"],
    grams: { tbsp: 9 },
    // Seeds, sesame seeds, whole, dried
    nutrition: { usda: 170150, per100g: [573, 17.73, 23.45, 49.67, 11.8] },
    price: { pounds: 0.85, buys: [42, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-sesame-seeds-000000000000559073" },
  },
  tahini: {
    names: ["tahini"],
    grams: { tbsp: 15 },
    // Seeds, sesame butter, tahini, from roasted and toasted kernels (most common type)
    nutrition: { usda: 170189, per100g: [595, 17, 21.19, 53.76, 9.3] },
    price: { pounds: 3.25, buys: [300, "g"], shop: "Morrisons", link: "https://groceries.morrisons.com/products/cypressa-tahini/110341981" },
  },
  nutButter: {
    // Counted as peanut butter.
    names: ["peanut/almond butter"],
    grams: { tbsp: 16 },
    // Peanut butter, smooth style, without salt
    nutrition: { usda: 172470, per100g: [598, 22.21, 22.31, 51.36, 5] },
    price: { pounds: 0.95, buys: [340, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/grandessa-smooth-peanut-butter-000000000283841001" },
  },
  nutritionalYeast: {
    // Two level tablespoons weigh 9 g: https://www.nowfoods.com/products/supplements/nutritional-yeast-flakes
    names: ["nutritional yeast"],
    grams: { tbsp: 4.5 },
    nutrition: { label: "https://www.ocado.com/products/marigold-engevita-b12-nutritional-yeast-flakes-594317011", per100g: [349, 47, 19, 5, 20] },
    price: { pounds: 4, buys: [100, "g"], shop: "Ocado", link: "https://www.ocado.com/products/marigold-engevita-b12-nutritional-yeast-flakes-594317011" },
  },
  maca: {
    // A tablespoon weighs 10 g: https://www.priceplow.com/sunfood-superfoods/maca-powder-raw-organic
    names: ["maca powder"],
    grams: { tbsp: 10 },
    nutrition: { label: "https://www.ocado.com/products/naturya-organic-maca-powder-87740011", per100g: [327, 10, 61, 0.8, 18] },
    price: { pounds: 8, buys: [300, "g"], shop: "Ocado", link: "https://www.ocado.com/products/naturya-organic-maca-powder-87740011" },
  },
  lionsMane: {
    // Weighed as cocoa powder.
    names: ["lions mane mushroom powder"],
    grams: { tbsp: 5.4 },
    nutrition: { unknown: "no label found" },
    price: { pounds: 24.19, buys: [150, "g"], shop: "Real Foods", link: "https://www.realfoods.co.uk/product/47336/lion-s-mane-mushroom-powder" },
  },
  chaga: {
    names: ["chaga mushroom powder"],
    grams: { tbsp: null },
    nutrition: { unknown: "no label found" },
    price: { unknown: "no price found" },
  },

  // Milk, cheese, oil, vinegar, sauces and wine
  plantMilk: {
    // Counted as unsweetened soya milk.
    names: ["soy milk", "non-dairy milk", "unsweetened plant-based milk"],
    grams: { ml: 1.03 },
    // Soymilk (all flavors), unsweetened, with added calcium, vitamins A and D
    nutrition: { usda: 175215, per100g: [33, 2.86, 1.74, 1.61, 0.5] },
    price: { pounds: 1.8, buys: [1, "l"], ...ons },
  },
  veganParmesan: {
    // A tablespoon weighs the same as grated parmesan (USDA 171247).
    names: ["vegan parmesan cheese", "vegan parmesan, plus extra to serve"],
    grams: { tbsp: 5 },
    nutrition: { label: "https://www.ocado.com/products/violife-non-dairy-cheese-alternative-prosociano-with-parmesan-flavour/362615011", per100g: [290, 1.8, 32, 17, null] },
    price: { pounds: 3.75, buys: [150, "g"], shop: "Ocado", link: "https://www.ocado.com/products/violife-non-dairy-cheese-alternative-prosociano-with-parmesan-flavour/362615011" },
  },
  oliveOil: {
    names: ["olive oil"],
    grams: { tbsp: 13.5, ml: 0.913 },
    // Oil, olive, salad or cooking
    nutrition: { usda: 171413, per100g: [884, 0, 0, 100, 0] },
    price: { pounds: 5.29, buys: [1, "l"], shop: "Aldi", link: "https://www.aldi.co.uk/product/solesta-olive-oil-000000000000511100" },
  },
  extraVirginOliveOil: {
    names: ["extra virgin olive oil"],
    grams: { tbsp: 13.5, ml: 0.913 },
    // Oil, olive, salad or cooking
    nutrition: { usda: 171413, per100g: [884, 0, 0, 100, 0] },
    price: { pounds: 5.99, buys: [1, "l"], shop: "Aldi", link: "https://www.aldi.co.uk/product/solesta-extra-virgin-olive-oil-000000000000488795" },
  },
  neutralOil: {
    names: ["neutral oil", "oil", "oil for frying"],
    grams: { tbsp: 14, ml: 0.92, "": null },
    // Oil, canola
    nutrition: { usda: 172336, per100g: [884, 0, 0, 100, 0] },
    price: { pounds: 1.45, buys: [1, "l"], shop: "Aldi", link: "https://www.aldi.co.uk/product/solesta-vegetable-oil-000000000000335872" },
  },
  sesameOil: {
    names: ["sesame oil"],
    grams: { tbsp: 13.6, ml: 0.92 },
    // Oil, sesame, salad or cooking
    nutrition: { usda: 171016, per100g: [884, 0, 0, 100, 0] },
    price: { pounds: 5.4, buys: [320, "ml"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/sesame-oil" },
  },
  ciderVinegar: {
    names: ["apple cider vinegar"],
    grams: { tbsp: 14.9 },
    // Vinegar, cider
    nutrition: { usda: 173469, per100g: [21, 0, 0.93, 0, 0] },
    price: { pounds: 1.59, buys: [500, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-deli-cider-vinegar-000000000337357001" },
  },
  riceVinegar: {
    // Counted as distilled vinegar.
    names: ["rice vinegar"],
    grams: { tbsp: 14.9 },
    // Vinegar, distilled
    nutrition: { usda: 172237, per100g: [18, 0, 0.04, 0, 0] },
    price: { pounds: 4.5, buys: [500, "ml"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/mizkan-rice-vinegar" },
  },
  balsamicVinegar: {
    names: ["balsamic vinegar"],
    grams: { tsp: 5.3 },
    // Vinegar, balsamic
    nutrition: { usda: 172241, per100g: [88, 0.49, 17.03, 0, null] },
    price: { pounds: 1.49, buys: [500, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/the-deli-balsamic-vinegar-of-modena-000000000000335643" },
  },
  soySauce: {
    names: ["soy sauce", "soy sauce or tamari", "soy sauce or vegan fish sauce"],
    grams: { tbsp: 16, tsp: 5.3 },
    // Soy sauce made from soy and wheat (shoyu)
    nutrition: { usda: 174277, per100g: [53, 8.14, 4.93, 0.57, 0.8] },
    price: { pounds: 0.55, buys: [150, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/asia-specialities-light-soy-sauce-000000000334630002" },
  },
  coconutAminos: {
    // The label is per 100 ml, and prints "less than 1 g" for protein, fat and fibre.
    names: ["coconut aminos"],
    grams: { ml: 1 },
    nutrition: { label: "https://www.ocado.com/products/biona-organic-coconut-aminos-classic/513856011", per100g: [84, 1, 21, 1, 1] },
    price: { pounds: 4, buys: [250, "ml"], shop: "Ocado", link: "https://www.ocado.com/products/biona-organic-coconut-aminos-classic/513856011" },
  },
  chilliPaste: {
    // Counted as sriracha.
    names: ["red chili paste/sauce (I use Sambal Oelek)"],
    grams: { tbsp: 15 },
    // Sauce, hot chile, sriracha
    nutrition: { usda: 171186, per100g: [93, 1.93, 19.16, 0.93, 2.2] },
    price: { pounds: 3.2, buys: [200, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/lucullus-sambal-oelek" },
  },
  pomegranateMolasses: {
    // The label is per 100 ml.
    names: ["pomegranate molasses"],
    grams: { ml: 1 },
    nutrition: { label: "https://belazu.com/shop-all/pomegranate-molasses/", per100g: [263, 0.5, 62.6, 1.1, null] },
    price: { pounds: 3.79, buys: [300, "ml"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/pomegranate-molasses" },
  },
  whiteWine: {
    // Counted as poured: cooking takes some of the alcohol away.
    names: ["white wine", "dry white wine, or extra vegetable stock"],
    grams: { ml: 0.994 },
    // Alcoholic beverage, wine, table, white
    nutrition: { usda: 174837, per100g: [82, 0.07, 2.6, 0, 0] },
    price: { pounds: 4.89, buys: [750, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/estevez-chilean-sauvignon-blanc-000000000000578783" },
  },
  redWine: {
    // Counted as poured: cooking takes some of the alcohol away.
    names: ["dry red wine"],
    grams: { ml: 0.994 },
    // Alcoholic beverage, wine, table, red
    nutrition: { usda: 173190, per100g: [85, 0.07, 2.61, 0, 0] },
    price: { pounds: 4.69, buys: [750, "ml"], shop: "Aldi", link: "https://www.aldi.co.uk/product/estevez-chilean-merlot-000000000000578801" },
  },
  stockCube: {
    names: ["veg stock cube", "veg stock cubes"],
    grams: { cube: 5.9 },
    nutrition: { label: "https://www.ocado.com/products/oxo-12-vegetable-stock-cubes/19366011", copy: true, per100g: [271, 7.9, 49.1, 4.6, 0.8] },
    price: { pounds: 0.69, buys: [12, "cube"], shop: "Aldi", link: "https://www.aldi.co.uk/product/bramwells-vegetable-stock-cubes-000000000723296003" },
  },
  bouillon: {
    // The powder in the stock: 20 g makes a litre.
    names: ["vegetable stock", "warm vegetable stock, made with Marigold bouillon powder and water"],
    grams: { ml: 0.02 },
    nutrition: { label: "https://www.ocado.com/products/marigold-swiss-vegetable-bouillon-powder-12984011", per100g: [240, 9.6, 30.8, 8.3, null] },
    price: { pounds: 2.5, buys: [150, "g"], shop: "Ocado", link: "https://www.ocado.com/products/marigold-swiss-vegetable-bouillon-powder-12984011" },
  },

  // Dried herbs and spices
  curryPowder: {
    // Counted as curry powder.
    names: ["garam masala", "garam masala or curry powder"],
    grams: { tsp: 2 },
    // Spices, curry powder
    nutrition: { usda: 170924, per100g: [325, 14.29, 55.83, 14.01, 53.2] },
    price: { pounds: 0.89, buys: [90, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-garam-malasa-powder-000000000336690003" },
  },
  paprika: {
    names: ["paprika", "paprika or turmeric powder"],
    grams: { tsp: 2.3 },
    // Spices, paprika
    nutrition: { usda: 171329, per100g: [282, 14.14, 53.99, 12.89, 34.9] },
    price: { pounds: 0.99, buys: [60, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-paprika-sweet-000000000000729118" },
  },
  smokedPaprika: {
    names: ["smoked paprika"],
    grams: { tsp: 2.3 },
    // Spices, paprika
    nutrition: { usda: 171329, per100g: [282, 14.14, 53.99, 12.89, 34.9] },
    price: { pounds: 0.69, buys: [40, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-smoked-paprika-000000000000575323" },
  },
  chilliFlakes: {
    names: ["chilli flakes", "red chilli flakes (optional)", "red chili pepper flakes", "red pepper flake"],
    grams: { tsp: 1.8, tbsp: 5.3 },
    // Spices, pepper, red or cayenne
    nutrition: { usda: 170932, per100g: [318, 12.01, 56.63, 17.27, 27.2] },
    price: { pounds: 0.79, buys: [29, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-crushed-chillies-000000000000335923" },
  },
  driedScotchBonnet: {
    // Counted as chilli flakes, priced as dried habanero.
    names: ["dried scotch bonnet"],
    grams: { tbsp: 5.3 },
    // Spices, pepper, red or cayenne
    nutrition: { usda: 170932, per100g: [318, 12.01, 56.63, 17.27, 27.2] },
    price: { pounds: 4.9, buys: [20, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/cool-chile-co-whole-habanero-chillies-20g" },
  },
  chilliPowder: {
    names: ["chilli powder"],
    grams: { tsp: 2.7 },
    // Spices, chili powder
    nutrition: { usda: 171319, per100g: [282, 13.46, 49.7, 14.28, 34.8] },
    price: { pounds: 1.09, buys: [47, "g"], shop: "Morrisons", link: "https://groceries.morrisons.com/products/morrisons-hot-chilli-powder/106624364" },
  },
  turmeric: {
    names: ["turmeric", "ground turmeric"],
    grams: { tsp: 3 },
    // Spices, turmeric, ground
    nutrition: { usda: 172231, per100g: [312, 9.68, 67.14, 3.25, 22.7] },
    price: { pounds: 0.75, buys: [40, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-ground-turmeric-000000000488554001" },
  },
  cumin: {
    names: ["cumin"],
    grams: { tsp: 2.1, tbsp: 6 },
    // Spices, cumin seed
    nutrition: { usda: 170923, per100g: [375, 17.81, 44.24, 22.27, 10.5] },
    price: { pounds: 0.65, buys: [40, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-cumin-000000000000335731" },
  },
  fennelSeed: {
    names: ["fennel seed", "fennel seeds powder"],
    grams: { tsp: 2 },
    // Spices, fennel seed
    nutrition: { usda: 171323, per100g: [345, 15.8, 52.29, 14.87, 39.8] },
    price: { pounds: 1.8, buys: [75, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/fennel-seeds-catering-size" },
  },
  cinnamon: {
    names: ["ground cinnamon"],
    grams: { tsp: 2.6 },
    // Spices, cinnamon, ground
    nutrition: { usda: 171320, per100g: [247, 3.99, 80.59, 1.24, 53.1] },
    price: { pounds: 0.99, buys: [68, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-ground-cinnamon-000000000000727708" },
  },
  blackPepper: {
    names: ["black pepper", "ground black pepper", "pepper"],
    grams: { tsp: 2.3 },
    // Spices, pepper, black
    nutrition: { usda: 170931, per100g: [251, 10.39, 63.95, 3.26, 25.3] },
    price: { pounds: 1.59, buys: [100, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-ground-black-pepper-000000000335929003" },
  },
  driedOregano: {
    names: ["dried oregano"],
    grams: { tsp: 1 },
    // Spices, oregano, dried
    nutrition: { usda: 171328, per100g: [265, 9, 68.92, 4.28, 42.5] },
    price: { pounds: 3.2, buys: [50, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/oregano-catering-size" },
  },
  mixedHerbs: {
    // Weighed as dried thyme leaves.
    names: ["dried mixed herbs"],
    grams: { tbsp: 2.7 },
    nutrition: { label: "https://www.aldi.co.uk/product/ready-set-cook-mixed-herbs-000000000000335977", per100g: [279.9, 12, 22, 7.1, 40] },
    price: { pounds: 0.59, buys: [11, "g"], shop: "Aldi", link: "https://www.aldi.co.uk/product/ready-set-cook-mixed-herbs-000000000000335977" },
  },
  sumac: {
    // Weighed as paprika.
    names: ["sumac"],
    grams: { tbsp: 6.8 },
    nutrition: { label: "https://www.marksandspencer.com/food/sumac/p/fdp60638919", per100g: [301, 3.8, 16.7, 14.1, 45.9] },
    price: { pounds: 3.2, buys: [75, "g"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/sumac" },
  },
  paellaSeasoning: {
    names: ["paella seasoning"],
    grams: { sachet: 3 },
    nutrition: { unknown: "no label found" },
    price: { pounds: 3.7, buys: [2, "sachet"], shop: "Sous Chef", link: "https://www.souschef.co.uk/products/paella-seasoning-sachets-x-2" },
  },
};
