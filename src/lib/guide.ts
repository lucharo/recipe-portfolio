const KEY = "cooking-guide-hidden-until";
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The controls are shown again a week after they were last closed. */
export const shouldShowGuide = () => {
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
