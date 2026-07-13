import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    environment: "node",
    include: ["test/**/*.test.ts"],
    testTimeout: 15_000,
    hookTimeout: 15_000,
    pool: "forks",
    poolOptions: {
      forks: {
        singleFork: true, // testes de DB precisam ser sequenciais
      },
    },
    setupFiles: ["./test/setup.ts"],
  },
});
