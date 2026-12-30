import type { Attachment } from "svelte/attachments";
import type { Ingredient, Recipe } from "./types.ts";

const HOLD_TO_JUMP_MS = 600;
const MOVE_TOLERANCE_PX = 12;

const isControl = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("button, a, input, select, textarea");

/** One person cooking one recipe: how much they are making and which step they are on. */
export class Cooking {
  readonly recipe: Recipe;
  /** 2 means twice the recipe. */
  factor = $state(1);
  on = $state(false);
  step = $state(1);
  /** The step under a finger that has not yet been held long enough to jump. */
  holding = $state<number | null>(null);

  constructor(recipe: Recipe) {
    this.recipe = recipe;
  }

  get total() {
    return this.recipe.methods.length;
  }

  get servings() {
    return +(this.recipe.servings * this.factor).toFixed(1);
  }

  setServings(servings: number) {
    this.factor = Math.max(1, servings) / this.recipe.servings;
  }

  changeServings(by: 1 | -1) {
    this.setServings(by > 0 ? Math.floor(this.servings) + 1 : Math.ceil(this.servings) - 1);
  }

  amount(ingredient: Ingredient) {
    return ingredient.quantity * this.factor;
  }

  /** "I only have 300 g of this": scale the whole recipe to match. */
  setAmount(ingredient: Ingredient, amount: number) {
    if (ingredient.quantity > 0 && amount > 0) this.factor = amount / ingredient.quantity;
  }

  usedIn(ingredient: Ingredient, step = this.step) {
    return ingredient.steps.includes(step);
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
    if (!this.on || event.defaultPrevented || isControl(event.target)) return;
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
      if (!this.on || !e.isPrimary || isControl(e.target)) return;
      const step = Number((e.target as Element).closest<HTMLElement>("[data-step]")?.dataset.step);
      const current: NonNullable<typeof press> = { id: e.pointerId, x: e.clientX, y: e.clientY, jumped: false };
      press = current;
      if (!step) return;
      this.holding = step;
      current.timer = window.setTimeout(() => {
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
      if (jumped) return;
      if (e.clientX < window.innerWidth / 2) this.previous();
      else this.next();
    };

    // A long press on a step must not open the browser's text menu.
    const menu = (e: Event) => {
      if (this.on && !isControl(e.target)) e.preventDefault();
    };

    node.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", release);
    node.addEventListener("contextmenu", menu);
    return () => {
      release();
      node.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", release);
      node.removeEventListener("contextmenu", menu);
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
  document.addEventListener("visibilitychange", request);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", request);
    void lock?.release();
  };
};
