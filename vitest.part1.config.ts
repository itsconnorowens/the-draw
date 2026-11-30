import { defineConfig } from "vitest/config";

// Part one's tests only, for `npm run mutation:part1` (Stryker won't start while the draw's tests are red).
export default defineConfig({
  test: {
    include: ["src/core/__acceptance__/part1.*.test.ts", "tests/**/*.test.ts"],
    testTimeout: 60_000,
  },
});
