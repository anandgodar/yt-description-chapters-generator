/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// ── Build-only plugins (CSP meta + service worker) are added here in T111 ──
// CSP_AND_SW_PLUGINS_PLACEHOLDER

export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022' },
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node', exclude: ['**/node_modules/**', '**/._*'] } },
      { test: { name: 'fixtures', include: ['tests/fixtures-suite/**/*.test.ts'], environment: 'node', exclude: ['**/node_modules/**', '**/._*'] } },
      { test: { name: 'bench', include: ['tests/bench/**/*.bench.ts'], environment: 'node', exclude: ['**/node_modules/**', '**/._*'] } },
    ],
    passWithNoTests: true,
  },
});
