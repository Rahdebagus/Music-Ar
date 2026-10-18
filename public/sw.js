/* Minimal service worker for app-shell installability + light offline.
 * - Only touches same-origin GET requests.
 * - Never intercepts the camera, CDN (A-Frame/MindAR), range/media requests,
 *   or explicit no-store fetches (e.g. the targets.mind freshness check).
 *
 * Cache-first is ONLY used for Vite's fingerprinted build files, whose name
 * changes whenever their content does. Everything else under /assets/ is
 * hand-placed (targets.mind, marker images, the GLB, audio/video): those keep
 * the same filename when they are replaced, so cache-first would pin a phone
 * to the old file forever — which is exactly how a stale 1-target
 * targets.mind survived a redeploy and made every marker scan come up empty.
 * They are network-first instead, falling back to the cache when offline.
 */
const CACHE = 'ar-musik-v2';

/** e.g. /assets/index-Bs0q4AmT.js — content-hashed by Vite. */
const FINGERPRINTED = /-[A-Za-z0-9_-]{8,}\.(js|css)$/;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // leave CDN alone
  if (request.headers.has('range')) return; // media seeking
  if (request.cache === 'no-store' || request.cache === 'reload') return;

  // App navigations: network-first with cached shell fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const net = await fetch(request);
          const cache = await caches.open(CACHE);
          cache.put('/', net.clone());
          return net;
        } catch {
          const cache = await caches.open(CACHE);
          return (await cache.match('/')) || Response.error();
        }
      })()
    );
    return;
  }

  // Fingerprinted build files: cache-first (a new build = a new filename).
  if (FINGERPRINTED.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        const net = await fetch(request);
        if (net.ok && net.type === 'basic') cache.put(request, net.clone());
        return net;
      })()
    );
    return;
  }

  // Everything else (targets.mind, markers, model, media, icons):
  // network-first so a redeployed file always wins; cache is the offline net.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const net = await fetch(request);
        if (net.ok && net.type === 'basic') cache.put(request, net.clone());
        return net;
      } catch {
        const hit = await cache.match(request);
        return hit || Response.error();
      }
    })()
  );
});
