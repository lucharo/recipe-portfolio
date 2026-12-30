/** Reads HTML without a DOM, so it also runs on a server. Everything it returns is plain text. */

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", deg: "°", ordm: "º", ordf: "ª",
  frac12: "½", frac14: "¼", frac34: "¾", frac13: "⅓", frac23: "⅔", frasl: "/", times: "×", middot: "·", bull: "•",
  hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
  iquest: "¿", iexcl: "¡", euro: "€", pound: "£", prime: "′", Prime: "″", thinsp: " ", ensp: " ", emsp: " ",
};
const ACCENTS: Record<string, string> = {
  acute: "\u0301", grave: "\u0300", circ: "\u0302", uml: "\u0308", tilde: "\u0303", cedil: "\u0327", ring: "\u030a",
};

const decodeEntities = (text: string): string =>
  text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}\d{0,2}));/gi, (all, decimal, hex, name) => {
    if (name) {
      if (Object.hasOwn(NAMED, name)) return NAMED[name];
      const accent = ACCENTS[name.slice(1)];
      return accent ? (name[0] + accent).normalize("NFC") : all;
    }
    const code = decimal ? Number(decimal) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : " ";
  });

interface Tag {
  name: string;
  closing: boolean;
  /** Everything between the name and the ">". */
  attributes: string;
  /** What is inside, for a script. */
  inside: string;
}

// What is inside these is never part of a recipe.
const SKIP = /^(script|style|noscript|template|svg|iframe|textarea|title|nav|footer|button|select)$/;

const TAG_NAME = /<([/!?]?)([a-z][a-z0-9-]{0,40})?/iy;

/** Walks the page once, handing over each piece of text and each tag. */
const walk = (html: string, onText: (text: string) => void, onTag: (tag: Tag) => void) => {
  const neverClosed = new Set<string>();
  let quotesClose = true;
  let at = 0;
  let looked = 0;
  while (at < html.length) {
    const open = html.indexOf("<", looked);
    if (open < 0) break;
    looked = open + 1;
    // "5 < 6" is text.
    if (!/[a-z/!?]/i.test(html[looked] ?? "")) continue;
    if (open > at) onText(html.slice(at, open));
    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      if (end < 0) return;
      at = looked = end + 3;
      continue;
    }
    TAG_NAME.lastIndex = open;
    const name = TAG_NAME.exec(html)!;
    const start = open + name[0].length;
    let end = -1;
    // A ">" inside quotes does not end the tag. If a quote never closes, stop minding quotes,
    // so a hostile page cannot make every tag read to the end.
    if (quotesClose) {
      let quote = "";
      for (end = start; end < html.length; end++) {
        const c = html[end];
        if (quote) quote = c === quote ? "" : quote;
        else if (c === '"' || c === "'") quote = c;
        else if (c === ">") break;
      }
      if (end >= html.length) quotesClose = false;
    }
    if (!quotesClose) end = html.indexOf(">", start);
    if (end < 0) {
      onText(html.slice(start));
      return;
    }
    at = end + 1;
    const tag: Tag = {
      name: (name[2] ?? "").toLowerCase(),
      closing: name[1] === "/",
      attributes: html.slice(start, end),
      inside: "",
    };
    if (!tag.closing && SKIP.test(tag.name) && !tag.attributes.endsWith("/") && !neverClosed.has(tag.name)) {
      const close = new RegExp(`</${tag.name}(?![a-z0-9-])`, "gi");
      close.lastIndex = at;
      const found = close.exec(html);
      if (found) {
        tag.inside = html.slice(at, found.index);
        at = found.index;
      } else neverClosed.add(tag.name);
    }
    looked = at;
    onTag(tag);
  }
  if (at < html.length) onText(html.slice(at));
};

const BLOCK =
  /^(address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|td|th|tr|ul)$/;

/** One line, without tags, entities, invisible characters or doubled spaces. */
export const clean = (text: string): string =>
  text
    .replace(/(\d)\ufe0f?\u20e3/g, "$1. ")
    // Control, zero-width and text-direction characters.
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufe0f\ufeff]/g, "")
    // What is left of a tag that was hidden inside another one.
    .replace(/<(?=[a-z/!?])/gi, "")
    .replace(/\s+/g, " ")
    .trim();

/** The readable lines of a page. List items start with "- " and headings with "#", as in Markdown. */
export const htmlLines = (html: string): string[] => {
  const parts: string[] = [];
  let items = 0;
  walk(
    html,
    (text) => parts.push(decodeEntities(text).replace(/\s+/g, " ")),
    ({ name, closing }) => {
      if (name === "li") {
        items = Math.max(0, items + (closing ? -1 : 1));
        parts.push(closing ? "\n" : "\n- ");
      } else if (/^h[1-6]$/.test(name)) {
        parts.push(closing ? "\n" : `\n${"#".repeat(Number(name[1]))} `);
      } else if (name === "ul" || name === "ol") {
        items = closing ? items : 0;
        parts.push("\n");
      } else if (BLOCK.test(name)) {
        // A paragraph inside a list item is still the same item.
        parts.push(items ? " " : "\n");
      }
    },
  );
  return parts.join("").split("\n").map(clean).filter((line) => /[\p{L}\p{N}]/u.test(line));
};

/** Text that may hold HTML, once or twice encoded, as one plain line. */
export const plain = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? clean(textLines(String(value)).join(" ")) : "";

/** The same, keeping its lines. */
export const textLines = (text: string): string[] => htmlLines(decodeEntities(decodeEntities(text)).replace(/\r?\n|\r/g, "<br>"));

const attribute = (attributes: string, name: string): string => {
  const found = new RegExp(`(?:^|\\s)${name}\\s{0,5}=\\s{0,5}(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(attributes);
  return decodeEntities(found?.[1] ?? found?.[2] ?? found?.[3] ?? "");
};

export interface PageData {
  /** The text of each JSON-LD block. */
  data: string[];
  /** <meta> values by property, name or itemprop; the first of each. */
  meta: Map<string, string>;
  title: string;
}

// Broken blocks are slow to refuse, and a real page has a handful.
const MAX_BLOCKS = 100;

export const pageData = (html: string): PageData => {
  const page: PageData = { data: [], meta: new Map(), title: "" };
  walk(html, () => {}, ({ name, closing, attributes, inside }) => {
    if (closing) return;
    if (name === "script") {
      if (/ld\+json/i.test(attributes) && page.data.length < MAX_BLOCKS) page.data.push(inside);
      // YouTube keeps the text under a video in a script.
      const start = page.meta.has("video") ? -1 : inside.indexOf('"shortDescription":"');
      const text = start < 0 ? null : /"[^"\\]*(?:\\.[^"\\]*)*"/y;
      if (text) {
        text.lastIndex = start + '"shortDescription":'.length;
        const value = readJson(text.exec(inside)?.[0] ?? "");
        if (typeof value === "string") page.meta.set("video", value);
      }
    } else if (name === "title" && !page.title) page.title = plain(inside);
    else if (name === "meta" || (name === "link" && /itemprop/i.test(attributes))) {
      const key = (attribute(attributes, "property") || attribute(attributes, "name") || attribute(attributes, "itemprop")).toLowerCase();
      if (key && !page.meta.has(key)) page.meta.set(key, attribute(attributes, "content"));
    }
  });
  return page;
};

/** Reads JSON, forgiving raw line breaks in strings and comments around the block. */
export const readJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.search(/[[{]/);
    const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
    try {
      return JSON.parse(text.slice(Math.max(0, start), end + 1).replace(/[\u0000-\u001f]+/g, " "));
    } catch {
      return undefined;
    }
  }
};
