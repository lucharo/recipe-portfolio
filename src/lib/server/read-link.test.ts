import { afterEach, describe, expect, test, vi } from "vitest";
import { handle, lookupWith, readLink } from "./read-link.ts";

const LIMIT = 2_000_000;
const soup = `<script type="application/ld+json">${JSON.stringify({
  "@type": "Recipe",
  name: "Leek Soup",
  recipeYield: "2",
  recipeIngredient: ["2 leeks"],
  recipeInstructions: ["Boil the leeks."],
})}</script>`;
const recipe = {
  name: "Leek Soup",
  source: "https://example.com/soup",
  creator: null,
  servings: 2,
  ingredients: [{ name: "leeks", quantity: 2, unit: "", steps: [1] }],
  methods: ["Boil the leeks."],
  check: [],
};

const page = (body: BodyInit = soup, type = "text/html", status = 200) => new Response(body, { status, headers: { "Content-Type": type } });
const redirect = (to: string, status = 302) => new Response(null, { status, headers: { Location: to } });
/** A web made of the pages given here. Anything else fails, as a site that is down does. */
const web = (pages: Record<string, () => Response>) =>
  vi.fn(async (url: string, _options: RequestInit) => {
    if (!pages[url]) throw new TypeError("fetch failed");
    return pages[url]();
  });
const lookup = (names: Record<string, string[]> = {}) => vi.fn(async (name: string) => names[name] ?? ["93.184.215.14"]);
const read = (get: ReturnType<typeof web>, names = lookup()) => readLink("https://example.com/soup", get, names);
const visited = (get: ReturnType<typeof web>) => get.mock.calls.map(([url]) => url);

afterEach(() => void vi.useRealTimers());

test("reads the recipe at a link, and sends nothing about the visitor", async () => {
  const get = web({ "https://example.com/soup": () => page() });
  expect(await read(get)).toEqual(recipe);
  const [, { redirect, headers }] = get.mock.calls[0];
  expect({ redirect, headers }).toEqual({
    redirect: "manual",
    headers: { Accept: "text/html,application/xhtml+xml,text/plain;q=0.8", "User-Agent": "Mozilla/5.0 (compatible; RecipeReader/1.0)" },
  });
});

describe("where it goes", () => {
  test.each(["http://127.0.0.1", "http://2130706433", "http://router"])("%s is never looked up or opened", async (link) => {
    const [get, names] = [web({}), lookup()];
    expect(await readLink(link, get, names)).toBe("private");
    expect([get.mock.calls, names.mock.calls]).toEqual([[], []]);
  });

  test.each([[["10.0.0.1"]], [["93.184.215.14", "127.0.0.1"]], [["93.184.215.14", "fd00::1"]], [["nonsense"]]])(
    "a name that leads to %j is never opened",
    async (ips) => {
      const get = web({ "https://example.com/soup": () => page() });
      expect(await read(get, lookup({ "example.com": ips }))).toBe("private");
      expect(get).not.toHaveBeenCalled();
    },
  );

  test("a name that does not exist has no page", async () => {
    expect(await read(web({}), lookup({ "example.com": [] }))).toBe("not-found");
  });

  test.each([301, 302, 303, 307, 308])("follows a %d redirect, and gives the address it ended at", async (status) => {
    const get = web({ "https://example.com/soup": () => redirect("/new", status), "https://example.com/new": () => page() });
    expect(await read(get)).toEqual({ ...recipe, source: "https://example.com/new" });
  });

  test.each([
    ["an IP address", "http://169.254.169.254/latest", "private"],
    ["a name inside a network", "http://inside.example.net/", "private"],
    ["a port", "https://example.com:8080/", "private"],
    ["a file", "file:///etc/passwd", "bad-link"],
  ])("a redirect to %s is refused", async (_, to, problem) => {
    const get = web({ "https://example.com/soup": () => redirect("https://example.org/"), "https://example.org/": () => redirect(to) });
    expect(await read(get, lookup({ "inside.example.net": ["192.168.1.1"] }))).toBe(problem);
    expect(visited(get)).toEqual(["https://example.com/soup", "https://example.org/"]);
  });

  test("five redirects are fine and six are not", async () => {
    const chain = (length: number) =>
      web({
        "https://example.com/soup": () => redirect("/1"),
        ...Object.fromEntries(Array.from({ length }, (_, i) => [`https://example.com/${i + 1}`, () => (i + 1 === length ? page() : redirect(`/${i + 2}`))])),
      });
    expect(await read(chain(5))).toEqual({ ...recipe, source: "https://example.com/5" });
    const six = chain(6);
    expect(await read(six)).toBe("redirects");
    expect(visited(six).at(-1)).toBe("https://example.com/5");
  });
});

