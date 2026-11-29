import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    globalSetup: ['./tests/global-setup.ts'],
    include: ['tests/int/**/*.int.spec.{ts,tsx}'],
    // Tests teilen sich eine Test-Datenbank, deshalb nacheinander.
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 120000,
  },
})
