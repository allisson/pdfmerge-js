import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

// `vite preview` serves the same headers Cloudflare Pages reads from
// public/_headers (only the catch-all "/*" block), so e2e runs under the real CSP.
function pagesHeaders(): Record<string, string> {
  const text = readFileSync(new URL("./public/_headers", import.meta.url), "utf8");
  const block = text.split(/\n(?=\S)/).find((b) => b.startsWith("/*")) ?? "";
  return Object.fromEntries(
    block
      .split("\n")
      .slice(1)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]),
  );
}

export default defineConfig({
  plugins: [tailwindcss()],
  resolve: {
    alias: {
      // The package only exports its loader, which fetches gs.js from a URL at
      // runtime; importing the assets directly lets Vite hash and serve them.
      "@gs-wasm": fileURLToPath(new URL("./node_modules/@bentopdf/gs-wasm/assets", import.meta.url)),
    },
  },
  worker: { format: "es" },
  preview: { headers: pagesHeaders() },
  build: { target: "es2022" },
  test: { include: ["src/**/*.test.ts"] },
});
