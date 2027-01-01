import type { AiEnv } from "../../src/lib/server/ask-ai.ts";
import { handle } from "../../src/lib/server/read-link.ts";

/** The one part of the site that runs on a server: Cloudflare Pages calls this for /api/read. */
export const onRequest = ({ request, env }: { request: Request; env: AiEnv }): Promise<Response> => {
  // Cloudflare limits calls per visitor before they get here: see CONTRIBUTING.md.
  return handle(request, (url, options) => fetch(url, options), undefined, env);
};
