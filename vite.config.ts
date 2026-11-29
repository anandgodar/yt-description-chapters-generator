/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// ── Build-only plugins (R-10, FR-027) ──
const CSP = "default-src 'self'; connect-src 'none'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'";

/** Injects the Content-Security-Policy <meta> into the production index.html (not in dev: HMR needs a socket). */
function cspPlugin(): Plugin {
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

/** Emits sw.js from src/sw/sw.template.js with the list of emitted files. */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = ['./', './index.html', ...Object.keys(bundle).filter((f) => f !== 'sw.js').sort().map((f) => `./${f}`)];
      const unique = [...new Set(files)];
      const version = createHash('sha256').update(unique.join('\n')).digest('hex').slice(0, 12);
      const source = readFileSync('src/sw/sw.template.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(unique));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), cspPlugin(), serviceWorkerPlugin()],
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
