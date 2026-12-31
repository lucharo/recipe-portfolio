import type { Attachment } from "svelte/attachments";
import { on } from "svelte/events";
import { SvelteMap } from "svelte/reactivity";
import type { Ingredient, Recipe } from "./types.ts";
import { inUnits, type Units } from "./units.ts";

const HOLD_TO_JUMP_MS = 600;
const MOVE_TOLERANCE_PX = 12;

const isControl = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("button, a, input, select, textarea");

/** Step numbers are buttons for the keyboard only. Under a finger they are part of the step. */
const isTappable = (target: EventTarget | null) =>
  isControl(target) && !(target as Element).closest("[data-step-number]");

type Cookable = Pick<Recipe, "servings" | "ingredients" | "methods">;

/** One person cooking one recipe: how much they are making and which step they are on. */
export class Cooking {
  readonly recipe: Cookable;
  /** Ingredients switched on their own, until the page closes. */
  readonly own = new SvelteMap<Ingredient, Units>();
  /** 2 means twice the recipe. */
  factor = $state(1);
  on = $state(false);
  step = $state(1);
  /** The step under the mouse, to show what it uses before you start. */
  hovered = $state<number | null>(null);
  /** The step under a finger that has not yet been held long enough to jump. */
  holding = $state<number | null>(null);

  constructor(recipe: Cookable) {
    this.recipe = recipe;
  }

  get total() {
    return this.recipe.methods.length;
  }

  /** The step whose ingredients stand out. */
  get shown() {
    return this.on ? this.step : this.hovered;
  }

  get servings() {
    return this.recipe.servings && +(this.recipe.servings * this.factor).toFixed(1);
  }

  changeServings(by: 1 | -1) {
    if (!this.recipe.servings || !this.servings) return;
    const servings = by > 0 ? Math.floor(this.servings) + 1 : Math.ceil(this.servings) - 1;
    this.factor = Math.max(1, servings) / this.recipe.servings;
  }

  amount(ingredient: Ingredient) {
    return ingredient.quantity * this.factor;
  }

  /** The amount as it is shown. Only this is ever converted: the recipe and the factor stay metric. */
  shownAmount(ingredient: Ingredient, units: Units) {
    return inUnits(this.amount(ingredient), ingredient.unit, this.own.get(ingredient) ?? units);
  }

  switchUnit(ingredient: Ingredient, units: Units) {
    this.own.set(ingredient, (this.own.get(ingredient) ?? units) === "US" ? "metric" : "US");
  }

  /** "I only have 300 g of this": scale the whole recipe to match. The amount is in the unit shown. */
  setAmount(ingredient: Ingredient, amount: number, units: Units = "metric") {
    if (ingredient.quantity > 0 && amount > 0) this.factor = (amount * this.shownAmount(ingredient, units).size) / ingredient.quantity;
  }

  inUse(ingredient: Ingredient) {
    return this.shown !== null && ingredient.steps.includes(this.shown);
  }

  /** True once every step that needs the ingredient is behind you. */
  finished(ingredient: Ingredient) {
    return this.on && ingredient.steps.length > 0 && Math.max(...ingredient.steps) < this.step;
  }

  start() {
    this.step = 1;
    this.on = true;
  }

  stop() {
    this.on = false;
    this.holding = null;
  }

  go(step: number) {
    this.step = Math.min(this.total, Math.max(1, step));
  }

  next = () => this.go(this.step + 1);
  previous = () => this.go(this.step - 1);

  onKeydown = (event: KeyboardEvent) => {
    if (!this.on || event.defaultPrevented || event.target instanceof HTMLInputElement) return;
    // Space presses the button that has the focus. The arrows and Escape are free.
    if (event.key === " " && isControl(event.target)) return;
    if (event.key === "ArrowRight" || event.key === " ") this.next();
    else if (event.key === "ArrowLeft") this.previous();
    else if (event.key === "Escape") this.stop();
    else return;
    event.preventDefault();
  };

  /** Tap the left half to go back, the right half to go on, hold a step to jump to it. */
  surface: Attachment<HTMLElement> = (node) => {
    let press: { id: number; x: number; y: number; jumped: boolean; timer?: number } | null = null;

    const release = () => {
      window.clearTimeout(press?.timer);
      press = null;
      this.holding = null;
    };

    const down = (e: PointerEvent) => {
      if (!this.on || !e.isPrimary || e.button !== 0 || isTappable(e.target)) return;
      // The first tap after typing an amount only puts the keyboard away.
      if (document.activeElement instanceof HTMLInputElement) return document.activeElement.blur();
      const step = Number((e.target as Element).closest<HTMLElement>("[data-step]")?.dataset.step);
      const current: NonNullable<typeof press> = { id: e.pointerId, x: e.clientX, y: e.clientY, jumped: false };
      press = current;
      if (!step) return;
      this.holding = step;
      current.timer = window.setTimeout(() => {
        if (!this.on) return;
        current.jumped = true;
        this.holding = null;
        this.go(step);
        navigator.vibrate?.(10);
      }, HOLD_TO_JUMP_MS);
    };

    const move = (e: PointerEvent) => {
      if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_TOLERANCE_PX) release();
    };

    const up = (e: PointerEvent) => {
      if (press?.id !== e.pointerId) return;
      const { jumped } = press;
      release();
      if (jumped || !this.on) return;
      if (e.clientX < window.innerWidth / 2) this.previous();
      else this.next();
    };

    // A long press on a step must not open the browser's text menu.
    const menu = (e: Event) => {
      if (this.on && !isTappable(e.target)) e.preventDefault();
    };

    const off = [
      on(node, "pointerdown", down),
      on(window, "pointermove", move),
      on(window, "pointerup", up),
      on(window, "pointercancel", release),
      on(node, "contextmenu", menu),
    ];
    return () => {
      release();
      off.forEach((remove) => remove());
    };
  };
}

/** Keeps the screen on, including after the phone was locked and opened again. */
export const keepAwake = () => {
  let lock: WakeLockSentinel | null = null;
  let stopped = false;
  const request = async () => {
    if (stopped || document.visibilityState !== "visible") return;
    try {
      const granted = await navigator.wakeLock?.request("screen");
      if (stopped) void granted?.release();
      else lock = granted ?? null;
    } catch {
      // Low battery or no support: the recipe still works, the screen may sleep.
    }
  };
  void request();
  const off = on(document, "visibilitychange", request);
  return () => {
    stopped = true;
    off();
    void lock?.release();
  };
};
