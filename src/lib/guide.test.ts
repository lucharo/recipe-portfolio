// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { hideGuideForAWeek, shouldShowGuide } from "./guide.ts";

const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test("shows on the first visit, then again a week after it was closed", () => {
  expect(shouldShowGuide()).toBe(true);
  hideGuideForAWeek();
  vi.advanceTimersByTime(7 * DAY - 1);
  expect(shouldShowGuide()).toBe(false);
  vi.advanceTimersByTime(1);
  expect(shouldShowGuide()).toBe(true);
});

test("shows when the saved time cannot be read", () => {
  hideGuideForAWeek();
  localStorage.setItem(localStorage.key(0)!, "broken");
  expect(shouldShowGuide()).toBe(true);
});
