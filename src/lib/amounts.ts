const FRACTIONS: Record<string, string> = {
  "0.25": "¼",
  "0.33": "⅓",
  "0.5": "½",
  "0.67": "⅔",
  "0.75": "¾",
};

/** 1.5 → "1½". 0 means "no set amount" (salt to taste), so it shows nothing. */
export const formatQuantity = (quantity: number): string => {
  const q = +quantity.toFixed(2);
  if (q === 0) return "";
  if (Number.isInteger(q)) return String(q);
  if (q >= 100) return String(Math.round(q));
  const whole = Math.floor(q);
  const fraction = FRACTIONS[String(+(q - whole).toFixed(2))];
  if (fraction) return whole ? `${whole}${fraction}` : fraction;
  return String(q);
};

export const formatAmount = (quantity: number, unit: string): string =>
  [formatQuantity(quantity), unit].filter(Boolean).join(" ");

/** Reads what a person types for an amount: "1.5", "1,5", "1/2", "½" or "1½". */
export const parseQuantity = (text: string): number | null => {
  const t = text.trim().replace(",", ".");
  const plain = /^\d*\.?\d+$/;
  if (plain.test(t)) return positive(Number(t));

  const slash = t.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (slash) return positive(Number(slash[1] ?? 0) + Number(slash[2]) / Number(slash[3]));

  const symbol = t.match(/^(\d*)\s*([¼⅓½⅔¾])$/);
  if (symbol) {
    const value = Object.keys(FRACTIONS).find((k) => FRACTIONS[k] === symbol[2]);
    return positive(Number(symbol[1] || 0) + Number(value));
  }
  return null;
};

const positive = (n: number) => (Number.isFinite(n) && n > 0 ? n : null);
