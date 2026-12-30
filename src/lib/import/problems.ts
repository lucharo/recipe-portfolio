/** Why a link could not be read, in words for the person who pasted it. */
export const PROBLEMS = {
  "bad-link": "That is not a web address we can open.",
  private: "We can only open public web pages.",
  "not-found": "There is no page at that link.",
  blocked: "That site does not let us read its pages.",
  failed: "That site did not send us the page.",
  redirects: "That link sent us around too many times.",
  slow: "That site took too long to answer.",
  "too-big": "That page is too big for us to read.",
  "not-a-page": "That link is a file, not a web page.",
  "no-recipe": "We opened the page but found no recipe on it.",
  offline: "We could not get through. Check your connection and try again.",
  "too-many": "Too many links at once. Wait a few seconds and try again.",
  unavailable: "Reading links is not working right now.",
} as const;

export type Problem = keyof typeof PROBLEMS;
