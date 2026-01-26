import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "web/**/*.test.ts", "web/**/*.test.tsx"]
  },
  resolve: {
    alias: {
      "@src": "/home/yuiseki/src/github.com/yuiseki/car-driving-cli/src"
    }
  }
});
