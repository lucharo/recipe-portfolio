const KEY = "cooking-guide-hidden-until";
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The guide is about tapping, so it shows on touch screens only, and again a week after it was last closed. */
export const shouldShowGuide = () => {
  if (!matchMedia("(any-pointer: coarse)").matches) return false;
  try {
    return !(Number(localStorage.getItem(KEY)) > Date.now());
  } catch {
    return true;
  }
};

export const hideGuideForAWeek = () => {
  try {
    localStorage.setItem(KEY, String(Date.now() + WEEK));
  } catch {
    // Private browsing: it shows again next time.
  }
};
