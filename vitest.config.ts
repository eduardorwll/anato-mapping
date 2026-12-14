import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    testTimeout: 15_000,
    setupFiles: ["./src/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test-setup.ts",
        "src/main.tsx",
        "src/vite-env.d.ts",
        "src/packages/*/index.ts",
        "src/packages/**/types.ts",
        "src/packages/annotation-schema/formats.ts",
        "src/packages/workspace-gateway/browser.ts",
        "src/packages/workspace-gateway/tauri.ts",
        "src/packages/workspace-gateway/lib/tauri-adapter.ts",
        "src/packages/workspace-gateway/lib/browser-dom-io.ts",
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 65,
        statements: 70,
      },
    },
  },
});
