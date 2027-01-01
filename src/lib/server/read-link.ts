import { MAX_AI_TEXT } from "../import/ai-text.ts";
import { fromPage, fromText, type ImportedRecipe } from "../import/import.ts";
import type { Problem } from "../import/problems.ts";
import { checkLink, isPublicIp } from "./address.ts";
import { sortText, type AiEnv } from "./ask-ai.ts";

const MAX_REDIRECTS = 5;
const MAX_PAGE_BYTES = 2_000_000;
const MAX_LINK_BODY = 4096;
// JSON can write one byte of text as six, such as "\u0007".
const MAX_TEXT_BODY = 6 * MAX_AI_TEXT + 100;
const TIME_LIMIT_MS = 10_000;

/** Every IP address of a name, IPv4 and IPv6. None when the name does not exist. */
export type Lookup = (name: string, signal: AbortSignal) => Promise<string[]>;
type Fetch = (url: string, options: RequestInit) => Promise<Response>;

class ReadError extends Error {
  problem: Problem;
  constructor(problem: Problem) {
    super(problem);
    this.problem = problem;
  }
}

/** Looks a name up over HTTPS, since a Worker has no DNS of its own to ask. */
export const lookupWith =
  (get: Fetch): Lookup =>
  async (name, signal) => {
    const ask = async (type: "A" | "AAAA") => {
      const response = await get(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, {
        headers: { Accept: "application/dns-json" },
        signal,
      });
      const { Status, Answer = [] } = (await response.json()) as { Status: number; Answer?: { type: number; data: string }[] };
      // 0 is an answer and 3 is "no such name". Anything else means we do not know, so we do not go there.
      if (!response.ok || (Status !== 0 && Status !== 3)) throw new ReadError("failed");
      return Answer.filter((answer) => answer.type === 1 || answer.type === 28).map((answer) => answer.data);
    };
    return (await Promise.all([ask("A"), ask("AAAA")])).flat();
  };

/** Reads at most `limit` bytes and hangs up on anything longer. Null when it was longer. */
const readBytes = async (body: ReadableStream<Uint8Array> | null, limit: number): Promise<Uint8Array | null> => {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      void reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
};

const decode = (bytes: Uint8Array, contentType: string): string => {
  const start = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
  const mark = start.startsWith("\u00ef\u00bb\u00bf") ? "utf-8" : null;
  const name = mark ?? (/charset\s*=\s*["']?([\w:.-]+)/i.exec(contentType) ?? /<meta[^>]{0,200}charset\s*=\s*["']?([\w:.-]+)/i.exec(start))?.[1];
  try {
    return new TextDecoder(name ?? "utf-8").decode(bytes);
  } catch {
    // A charset nobody has heard of.
    return new TextDecoder().decode(bytes);
  }
};

/** Follows a link to its page, checking every address on the way. */
const openPage = async (link: string, get: Fetch, lookup: Lookup, signal: AbortSignal): Promise<{ url: URL; response: Response }> => {
  let next = checkLink(link);
  for (let redirects = 0; ; redirects++) {
    if (typeof next === "string") throw new ReadError(next);
    const url: URL = next;
    // The fetch looks the name up again, so an answer that changes in between gets past this check, and a Worker has no
    // way to connect to the address we checked. We accept that here: a Worker runs on Cloudflare's network, with no
    // private network or metadata service of ours behind it, and only a recipe ever comes back, never the page.
    const ips = await lookup(url.hostname, signal);
    if (!ips.length) throw new ReadError("not-found");
    if (!ips.every(isPublicIp)) throw new ReadError("private");

    // Nothing from the visitor goes along: no cookies, address or browser name.
    const response = await get(url.href, {
      redirect: "manual",
      signal,
      headers: { Accept: "text/html,application/xhtml+xml,text/plain;q=0.8", "User-Agent": "Mozilla/5.0 (compatible; RecipeReader/1.0)" },
    });
    const to = [301, 302, 303, 307, 308].includes(response.status) ? response.headers.get("Location") : null;
    if (to === null) return { url, response };
    void response.body?.cancel().catch(() => {});
    if (redirects === MAX_REDIRECTS) throw new ReadError("redirects");
    next = checkLink(to, url);
  }
};

const readPage = async (link: string, get: Fetch, lookup: Lookup, signal: AbortSignal): Promise<ImportedRecipe> => {
  const { url, response } = await openPage(link, get, lookup, signal);
  const refuse = (problem: Problem) => {
    void response.body?.cancel().catch(() => {});
    return new ReadError(problem);
  };
  if ([404, 410].includes(response.status)) throw refuse("not-found");
  if ([401, 402, 403, 429, 451].includes(response.status)) throw refuse("blocked");
  if (!response.ok) throw refuse("failed");
  const contentType = response.headers.get("Content-Type") ?? "";
  const type = contentType.split(";")[0].trim().toLowerCase();
  if (!["text/html", "application/xhtml+xml", "text/plain"].includes(type)) throw refuse("not-a-page");
  const bytes = await readBytes(response.body, MAX_PAGE_BYTES);
  if (!bytes) throw new ReadError("too-big");

  const text = decode(bytes, contentType);
  const recipe = type === "text/plain" ? fromText(text) : fromPage(text, url.href);
  if (!recipe) throw new ReadError("no-recipe");
  return { ...recipe, source: url.href };
};

/** Reads the recipe at a link, or says why not, within 10 seconds. */
export const readLink = async (link: string, get: Fetch, lookup: Lookup): Promise<ImportedRecipe | Problem> => {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The race ends the wait even when a stalled site ignores the signal.
  const late = new Promise<Problem>((resolve) => {
    timer = setTimeout(() => {
      resolve("slow");
      stop.abort();
    }, TIME_LIMIT_MS);
  });
  const read = readPage(link, get, lookup, stop.signal).catch((error): Problem => (error instanceof ReadError ? error.problem : "failed"));
  try {
    return await Promise.race([read, late]);
  } finally {
    clearTimeout(timer);
  }
};

const answer = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

const reply = (result: ImportedRecipe | Problem) =>
  typeof result === "string" ? answer(422, { error: result }) : answer(200, { recipe: result });

/** Only our own page may ask, so other sites cannot use their visitors' browsers to read links here. */
const isOurPage = ({ url, headers }: Request) =>
  headers.get("Origin") === new URL(url).origin && ["same-origin", null].includes(headers.get("Sec-Fetch-Site"));

/** Answers `POST {url}`, or `{text}` for the AI to sort, with `{recipe}` or `{error}`, never with the page itself. */
export const handle = async (request: Request, get: Fetch, lookup = lookupWith(get), env: AiEnv = {}): Promise<Response> => {
  if (request.method !== "POST") return answer(405, { error: "bad-request" });
  if (!isOurPage(request)) return answer(403, { error: "bad-request" });
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type") ?? "")) return answer(415, { error: "bad-request" });
  const body = await readBytes(request.body, MAX_TEXT_BODY).catch(() => new Uint8Array());
  if (!body) return answer(413, { error: "bad-link" });
  let asked: { url?: unknown; text?: unknown } | null = null;
  try {
    asked = JSON.parse(new TextDecoder().decode(body));
  } catch {
    // Not JSON.
  }
  const { url, text } = asked ?? {};
  if (typeof text === "string" && url === undefined) return reply(await sortText(text, env));
  if (body.length > MAX_LINK_BODY) return answer(413, { error: "bad-link" });
  if (typeof url !== "string") return answer(400, { error: "bad-link" });
  return reply(await readLink(url, get, lookup));
};
