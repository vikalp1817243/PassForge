/* ═══════════════════════════════════════════
   sw.js — Service Worker (cache-first)
   ═══════════════════════════════════════════ */

const CACHE_NAME = 'sentinelstring-v3';
const ASSETS = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/crypto-utils.js',
  '/js/generator.js',
  '/js/checker.js',
  '/js/worker.js',
  '/js/app.js',
  '/lib/zxcvbn.js',
  '/lib/qrcode.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/fonts/Inter-Regular.ttf',
  '/fonts/Inter-Medium.ttf',
  '/fonts/Inter-SemiBold.ttf',
  '/fonts/Inter-Bold.ttf',
  '/fonts/Inter-ExtraBold.ttf',
  '/fonts/JetBrainsMono-Regular.ttf',
  '/fonts/JetBrainsMono-SemiBold.ttf',
];

// ── Install: cache all assets ──
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// ── Activate: clean old caches ──
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: cache-first, network fallback ──
self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((cached) => {
      return cached || fetch(e.request).then((response) => {
        // Cache new successful responses for offline use
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return response;
      });
    }).catch(() => {
      // Offline and not cached
      if (e.request.destination === 'document') {
        return caches.match('/index.html');
      }
    })
  );
});
