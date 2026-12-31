interface TextPart {
  text: string;
  /** Set when this part is a time you can start a timer for. */
  seconds?: number;
}

const TIME =
  /(?<!\d)(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?(?:\s*|-)(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b|\ba (minute)\b/gi;

const unitSeconds = (unit: string) =>
  unit.startsWith("s") ? 1 : unit.startsWith("m") ? 60 : 3600;

/** Splits a step into plain text and times. A range such as 15-18 minutes rings at the
 *  shorter time, when you should first look at the food. */
export const splitTimes = (step: string): TextPart[] => {
  const parts: TextPart[] = [];
  let at = 0;
  for (const m of step.matchAll(TIME)) {
    if (m.index > at) parts.push({ text: step.slice(at, m.index) });
    const unit = (m[2] ?? m[3]).toLowerCase();
    parts.push({ text: m[0], seconds: Math.round(Number(m[1] ?? 1) * unitSeconds(unit)) });
    at = m.index + m[0].length;
  }
  if (at < step.length) parts.push({ text: step.slice(at) });
  return parts;
};

/** 95 → "1:35", 3700 → "1:01:40" */
export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};
