/**
 * Vitest Configuration
 *
 * Testing infrastructure setup to address the critical gap of zero test coverage
 * identified in the architecture review.
 *
 * Requirements from CLAUDE.md:
 * - Gate 2: Testing - All tests pass, >80% coverage, critical paths tested
 *
 * This configuration enables:
 * - Unit testing with Vitest
 * - Code coverage reporting
 * - TypeScript support
 * - React component testing (with @testing-library/react)
 * - Mock support
 */

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],

  test: {
    // Test environment
    environment: 'jsdom', // For React component testing

    // Global setup
    globals: true,
    setupFiles: ['./src/__tests__/setup.ts'],

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',

      // Coverage thresholds (CLAUDE.md requirement: >80%)
      lines: 80,
      functions: 80,
      branches: 80,
      statements: 80,

      // Include patterns
      include: [
        'src/**/*.{js,jsx,ts,tsx}',
        'backend/**/*.{js,ts}'
      ],

      // Exclude patterns
      exclude: [
        'node_modules/',
        'src/__tests__/',
        'backend/__tests__/',
        '**/*.test.{js,jsx,ts,tsx}',
        '**/*.spec.{js,jsx,ts,tsx}',
        '**/types.ts',
        '**/*.d.ts',
        '**/index.ts',
        'src/main.tsx',
        'vite.config.ts',
        'vitest.config.ts'
      ]
    },

    // Test matching patterns
    include: [
      'src/**/*.{test,spec}.{js,jsx,ts,tsx}',
      'backend/**/*.{test,spec}.{js,ts}'
    ],

    // Test timeout
    testTimeout: 10000,
    hookTimeout: 10000,

    // Mock configuration
    mockReset: true,
    restoreMocks: true,
    clearMocks: true,

    // Parallel execution
    threads: true,
    maxThreads: 4,
    minThreads: 1,

    // Reporter
    reporter: ['verbose', 'html'],
    outputFile: {
      html: './test-results/index.html'
    },

    // Watch mode
    watch: false,

    // Fail fast option
    bail: 1 // Stop after first test failure (useful for CI)
  },

  // Path resolution
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@backend': path.resolve(__dirname, './backend'),
      '@tests': path.resolve(__dirname, './src/__tests__')
    }
  }
});
