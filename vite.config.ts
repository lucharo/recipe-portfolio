import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: { runes: true },
      // Cloudflare Pages serves build/ and shows 404.html for unknown addresses.
      adapter: adapter({ pages: "build", assets: "build", fallback: "404.html" }),
      files: { assets: "public" },
    }),
  ],
  // Tests run Svelte's browser build, so state behaves as it does on the page.
  resolve: process.env.VITEST ? { conditions: ["browser"] } : undefined,
  // Only stops a test that hangs. On a busy computer a good one can take longer than the usual 5 seconds.
  test: { testTimeout: 30_000 },
});
