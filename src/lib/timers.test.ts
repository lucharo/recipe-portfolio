// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { timers } from "./timers.svelte.ts";

const vibrate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vibrate.mockClear();
  Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
});

afterEach(() => {
  for (const t of [...timers.list]) timers.remove(t.id);
  vi.useRealTimers();
});

test("counts down, rings once and stays until you stop it", () => {
  timers.start("Step 7", 60);
  vi.advanceTimersByTime(45_000);
  expect(timers.left(timers.list[0])).toBe(15);
  expect(vibrate).toHaveBeenCalledTimes(0);
  vi.advanceTimersByTime(60_000);
  expect(timers.list.map((t) => [t.label, timers.left(t)])).toEqual([["Step 7", 0]]);
  expect(vibrate).toHaveBeenCalledTimes(1);
});

test("a timer started after another one rang still counts and rings", () => {
  timers.start("Step 1", 10);
  vi.advanceTimersByTime(20_000);
  timers.start("Step 2", 30);
  vi.advanceTimersByTime(30_250);
  expect(timers.left(timers.list[1])).toBe(0);
  expect(vibrate).toHaveBeenCalledTimes(2);
});

test("stopping a timer leaves the others running, and nothing ticks once none is left", () => {
  timers.start("Step 1", 60);
  timers.start("Step 2", 60);
  timers.remove(timers.list[0].id);
  expect(timers.list.map((t) => t.label)).toEqual(["Step 2"]);
  timers.remove(timers.list[0].id);
  expect(vi.getTimerCount()).toBe(0);
});

test("a paused timer keeps its time left, never rings, and carries on from there", () => {
  timers.start("Step 7", 60);
  vi.advanceTimersByTime(20_000);
  timers.pause(timers.list[0]);
  vi.advanceTimersByTime(300_000);
  expect(timers.left(timers.list[0])).toBe(40);
  expect(vibrate).toHaveBeenCalledTimes(0);
  expect(vi.getTimerCount()).toBe(0); // nothing ticks meanwhile
  timers.resume(timers.list[0]);
  vi.advanceTimersByTime(30_000);
  expect(timers.left(timers.list[0])).toBe(10);
  vi.advanceTimersByTime(10_250);
  expect(timers.left(timers.list[0])).toBe(0);
  expect(vibrate).toHaveBeenCalledTimes(1);
});

test("a paused timer does not hold up one that is still running", () => {
  timers.start("Step 1", 60);
  timers.start("Step 2", 30);
  timers.pause(timers.list[0]);
  vi.advanceTimersByTime(30_250);
  expect(timers.list.map((t) => timers.left(t))).toEqual([60, 0]);
  expect(vibrate).toHaveBeenCalledTimes(1);
});

test("tapping a time twice keeps one timer, and tapping it after it rang starts it again", () => {
  timers.start("Step 7", 60);
  vi.advanceTimersByTime(20_000);
  timers.start("Step 7", 60);
  expect(timers.list.map((t) => timers.left(t))).toEqual([40]);
  vi.advanceTimersByTime(60_000);
  timers.start("Step 7", 60);
  expect(timers.list.map((t) => timers.left(t))).toEqual([60]);
});

test("tapping the time of a paused timer carries it on", () => {
  timers.start("Step 7", 60);
  vi.advanceTimersByTime(20_000);
  timers.pause(timers.list[0]);
  vi.advanceTimersByTime(60_000);
  timers.start("Step 7", 60);
  vi.advanceTimersByTime(10_000);
  expect(timers.list.map((t) => timers.left(t))).toEqual([30]);
});

test("pausing in the moment before it rings does nothing", () => {
  timers.start("Step 7", 0.1);
  vi.advanceTimersByTime(150);
  timers.pause(timers.list[0]);
  vi.advanceTimersByTime(250);
  expect(timers.list.map((t) => t.paused)).toEqual([undefined]);
  expect(vibrate).toHaveBeenCalledTimes(1);
});
