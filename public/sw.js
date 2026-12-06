/* WALLPLAY service worker — offline-first, same-origin only. */
importScripts('/precache-manifest.js');
const VERSION = 'wallplay-__BUILD_ID__';
const BUILD_ASSETS = (self.__WALLPLAY_PRECACHE || []);

const CORE = [
  '/',
  '/manifest.webmanifest',
  '/fonts/baloo2-latin.woff2',
  '/fonts/nunito-latin.woff2',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/licenses',
  '/licenses.html',
  '/docs',
  '/docs.html',
  '/models/pose_landmarker_lite.task',
  '/models/hand_landmarker.task',
  '/wasm/vision_wasm_internal.js',
  '/wasm/vision_wasm_internal.wasm',
  ...BUILD_ASSETS,
];

async function matchCached(request) {
  const direct = await caches.match(request, { ignoreVary: true, ignoreSearch: true });
  if (direct) return direct;
  try {
    const path = new URL(request.url).pathname;
    const directPath = await caches.match(path, { ignoreVary: true, ignoreSearch: true });
    if (directPath) return directPath;
    if (!path.endsWith('/') && !path.includes('.')) {
      const html = await caches.match(`${path}.html`, { ignoreVary: true, ignoreSearch: true });
      if (html) return html;
    }
    return null;
  } catch {
    return null;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then(async (cache) => {
      // Cache each resource independently so an optional page can never block
      // the whole offline install.
      await Promise.all(
        CORE.map(async (url) => {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) await cache.put(url, res);
          } catch (err) {
            console.warn('WALLPLAY cache skip:', url, err);
          }
        }),
      );
      await self.skipWaiting();
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            const indexCopy = res.clone();
            caches.open(VERSION).then((cache) => {
              cache.put(request, copy);
              if (new URL(request.url).pathname === '/') cache.put('/', indexCopy);
            });
          }
          return res;
        })
        .catch(async () => (await matchCached(request)) || (await caches.match('/')) || Response.error()),
    );
    return;
  }

  event.respondWith(
    matchCached(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((res) => {
          if (res.ok && (res.type === 'basic' || res.type === 'default' || res.type === 'cors')) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(async () => (await matchCached(request)) || Response.error());
    }),
  );
});
