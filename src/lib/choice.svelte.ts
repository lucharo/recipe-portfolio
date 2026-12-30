import { browser } from "$app/env";
import type { Units } from "./units.ts";

/** A choice such as dark mode. It lives on <html> for the styles, where app.html puts it
 *  before the first paint, and in the browser's storage for the next visit. */
class Choice<T extends string> {
  #name: string;
  #value = $state() as T;

  constructor(name: string, fallback: T) {
    this.#name = name;
    this.#value = browser ? (document.documentElement.dataset[name] as T) : fallback;
  }

  get value() {
    return this.#value;
  }

  set value(value: T) {
    this.#value = value;
    document.documentElement.dataset[this.#name] = value;
    try {
      localStorage.setItem(this.#name, value);
    } catch {
      // Private browsing: the choice lasts until the page closes.
    }
  }
}

export const theme = new Choice<"light" | "dark">("theme", "light");
export const view = new Choice<"grid" | "list">("view", "grid");
export const units = new Choice<Units>("units", "metric");
