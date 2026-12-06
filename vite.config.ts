import { defineConfig, type Plugin } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * After the bundle is written, give the service worker the exact hashed
 * asset names so a single successful online visit is enough for offline play.
 */
function wallplayServiceWorker(): Plugin {
  return {
    name: 'wallplay-service-worker',
    closeBundle() {
      const dist = join(process.cwd(), 'dist');
      let assets: string[] = [];
      try {
        assets = readdirSync(join(dist, 'assets'))
          .filter((f) => /\.(js|css|woff2|png|svg)$/.test(f))
          .map((f) => `/assets/${f}`);
      } catch {
        return;
      }
      const buildId = Date.now().toString(36);
      writeFileSync(
        join(dist, 'precache-manifest.js'),
        `self.__WALLPLAY_PRECACHE = ${JSON.stringify(assets)};\n`,
        'utf8',
      );
      try {
        const swPath = join(dist, 'sw.js');
        const sw = readFileSync(swPath, 'utf8').replace('__BUILD_ID__', buildId);
        writeFileSync(swPath, sw, 'utf8');
      } catch {
        /* sw missing: leave build alone */
      }
      writeFileSync(join(dist, 'build-id.txt'), buildId, 'utf8');
    },
  };
}

export default defineConfig({
  base: '/',
  build: {
    target: 'es2022',
    sourcemap: true,
    assetsInlineLimit: 8192,
  },
  server: {
    port: 5199,
    strictPort: true,
  },
  preview: {
    port: 5200,
    strictPort: true,
  },
  plugins: [wallplayServiceWorker()],
});
