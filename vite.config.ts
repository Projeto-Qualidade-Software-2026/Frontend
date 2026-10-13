import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    // Os testes falam com uma API falsa (fetch simulado); a URL só precisa existir.
    env: { VITE_API_URL: 'http://api.tpost.test' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx'],
      reporter: ['text-summary', 'lcov'],
      // Reprova a pipeline se a cobertura cair abaixo disto.
      thresholds: { statements: 90, branches: 78, functions: 85, lines: 92 },
    },
  },
})
