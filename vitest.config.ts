import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // The real-DB integration test reads .env itself; give it room to connect.
    testTimeout: 20_000,
  },
});
