import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['src/**/*.spec.ts'],
    // Nest's testing module is slow to load on a cold start or a busy machine.
    testTimeout: 30_000,
  },
});