describe("what it accepts", () => {
  test.each<[string, () => Response, unknown]>([
    ["a missing page", () => page("", "text/html", 404), "not-found"],
    ["a refusal", () => page("", "text/html", 403), "blocked"],
    ["too many visits", () => page("", "text/html", 429), "blocked"],
    ["a broken site", () => page("", "text/html", 500), "failed"],
    ["a picture", () => page(soup, "image/png"), "not-a-page"],
    ["no type", () => new Response(new TextEncoder().encode(soup)), "not-a-page"],
    ["a page without a recipe", () => page("<h1>Hello</h1>"), "no-recipe"],
    ["xhtml", () => page(soup, "application/xhtml+xml; charset=utf-8"), recipe],
    ["plain text", () => page("Leek Soup\nServes 2\nIngredients\n2 leeks\nMethod\nBoil the leeks.", "text/plain"), recipe],
  ])("%s", async (_, response, result) => {
    expect(await read(web({ "https://example.com/soup": response }))).toEqual(result);
  });

  test("a site that is down", async () => {
    expect(await read(web({}))).toBe("failed");
  });

  test.each<[string, string, string, number[]]>([
    ["the header's charset", "text/html; charset=iso-8859-1", "", [0xf1]],
    ["the page's own charset", "text/html", '<meta charset="windows-1252">', [0xf1]],
    ["UTF-8 when nobody says", "text/html", "", [0xc3, 0xb1]],
    ["UTF-8 when the charset does not exist", "text/html; charset=nope", "", [0xc3, 0xb1]],
  ])("reads %s", async (_, type, start, letter) => {
    const [before, after] = soup.replace("Leek", "Pi~a").split("~").map((part) => [...new TextEncoder().encode(part)]);
    const body = new Uint8Array([...new TextEncoder().encode(start), ...before, ...letter, ...after]);
    expect(await read(web({ "https://example.com/soup": () => page(body, type) }))).toEqual({ ...recipe, name: "Piña Soup" });
  });
});

describe("limits", () => {
  /** Sends pieces of 100 kB for as long as somebody reads them. */
  const stream = (bytes: number) => {
    const state = { sent: 0, cancelled: false };
    const start = new TextEncoder().encode(soup);
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (state.sent >= bytes) return controller.close();
        const piece = new Uint8Array(Math.min(100_000, bytes - state.sent)).fill(32);
        if (!state.sent) piece.set(start);
        state.sent += piece.length;
        controller.enqueue(piece);
      },
      cancel() {
        state.cancelled = true;
      },
    });
    return { body, state };
  };

  test("a page of exactly 2 MB is read", async () => {
    expect(await read(web({ "https://example.com/soup": () => page(stream(LIMIT).body) }))).toEqual(recipe);
  });

  test("one byte more is refused, and an endless page is cut off", async () => {
    expect(await read(web({ "https://example.com/soup": () => page(stream(LIMIT + 1).body) }))).toBe("too-big");
    const endless = stream(Infinity);
    expect(await read(web({ "https://example.com/soup": () => page(endless.body) }))).toBe("too-big");
    expect(endless.state.cancelled).toBe(true);
    expect(endless.state.sent).toBeLessThanOrEqual(LIMIT + 200_000);
  });

  test.each<[string, Parameters<typeof readLink>[1], Parameters<typeof readLink>[2]]>([
    ["looks up", web({}), () => new Promise(() => {})],
    ["answers", () => new Promise(() => {}), lookup()],
    ["sends the page", async () => page(new ReadableStream({})), lookup()],
  ])("stops after 10 seconds when nothing %s", async (_, get, names) => {
    vi.useFakeTimers();
    let result: unknown;
    void readLink("https://example.com/soup", get, names).then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(9_999);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toBe("slow");
  });
});

