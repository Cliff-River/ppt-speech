import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/.next/**', 'e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',
      include: ['lib/**', 'components/**', 'app/**/_components/**'],
      exclude: [
        '**/node_modules/**',
        '**/.next/**',
        '**/e2e/**',
        '**/*.config.*',
        '**/coverage/**',
        'tests/integration/**',
        '**/*.d.ts',
      ],
      // 分级阈值：不达标即失败（对应 requirements §12.1）
      thresholds: {
        'lib/api/**': { lines: 90, statements: 90, branches: 90, functions: 90 },
        'lib/utils/**': { lines: 90, statements: 90, branches: 90, functions: 90 },
        'lib/types/**': { lines: 90, statements: 90, branches: 90, functions: 90 },
        'lib/hooks/**': { lines: 80, statements: 80, branches: 80, functions: 80 },
        'components/**': { lines: 70, statements: 70, branches: 70, functions: 70 },
        'app/**/_components/**': { lines: 70, statements: 70, branches: 70, functions: 70 },
      },
    },
  },
})
