/** The longest text we send to the AI, in UTF-8 bytes. It is part of what one call can cost: see server/ask-ai.ts. */
export const MAX_AI_TEXT = 8000;

export const fitsAi = (text: string) => new TextEncoder().encode(text).length <= MAX_AI_TEXT;
