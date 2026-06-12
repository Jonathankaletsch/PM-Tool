import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./test/globalSetup.ts"],
    setupFiles: ["./test/setup.ts"],
    pool: "forks",
    fileParallelism: false,
    hookTimeout: 120000,
    testTimeout: 30000,
    include: ["test/**/*.test.ts"],
  },
});
