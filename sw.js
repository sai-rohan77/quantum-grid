/* ══════════════════════════════════════════════
   SERVICE WORKER — Quantum Grid PWA
   Cache-first strategy for offline support
══════════════════════════════════════════════ */

const CACHE_NAME = 'quantum-grid-v3';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './game.js',
  './ai.js',
  './multiplayer.js',
  './leaderboard.js',
  './timer.js',
  './audio.js',
  './progression.js',
  './manifest.json',
];

// Install: cache all assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: cache-first, network fallback
self.addEventListener('fetch', event => {
  // Skip Firebase and Google Fonts API calls
  if (event.request.url.includes('firebase') ||
      event.request.url.includes('googleapis') ||
      event.request.url.includes('gstatic')) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        return response;
      }).catch(() => {
        // Offline fallback
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
