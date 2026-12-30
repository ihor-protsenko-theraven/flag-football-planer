import { defineConfig } from 'vitest/config';

// Runs inside the Firestore emulator: npm run test:rules
export default defineConfig({
  test: {
    include: ['firestore-tests/**/*.spec.ts'],
    environment: 'node',
    fileParallelism: false,
  },
});
