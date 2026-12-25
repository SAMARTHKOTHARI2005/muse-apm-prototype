import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { testTimeout: 20_000 }, // Studio works out six months of history on first use
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
});
