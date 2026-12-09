import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative asset paths so the same build works under Tauri's custom protocol
  // and when opened directly in a browser.
  base: "./",
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    globals: true,
    environment: "jsdom",
  },
});
