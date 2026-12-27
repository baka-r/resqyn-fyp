import { defineConfig } from 'vitest/config';

/** Tests against a real PostgreSQL and Redis; run them with `pnpm test:integration`. */
export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.int.spec.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
