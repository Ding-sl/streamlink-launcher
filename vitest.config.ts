import { defineConfig } from 'vitest/config'

// Kept apart from vite.config.ts so the tests run without the CRXJS plugin.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    testTimeout: 30_000,
  },
})
