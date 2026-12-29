import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const logic = { statements: 70, branches: 70, functions: 70, lines: 70 };

/** Igual que Next.js: un SVG importado es un objeto con sus dimensiones. */
const nextImages: Plugin = {
  name: "next-images",
  enforce: "pre",
  load: (id) => id.endsWith(".svg")
    ? `export default ${JSON.stringify({ src: "/image.svg", width: 24, height: 24 })}`
    : null,
};

export default defineConfig({
  plugins: [react(), nextImages],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  css: { postcss: { plugins: [] } },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx,mjs}"],
    setupFiles: ["src/test/setup.ts"],
    env: { NEXT_PUBLIC_API_URL: "http://api.test/api/v1" },
    server: { deps: { inline: ["react-loader-spinner"] } },
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      include: ["src/**/*.{ts,tsx,mjs}"],
      exclude: ["src/**/*.test.*", "src/**/*.d.mts", "src/test/**", "src/lib/dto/**"],
      reporter: ["text-summary", "text", "cobertura"],
      thresholds: {
        statements: 78.4,
        lines: 78.4,
        "src/lib/validators/**": { statements: 85, branches: 85, functions: 85, lines: 85 },
        "src/lib/api/**": logic,
        "src/hooks/**": logic,
        "src/lib/editor/**": logic,
        "src/lib/session/**": logic,
        "src/context/**": logic,
        "src/components/apps/scenarios/**": logic,
        "src/lib/sseClient.mjs": logic,
      },
    },
  },
});
