import type { Recipe } from "../types.ts";
import { clean, htmlLines, pageData, plain, readJson, textLines } from "./html.ts";
import { parseIngredient, type IngredientLine } from "./ingredients.ts";
import { linkSteps, metricStep } from "./steps.ts";

/** A recipe read from a page or pasted text, for a person to check before cooking. */
export interface ImportedRecipe extends Pick<Recipe, "name" | "ingredients" | "methods"> {
  source: string | null;
  creator: string | null;
  servings: number | null;
  /** What to check, in plain words. */
  check: string[];
}

interface Parts {
  name: string;
  servings: { number: number | null; note?: string };
  ingredients: string[];
  steps: string[];
  /** Headings inside the lists, such as "For the sauce". */
  groups: string[];
  check: string[];
}

// 2 MB of plain letters.
export const MAX_INPUT = 2_000_000;
const MAX_PAGE_LINES = 20_000;
export const MAX_LINES = 200;
const MAX_STEP = 5000;
const MAX_INGREDIENT = 300;

export const fold = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const short = (text: string, length = 80) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text);
export const some = (list: string[]) =>
  `${list.slice(0, 6).map((item) => short(item, 50)).join("; ")}${list.length > 6 ? `; and ${list.length - 6} more` : ""}.`.replace(/…\.$/, "…");

const SERVES = [
  /\b(?:serves|servings?|raciones|porciones|para)\b ?:? ?(\d{1,3})(?: ?(?:-|–|to|a|or|o) ?(\d{1,3}))?(?= ?(?:$|[.,;)]|people|persons?|servings?|personas|comensales|raciones|porciones))/,
  /\b(\d{1,3})(?: ?(?:-|–|to|a|or|o) ?(\d{1,3}))? ?\(?(?:servings?|portions?|people|persons?|raciones|porciones|personas|comensales)\b/,
];

export const servingsIn = (text: string): Parts["servings"] | null => {
  const line = fold(text.slice(0, 300));
  for (const pattern of SERVES) {
    const [, low, high] = pattern.exec(line) ?? [];
    if (Number(low) > 0) {
      const number = Number(low);
      return high ? { number, note: `It serves ${low} to ${high}: we used ${low}.` } : { number };
    }
  }
  return null;
};

/** Turns lines into a recipe, with notes on what to check. */
export const finish = (parts: Parts, source: string | null, creator: string | null): ImportedRecipe => {
  const check: string[] = [];
  const lines = parts.ingredients.map((line) => clean(line)).filter((line) => /[\p{L}\p{N}]/u.test(line));
  const steps = parts.steps.map((line) => clean(line)).filter((line) => /[\p{L}\p{N}]/u.test(line));
  const tooLong =
    lines.length > MAX_LINES ||
    steps.length > MAX_LINES ||
    lines.some((line) => line.length > MAX_INGREDIENT) ||
    steps.some((line) => line.length > MAX_STEP);

  const read = lines.slice(0, MAX_LINES).map((line) => {
    // Recipe plugins write "((divided))".
    const text = line.slice(0, MAX_INGREDIENT).replace(/\(\(/g, "(").replace(/\)\)/g, ")");
    return { text, ...parseIngredient(text) };
  });
  const methods = steps.slice(0, MAX_LINES).map((step) => metricStep(step.slice(0, MAX_STEP)));
  const links = linkSteps(read, methods);
  const ingredients = read.map(({ name, quantity, unit }, i) => ({ name, quantity, unit, steps: links[i] }));

  if (!parts.name) check.push("We could not find the title.");
  if (!ingredients.length) check.push("We could not find the ingredients.");
  if (!methods.length) check.push("We could not find the steps.");
  if (methods.length === 1 && methods[0].length > 300) check.push("The steps came as one block of text: split them up.");
  if (parts.servings.note) check.push(parts.servings.note);
  else if (!parts.servings.number) check.push("We could not find how many it serves.");

  const textOf = (test: (line: IngredientLine & { text: string }) => unknown) => read.filter(test).map((line) => line.text);
  const unread = textOf((line) => !line.quantity && /[\d¼-¾⅐-⅞]/.test(line.text));
  if (unread.length) check.push(`We could not read these amounts, so we kept the text: ${some(unread)}`);
  const ranges = textOf((line) => line.range);
  if (ranges.length) check.push(`We used the lower amount of: ${some(ranges)}`);
  const cups = textOf((line) => line.cups);
  if (cups.length) check.push(`Still in cups, because the weight depends on the food: ${some(cups)}`);
  const unused = methods.length ? ingredients.filter((i) => !i.steps.length).map((i) => i.name) : [];
  if (unused.length) check.push(`No step mentions: ${some(unused)}`);
  const groups = [...new Set(parts.groups.map((group) => clean(group).replace(/[:\s]+$/, "")).filter(Boolean))];
  if (groups.length) check.push(`We left out these headings and put everything in one list: ${some(groups)}`);
  if (tooLong) check.push("This is very long, so we left some of it out.");
  check.push(...parts.check);

  return { name: short(parts.name, 150), source, creator, servings: parts.servings.number, ingredients, methods, check };
};