describe("the name lookup", () => {
  const dns = (answers: Record<string, object>, status = 200) =>
    vi.fn(async (url: string, _options: RequestInit) => Response.json(answers[new URL(url).searchParams.get("type")!], { status }));
  const look = (get: ReturnType<typeof dns>) => lookupWith(get)("example.com", new AbortController().signal);

  test("asks for both kinds of address and leaves out other records", async () => {
    const get = dns({
      A: { Status: 0, Answer: [{ type: 5, data: "cdn.example.net." }, { type: 1, data: "1.1.1.1" }] },
      AAAA: { Status: 0, Answer: [{ type: 28, data: "::1" }] },
    });
    expect(await look(get)).toEqual(["1.1.1.1", "::1"]);
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      "https://cloudflare-dns.com/dns-query?name=example.com&type=A",
      "https://cloudflare-dns.com/dns-query?name=example.com&type=AAAA",
    ]);
  });

  test("a name that does not exist has no addresses", async () => {
    expect(await look(dns({ A: { Status: 3 }, AAAA: { Status: 3 } }))).toEqual([]);
  });

  test("one failed answer fails it all, because we would not know where we are going", async () => {
    const good = { Status: 0, Answer: [{ type: 1, data: "1.1.1.1" }] };
    await expect(look(dns({ A: good, AAAA: { Status: 2 } }))).rejects.toThrow("failed");
    await expect(look(dns({ A: good, AAAA: good }, 500))).rejects.toThrow("failed");
  });
});

describe("the request", () => {
  const SITE = "https://cook.example";
  const ask = (options: { method?: string; headers?: Record<string, string>; body?: string } = {}) => {
    const { method = "POST", body = '{"url": "https://example.com/soup"}' } = options;
    const headers = { Origin: SITE, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json", ...options.headers };
    const get = web({ "https://example.com/soup": () => page() });
    const request = new Request(`${SITE}/api/read`, { method, headers, body: method === "POST" ? body : undefined });
    return handle(request, get, lookup()).then(async (response) => ({ response, get, status: response.status, body: await response.json() }));
  };

  test("answers with the recipe, never kept in a cache", async () => {
    const { response, body } = await ask();
    expect(body).toEqual({ recipe });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test("answers with the reason when it cannot", async () => {
    const { status, body, response } = await ask({ body: '{"url": "http://127.0.0.1"}' });
    expect([status, body, response.headers.get("Cache-Control")]).toEqual([422, { error: "private" }, "no-store"]);
  });

  test.each<[string, Parameters<typeof ask>[0], number]>([
    ["another method", { method: "GET" }, 405],
    ["another site", { headers: { Origin: "https://evil.example" } }, 403],
    ["no site", { headers: { Origin: "" } }, 403],
    ["a hidden site", { headers: { Origin: "null" } }, 403],
    ["another part of the same site", { headers: { "Sec-Fetch-Site": "same-site" } }, 403],
    ["a form", { headers: { "Content-Type": "text/plain" } }, 415],
    ["text that is not JSON", { body: "{" }, 400],
    ["no link", { body: "null" }, 400],
    ["a link that is not text", { body: '{"url": 7}' }, 400],
    ["more than 4 kB", { body: JSON.stringify({ url: "https://example.com/soup" }).padEnd(4097) }, 413],
  ])("refuses %s", async (_, options, status) => {
    const result = await ask(options);
    expect([result.status, result.get.mock.calls]).toEqual([status, []]);
  });

  test("a request of exactly 4 kB is fine", async () => {
    expect((await ask({ body: JSON.stringify({ url: "https://example.com/soup" }).padEnd(4096) })).status).toBe(200);
  });

  test("a browser that does not send Sec-Fetch-Site is judged by its Origin", async () => {
    const request = new Request(`${SITE}/api/read`, {
      method: "POST",
      headers: { Origin: SITE, "Content-Type": "application/json" },
      body: '{"url": "https://example.com/soup"}',
    });
    expect((await handle(request, web({ "https://example.com/soup": () => page() }), lookup())).status).toBe(200);
  });
});
