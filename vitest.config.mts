import { defineConfig } from 'vitest/config';

// Used by `ng test`.
export default defineConfig({
  test: {
    // Angular shares modules between spec files by default, so whether vi.mock works
    // depends on which files ran earlier in the same worker.
    isolate: true,
  },
});