// ---- Plain text ----

interface Line {
  text: string;
  mark: "" | "bullet" | "number";
  /** 1 to 6 for a Markdown or HTML heading. */
  level: number;
  /** A line of dashes or dots, as captions use between parts. */
  gap: boolean;
  /** Set when it starts with an amount we can read, such as "2 eggs". */
  amount?: IngredientLine;
}

const toLine = (raw: string): Line => {
  const gap = !/[\p{L}\p{N}]/u.test(raw);
  const level = /^ ?(#{1,6}) /.exec(raw)?.[1].length ?? 0;
  const text = raw.replace(/^[^\p{L}\p{N}("“'‘«¿¡<~]+/u, "").replace(/\*\*|__/g, "").trim();
  const line: Line = { text, mark: "", level, gap };
  const number = /^(?:(?:step|paso) )?\d{1,2}(?:[.)] ?(?!\d)|[.)] | ?[:–—-] (?=\p{Lu}))/iu.exec(text)?.[0];
  if (number) {
    line.text = text.slice(number.length).trim();
    line.mark = "number";
  } else if (/^ ?(?:[-–—•·▪▫◦●○‣*+✓✔☐□]|\p{Extended_Pictographic})/u.test(raw)) {
    line.mark = "bullet";
  }
  if (/^[\d¼-¾⅐-⅞~]/.test(line.text) && line.text.length < 200) {
    const read = parseIngredient(line.text);
    if (read.quantity) line.amount = read;
  }
  return line;
};

const INGREDIENTS =
  /^(?:the )?(?:ingredients?|ingredientes|you(?:'ll| will)? need|what you(?:'ll| will)? need|necesitas|necesitaras)(?![\p{L}])(.*)$/u;
const METHOD =
  /^(?:the |cooking )?(?:method|directions?|instructions?|steps?|preparation|how to make it|elaboracion|preparacion|modo de preparacion|instrucciones|pasos|procedimiento|metodo|paso a paso|como hacerlo|como se hace)(?![\p{L}])(.*)$/u;
const END =
  /^(?:(?:recipe|chef'?s|cook'?s) )?(?:notes?|notas?|tips?|consejos?|trucos?|nutrition(?:al)?(?: (?:facts|information|info))?|informacion nutricional|valores nutricionales|equipment|utensilios|storage|conservacion|video|comments?|comentarios|(?:\d+ )?reviews?|leave a (?:comment|reply)|deja un comentario|did you make this(?: recipe)?|you may also like|related(?: recipes| posts)?|share this|faqs?|socials?|follow me|more recipes|mas recetas)[ :!?.]*$/;

/** What kind of heading a line is, with whatever follows it after a colon. */
const headingOf = (line: Line): { kind: "ingredients" | "method" | "end"; inline: string } | null => {
  if (line.mark === "number") return null;
  const text = fold(line.text.slice(0, 200)).replace(/[’]/g, "'");
  if (line.level && /^(?:how to make|como hacer|como preparar) /.test(text)) return { kind: "method", inline: "" };
  if (END.test(text)) return { kind: "end", inline: "" };
  for (const [kind, pattern] of [["ingredients", INGREDIENTS], ["method", METHOD]] as const) {
    const rest = pattern.exec(text)?.[1];
    if (rest === undefined) continue;
    const colon = line.text.indexOf(":");
    const inline = colon < 0 ? "" : line.text.slice(colon + 1).trim();
    // "Preparación: 20 min" is a time, not the method.
    if (/^\d+ ?(?:-|–)? ?\d* ?(?:m|h)/i.test(inline)) return null;
    const heading = /^(?: ?[:(–-]| ?$| (?:for|para|list|needed|you)(?![\p{L}])[^.]{0,60}$)/u.test(rest);
    if (heading) return { kind, inline };
  }
  return null;
};

const isLink = (text: string) => /^(?:https?:\/\/|www\.)/i.test(text) || /^(?:#[^\s#]+ ?)+$/.test(text);

const hasAmount = (line: Line) => line.amount !== undefined;
const hasUnit = ({ amount }: Line) => amount !== undefined && (amount.unit !== "" || amount.cups === true);
const isGroup = (line: Line) =>
  line.text.length <= 80 &&
  (line.level > 0 || /:$/.test(line.text) || /^(?:for the|para (?:el|la|los|las)) [^,:.\d]{1,40}$/i.test(line.text)) &&
  !hasAmount(line);

const ENDED = /[.!?)]$/;

/** Cuts a last list where it stops being a list, so a page's footer is not read as steps. */
const listOnly = (lines: Line[]): { kept: Line[]; next?: Line } => {
  const first = lines.findIndex((line) => line.mark);
  let end = lines.length;
  if (first >= 0 && first <= 2 && lines.some((line, i) => i > first && line.mark)) {
    end = first + 1;
    for (let i = end; i < lines.length && i - end < 3; i++) if (lines[i].mark) end = i + 1;
    // The last step may go on over more lines. A full stop at their end tells them from a footer.
    const { mark, text } = lines[end - 1];
    const more = lines.slice(end, end + 1 + lines.slice(end, end + 3).findIndex((line) => ENDED.test(line.text)));
    if (mark === "number" && !ENDED.test(text) && more.every((line) => !line.mark && /^[\p{Ll}\d]/u.test(line.text))) end += more.length;
  }
  const stop = lines.findIndex((line, i) => i > 0 && i < end && (isLink(line.text) || line.gap));
  if (stop > 0) end = stop;
  return { kept: lines.slice(0, end), next: lines.slice(end).find((line) => !line.gap && !isLink(line.text)) };
};

const toSteps = (lines: Line[], groups: string[]): string[] => {
  const steps: string[] = [];
  let numbered = false;
  for (const line of lines) {
    if (line.gap || isLink(line.text) || !line.text || /^(?:step|paso) \d{1,2}$/i.test(line.text)) continue;
    if (isGroup(line)) {
      groups.push(line.text);
      numbered = false;
    } else if (numbered && !line.mark && (/^\p{Ll}/u.test(line.text) || !ENDED.test(steps[steps.length - 1]))) {
      // The rest of a numbered step that was broken over two lines.
      steps[steps.length - 1] += ` ${line.text}`;
    } else {
      steps.push(line.text);
      numbered = line.mark === "number";
    }
  }
  return steps;
};

const toIngredients = (lines: Line[], groups: string[]): string[] => {
  const list: string[] = [];
  for (const line of lines) {
    if (line.gap || isLink(line.text) || !line.text) continue;
    if (/^(?:serves|servings?|makes|para) ?:? ?\d[^,]{0,20}$/i.test(line.text) || /^\d+ (?:servings?|raciones|porciones|personas)$/i.test(line.text)) continue;
    if (isGroup(line)) groups.push(line.text);
    else list.push(line.text);
  }
  return list;
};

const titleOf = (lines: Line[]): string => {
  const line = lines.find((l) => !l.gap && !isLink(l.text) && l.text.length > 1 && !hasAmount(l));
  const text = (line?.text ?? "").slice(0, 300).replace(/(?: ?#[\p{L}\p{N}_]+)+$/u, "").replace(/[\s:]+$/, "");
  return text.length <= 120 ? text : "";
};

const splitInline = (text: string) => (text ? text.split(/[,;] (?=[\d¼-¾⅐-⅞])/).map((part) => toLine(part.trim())) : []);

/** Reads a recipe with headings. */
const withHeadings = (lines: Line[]): Parts | null => {
  const headings = lines.flatMap((line, at) => {
    const heading = headingOf(line);
    return heading ? [{ at, level: line.level, ...heading }] : [];
  });
  const body = (index: number) => {
    const { at, level, inline, kind } = headings[index];
    let end = headings[index + 1]?.at ?? lines.length;
    if (level) {
      const next = lines.slice(at + 1, end).findIndex((line) => line.level > 0 && line.level <= level);
      if (next >= 0) end = at + 1 + next;
    }
    const start = kind === "ingredients" ? splitInline(inline) : inline ? [toLine(inline)] : [];
    return [...start, ...lines.slice(at + 1, end)];
  };

  const check: string[] = [];
  const groups: string[] = [];
  const lists = headings.flatMap((heading, index) => {
    if (heading.kind !== "ingredients") return [];
    const content = body(index);
    return [{ index, at: heading.at, content, amounts: content.filter(hasAmount).length }];
  });
  let method = -1;
  let ingredients: Line[] = [];
  let steps: Line[] = [];
  let top = 0;

  if (lists.length) {
    const best = lists.reduce((a, b) => (b.amounts > a.amounts ? b : a));
    const other = lists.find((list) => list !== best && list.amounts > 1 && list.content[0]?.text !== best.content[0]?.text);
    if (other) check.push("There may be more than one recipe here: we took the one with the most ingredients.");
    method = headings.findIndex((heading, i) => i > best.index && heading.kind === "method");
    top = best.at;
    ingredients = best.content;
    if (method < 0) {
      // No heading for the steps: they start at the first number or full sentence.
      const start = ingredients.findIndex(
        (line, i) => i > 0 && !hasAmount(line) && !isGroup(line) && (line.mark === "number" || /^.{25,}[.!]$/.test(line.text)),
      );
      if (start > 0) {
        steps = ingredients.slice(start);
        ingredients = ingredients.slice(0, start);
      } else ingredients = listOnly(ingredients).kept;
    }
  } else {
    // Only a heading for the steps: the ingredients are the lines with amounts just above it.
    method = headings.findIndex((heading) => heading.kind === "method");
    if (method < 0) return null;
    top = headings[method].at;
    const isPart = (line: Line) => hasAmount(line) || isGroup(line);
    while (top > 0 && isPart(lines[top - 1])) top--;
    ingredients = lines.slice(top, headings[method].at);
    if (ingredients.filter(hasAmount).length < 2) return null;
  }

  if (method >= 0) steps = body(method);
  const { kept, next } = listOnly(steps);
  if (next) check.push(`We stopped reading the steps at “${short(next.text, 60)}”: check nothing is missing.`);

  const amounts = ingredients.filter(hasAmount).length;
  const methods = toSteps(kept, groups);
  const list = toIngredients(ingredients, groups);
  if (!list.length || (!amounts && !methods.length)) return null;
  const nearby = [...lines.slice(Math.max(0, top - 30), top + 1).reverse(), ...ingredients];
  return {
    name: titleOf(lines.slice(0, top)),
    servings: nearby.map((line) => servingsIn(line.text)).find(Boolean) ?? { number: null },
    ingredients: list,
    steps: methods,
    groups,
    check,
  };
};

/** Reads a caption without headings: lines with amounts are ingredients, the rest are steps. */
const withoutHeadings = (lines: Line[]): Parts | null => {
  const amounts = lines.flatMap((line, i) => (hasAmount(line) ? [i] : []));
  const first = amounts.find((at, i) => amounts[i + 1] - at <= 4);
  if (first === undefined) return null;
  // A line of dashes after some steps ends the recipe: what follows is often a translation.
  const isStep = (line: Line) => !line.gap && !hasAmount(line) && !isGroup(line) && /^.{15,}$/.test(line.text);
  let end = lines.length;
  let stepSeen = false;
  for (let i = first; i < lines.length; i++) {
    const line = lines[i];
    if (isLink(line.text) || headingOf(line)?.kind === "end" || (line.gap && stepSeen)) {
      end = i;
      break;
    }
    if (isStep(line)) stepSeen = true;
  }
  const inside = amounts.filter((at) => at >= first && at < end);
  if (inside.length < 3 || inside.filter((at) => hasUnit(lines[at])).length < 2) return null;

  const last = inside[inside.length - 1];
  const groups: string[] = [];
  const ingredients: Line[] = [];
  const steps: Line[] = [];
  lines.slice(first, end).forEach((line, i) => {
    const shortItem = line.text.split(" ").length <= 6 && !/[.!?]$/.test(line.text) && line.mark !== "number";
    const seasoning = /^(?:salt|pepper|sal|pimienta|olive oil|aceite)(?!\p{L})|to taste$|al gusto$/iu.test(line.text);
    const bulleted = line.mark === "bullet" && first + i < last;
    (hasAmount(line) || (shortItem && !isGroup(line) && (seasoning || bulleted)) ? ingredients : steps).push(line);
  });
  const above = lines.slice(0, first);
  return {
    name: titleOf(above.filter((line) => !isGroup(line))),
    servings: above.map((line) => servingsIn(line.text)).find(Boolean) ?? { number: null },
    ingredients: toIngredients(ingredients, groups),
    steps: toSteps(steps, groups),
    groups,
    check: ["There were no headings, so we guessed which lines are ingredients and which are steps."],
  };
};

const readText = (text: string): Parts | null => {
  const lines = text.split(/\r\n?|\n|\u2028/).map(clean).filter(Boolean).slice(0, MAX_PAGE_LINES).map(toLine);
  return withHeadings(lines) ?? withoutHeadings(lines);
};

const CUT = "It was too long, so we only read the first part.";

const cap = (text: string, check: string[]) => {
  if (text.length > MAX_INPUT) check.push(CUT);
  return text.slice(0, MAX_INPUT);
};

/** Reads pasted text, or null when it is not a recipe. */
export const fromText = (text: string): ImportedRecipe | null => {
  const check: string[] = [];
  // Tags go, but the lines and the marks at their start stay.
  const capped = cap(text, check);
  const tagged = /<\/?[a-z]/i.test(capped) || /&[#a-z\d]{2,8};/i.test(capped);
  const parts = readText(tagged ? textLines(capped).join("\n") : capped);
  if (!parts) return null;
  parts.check.push(...check);
  return finish(parts, null, null);
};

// ---- Pages ----

type Data = Record<string, unknown>;
const isData = (value: unknown): value is Data => typeof value === "object" && value !== null && !Array.isArray(value);
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const isType = (data: Data, type: string) => asList(data["@type"]).some((t) => typeof t === "string" && t.split("/").pop() === type);

/** Finds the first recipe in the data, and the name of everything that has an @id. */
const findRecipe = (blocks: unknown[]): { recipe: Data | null; names: Map<string, unknown> } => {
  const names = new Map<string, unknown>();
  let recipe: Data | null = null;
  // A list of things to visit rather than a function calling itself: hostile data can be very deep.
  const left = [...blocks].reverse();
  while (left.length) {
    const next = left.pop();
    if (isData(next)) {
      if (typeof next["@id"] === "string" && next.name) names.set(next["@id"], next.name);
      if (!recipe && isType(next, "Recipe") && (next.recipeIngredient || next.ingredients || next.recipeInstructions)) recipe = next;
    }
    if (typeof next === "object" && next !== null) {
      const inside = Object.values(next);
      for (let i = inside.length - 1; i >= 0; i--) if (typeof inside[i] === "object") left.push(inside[i]);
    }
  }
  return { recipe, names };
};

/** Steps come as text, a list of texts, HowToStep, or HowToSection with steps inside. */
const instructionLines = (value: unknown, groups: string[], depth = 0): string[] => {
  if (depth > 6) return [];
  return asList(value).flatMap((item) => {
    if (typeof item === "string") {
      const lines = textLines(item).map(toLine);
      // "1. Mix. 2. Bake." on a single line.
      const only = lines.length === 1 && lines[0].mark === "number" ? lines[0].text.split(/(?<=[.!?)]) \d{1,2}[.)] (?=\p{Lu})/u) : null;
      return only ? only : toSteps(lines, groups);
    }
    if (!isData(item)) return [];
    const inside = item.itemListElement ?? item.steps;
    if (isType(item, "HowToSection") || isType(item, "ItemList")) {
      const name = plain(item.name);
      if (name) groups.push(short(name));
      return instructionLines(inside, groups, depth + 1);
    }
    const text = plain(item.text) || plain(item.description);
    if (text) return [toLine(text).text];
    return inside ? [instructionLines(inside, groups, depth + 1).join(" ")] : [plain(item.name)];
  });
};

const servingsOf = (value: unknown): Parts["servings"] => {
  const all = asList(value).map(plain).filter(Boolean);
  const number = all.find((text) => /^\d{1,3}$/.test(text) && Number(text) > 0);
  if (number) return { number: Number(number) };
  for (const text of all) {
    const found = servingsIn(text);
    if (found) return found;
  }
  // "4 cups rice" says how much it makes, not how many it feeds.
  return all[0] ? { number: null, note: `The page says it makes “${short(all[0], 60)}”, not how many it serves.` } : { number: null };
};

const fromData = (recipe: Data): Parts => {
  const groups: string[] = [];
  const steps = instructionLines(recipe.recipeInstructions, groups);
  const ingredients = asList(recipe.recipeIngredient ?? recipe.ingredients).flatMap((item) =>
    typeof item === "string" ? textLines(item) : isData(item) ? [plain(item.name)] : [],
  );
  return {
    name: plain(recipe.name),
    servings: servingsOf(recipe.recipeYield),
    ingredients: toIngredients(ingredients.map(toLine), groups),
    steps,
    groups,
    check: [],
  };
};

export const webAddress = (url: string): string | null => {
  try {
    const { protocol, href } = new URL(url);
    return protocol === "https:" || protocol === "http:" ? href : null;
  } catch {
    return null;
  }
};

const creatorOf = (author: unknown, names: Map<string, unknown>): string => {
  const people = asList(author).map((one) =>
    isData(one) ? plain(one.name ?? names.get(String(one["@id"]))) : /^https?:/.test(String(one)) ? "" : plain(one),
  );
  return people.filter(Boolean).slice(0, 3).join(", ");
};

/** Reads a web page, or null when it is not a recipe. */
export const fromPage = (html: string, url: string): ImportedRecipe | null => {
  const check: string[] = [];
  const page = cap(html, check);
  const { data, meta, title } = pageData(page);
  const { recipe, names } = findRecipe(data.map(readJson));
  const about = (...keys: string[]) => keys.map((key) => plain(meta.get(key))).find(Boolean) ?? "";

  let parts = recipe && fromData(recipe);
  if (!parts?.ingredients.length && !parts?.steps.length) {
    // Only trust a page's own text when it has headings: menus and shops have amounts too.
    const lines = htmlLines(page).slice(0, MAX_PAGE_LINES).map(toLine);
    // The words under a video or a post are only in the page's description.
    const caption = meta.get("video") ?? meta.get("og:description") ?? "";
    parts = withHeadings(lines) ?? readText(caption);
  }
  if (!parts) return null;

  // Instagram's title is the whole caption: 'Someone on Instagram: "Tacos…'
  const social = (meta.get("og:title") ?? "").split("\n")[0].replace(/^.{0,100} on Instagram: ["“]/, "");
  const site = about("og:site_name");
  let name = (recipe && plain(recipe.name)) || toLine(plain(social)).text || title || parts.name;
  const ending = / [-–—|·] ([^-–—|·]+)$/.exec(name.slice(-100));
  if (site && ending && fold(ending[1].trim()) === fold(site)) name = name.slice(0, -ending[0].length);

  const handle = /^https:\/\/(?:www\.)?instagram\.com\/([\w.]{1,40})\/(?:p|reel|tv)\//.exec(meta.get("og:url") ?? "")?.[1];
  const creator = creatorOf(recipe?.author, names) || (handle ? `@${handle}` : about("author", "article:author_name"));
  parts.name = name.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
  parts.check.push(...check);
  // "adminSite" is the account that posted it, not a person.
  return finish(parts, webAddress(url), creator && !/^(?:admin|https?:)/i.test(creator) ? short(creator, 100) : null);
};
