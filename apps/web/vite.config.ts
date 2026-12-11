import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { checkModel } from './build/modelCheck';
import { MODEL_FILE, MODEL_SHA256 } from './src/generated/model-hash';

const here = dirname(fileURLToPath(import.meta.url));

/** Self-host MediaPipe's WASM under /models/wasm (no third-party runtime fetch). */
function mediapipeWasm(): Plugin {
  return {
    name: 'posely-mediapipe-wasm',
    buildStart() {
      const require = createRequire(import.meta.url);
      const pkgDir = dirname(require.resolve('@mediapipe/tasks-vision'));
      const src = resolve(pkgDir, 'wasm');
      const dest = resolve(here, 'public/models/wasm');
      if (!existsSync(src)) throw new Error(`MediaPipe wasm folder not found at ${src}`);
      mkdirSync(dest, { recursive: true });
      cpSync(src, dest, { recursive: true });
    },
  };
}

/**
 * Production builds stop unless the pose model is present and matches its
 * pinned SHA-256 (run scripts/fetch-model.sh). POSELY_ALLOW_MISSING_MODEL=1
 * downgrades this to a warning for UI-only builds such as screenshots.
 */
function requireModel(): Plugin {
  return {
    name: 'posely-require-model',
    apply: 'build',
    buildStart() {
      const { ok, problems } = checkModel(resolve(here, 'public/models', MODEL_FILE), MODEL_SHA256);
      if (ok) return;
      const msg = `${problems.join('; ')}. Run scripts/fetch-model.sh before building.`;
      if (process.env.POSELY_ALLOW_MISSING_MODEL === '1') this.warn(`${msg} (allowed by POSELY_ALLOW_MISSING_MODEL=1: the coach will not work)`);
      else this.error(msg);
    },
  };
}

/**
 * Production CSP as a <meta> tag so it works on any static host (GitHub
 * Pages, Eskiz). frame-ancestors and the other headers need real HTTP
 * headers: see deploy/headers.md. Dev is excluded because Vite's dev server
 * injects inline scripts.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self' https://api.web3forms.com",
  "img-src 'self' blob: data:",
  "media-src 'self' blob: mediastream:",
  "style-src 'self'",
  "font-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

function cspMeta(): Plugin {
  return {
    name: 'posely-csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
        ),
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), requireModel(), mediapipeWasm(), cspMeta()],
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
  },
  server: { port: 5173 },
});
