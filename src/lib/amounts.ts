const FRACTIONS: Record<string, string> = {
  "0.25": "1/4",
  "0.33": "1/3",
  "0.5": "1/2",
  "0.67": "2/3",
  "0.75": "3/4",
};

/** 1.5 → "1 1/2". 0 means "no set amount" (salt to taste), so it shows nothing. */
export const formatQuantity = (quantity: number): string => {
  const q = +quantity.toFixed(2);
  // Tiny is not nothing: 0.1 g is 0.004 oz.
  if (q === 0) return quantity > 0 ? String(+quantity.toPrecision(1)) : "";
  if (Number.isInteger(q)) return String(q);
  if (q >= 100) return String(Math.round(q));
  const whole = Math.floor(q);
  const fraction = FRACTIONS[String(+(q - whole).toFixed(2))];
  if (fraction) return whole ? `${whole} ${fraction}` : fraction;
  return String(q);
};

/** Reads what a person types for an amount: "1.5", "1,5", "1/2", "½" or "1 1/2". */
export const parseQuantity = (text: string): number | null => {
  const t = text
    // Unicode spells "½" as 1, a special slash (⁄) and 2.
    .replace(/[¼⅓½⅔¾]/, (symbol) => ` ${symbol.normalize("NFKC").replace("⁄", "/")}`)
    .replace(",", ".")
    .trim();
  const [, whole, top, bottom] = t.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/) ?? [];
  const amount = top ? Number(whole ?? 0) + Number(top) / Number(bottom) : /^\d*\.?\d+$/.test(t) ? Number(t) : 0;
  return amount > 0 && Number.isFinite(amount) ? amount : null;
};
