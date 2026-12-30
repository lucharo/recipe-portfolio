import { on } from "svelte/events";
import type { Ingredient } from "../types.ts";
import type { ImportedRecipe } from "./import.ts";

// A change to what is stored gets a new number here, and reads the old key once.
const KEY = "imported-recipes-v1";

export interface Saved {
  id: string;
  recipe: ImportedRecipe;
}

type Unknown = Record<string, unknown>;
const isObject = (value: unknown): value is Unknown => typeof value === "object" && value !== null;
const isText = (value: unknown): value is string => typeof value === "string";
const isMaybeText = (value: unknown): value is string | null => value === null || isText(value);
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
const isCount = (value: unknown, most: number): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= most;

/** Checks data from outside, and copies only the parts we know. Null when anything is wrong with it. */
export const asRecipe = (value: unknown): ImportedRecipe | null => {
  if (!isObject(value)) return null;
  const { name, source, creator, servings, methods, check } = value;
  if (!isText(name) || !isMaybeText(source) || !isMaybeText(creator) || !isTexts(methods) || !isTexts(check)) return null;
  if (servings !== null && !isCount(servings, 999)) return null;
  if (!Array.isArray(value.ingredients)) return null;
  const ingredients: Ingredient[] = [];
  for (const item of value.ingredients) {
    if (!isObject(item)) return null;
    const { name, quantity, unit, steps } = item;
    if (!isText(name) || !isText(unit) || typeof quantity !== "number" || !(quantity >= 0) || !Number.isFinite(quantity)) return null;
    if (!Array.isArray(steps) || !steps.every((step) => isCount(step, methods.length))) return null;
    ingredients.push({ name, quantity, unit, steps });
  }
  return { name, source, creator, servings, ingredients, methods, check };
};

const asList = (text: string | null): Saved[] => {
  let data: unknown;
  try {
    data = JSON.parse(text ?? "[]");
  } catch {
    return [];
  }
  const list = new Map<string, Saved>();
  for (const item of Array.isArray(data) ? data : []) {
    if (!isObject(item) || !isText(item.id) || !/^[a-z0-9]{1,20}$/.test(item.id) || list.has(item.id)) continue;
    const recipe = asRecipe(item.recipe);
    if (recipe) list.set(item.id, { id: item.id, recipe });
  }
  return [...list.values()];
};

const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((n) => (n % 36).toString(36)).join("");

/** The recipes a person added, kept in their browser and nowhere else. */
export class Shelf {
  /** Newest first. */
  list = $state.raw<Saved[]>([]);
  /** Why the last change is only kept until the page closes. */
  problem = $state<"full" | "blocked" | null>(null);
  removed = $state.raw<{ saved: Saved; at: number } | null>(null);
  /** Changes the storage does not have yet, made again on whatever other tabs saved meanwhile. */
  #unsaved: ((list: Saved[]) => Saved[])[] = [];

  /** Reads the saved recipes and follows changes from other tabs, until the returned function is called. */
  open() {
    const read = () => {
      try {
        this.#read();
      } catch {
        this.problem = "blocked";
      }
    };
    read();
    return on(window, "storage", (event) => {
      if (event.key === KEY || event.key === null) read();
    });
  }

  add(recipe: ImportedRecipe): string {
    const id = newId();
    this.#change((list) => [{ id, recipe }, ...list]);
    return id;
  }

  replace(id: string, recipe: ImportedRecipe) {
    this.#change((list) =>
      // Another tab may have deleted it.
      list.some((saved) => saved.id === id) ? list.map((saved) => (saved.id === id ? { id, recipe } : saved)) : [{ id, recipe }, ...list],
    );
  }

  remove(id: string) {
    const at = this.list.findIndex((saved) => saved.id === id);
    if (at < 0) return;
    this.removed = { saved: this.list[at], at };
    this.#change((list) => list.filter((saved) => saved.id !== id));
  }

  undo() {
    if (!this.removed) return;
    const { saved, at } = this.removed;
    this.removed = null;
    this.#change((list) => [...list.slice(0, at), saved, ...list.slice(at)]);
  }

  #read() {
    const before = new Map(this.list.map((saved) => [saved.id, saved]));
    const stored = asList(localStorage.getItem(KEY));
    // The same object when nothing changed, so another tab never restarts what you are cooking.
    this.list = this.#unsaved.reduce((list, update) => update(list), stored).map((saved) => {
      const known = before.get(saved.id);
      return known && JSON.stringify(known) === JSON.stringify(saved) ? known : saved;
    });
  }

  #change(update: (list: Saved[]) => Saved[]) {
    this.list = update(this.list);
    this.#unsaved.push(update);
    try {
      this.#read();
      localStorage.setItem(KEY, JSON.stringify(this.list));
      this.#unsaved = [];
      this.problem = null;
    } catch (error) {
      this.problem = error instanceof DOMException && error.name === "QuotaExceededError" ? "full" : "blocked";
    }
  }
}

export const shelf = new Shelf();
