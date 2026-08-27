// service-worker.js

const CACHE_NAME = 'autopartes-pwa-v2.1';

// Pre-cache static assets and the new HTML pages
const STATIC_ASSETS = [
    'assets/images/placeholder-image.svg',
    'camera.html',
    'setup.html',
    'data.html',
    'js/navbar.js',
    'js/uiCommon.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(cacheNames => Promise.all(
                cacheNames
                    .filter(name => name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            ))
            .then(() => self.clients.claim())
    );
});

// Estrategia: Network First, fallback a caché si offline
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    // Peticiones a APIs externas (Google Drive, Photoroom, etc.) siempre a la red
    if (!event.request.url.startsWith(self.location.origin)) return;

    // El proxy hacia la API de myhandy (/api/bg/*) nunca se cachea
    if (new URL(event.request.url).pathname.startsWith('/api/')) return;

    event.respondWith(
        fetch(event.request, { cache: 'no-store' })
            .then(networkResponse => {
                // Si la respuesta es válida, actualizamos la caché
                if (networkResponse && networkResponse.status === 200) {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseToCache));
                }
                return networkResponse;
            })
            .catch(() => {
                // Sin red: servir desde caché
                return caches.match(event.request);
            })
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
