// service-worker.js

const CACHE_NAME = 'autopartes-pwa-v1'; // Actualiza este nombre si cambias los assets
const OFFLINE_URL = 'offline.html'; // Opcional: una página para mostrar si falla el fetch y no hay caché

// Lista de recursos del "App Shell" a cachear en la instalación.
const ASSETS_TO_CACHE = [
    '/', // Cachear la raíz, usualmente sirve index.html
    'index.html',
    'manifest.json',

    // CSS
    'css/main.css',

    // JavaScript - Módulos principales
    'js/app.js',
    'js/cameraHandler.js',
    'js/storageHandler.js',
    'js/syncHandler.js',
    'js/configManager.js',
    'js/csvParser.js',
    'js/photoEditor.js',
    'js/barcodeScannerHandler.js', // Añadido este
    'js/uiHandler.js',            // Añadido este
    'js/utils.js',                // Añadido este

    // Assets - Íconos principales del manifest (puedes añadir más si es necesario)
    'assets/icons/icon-72x72.png',
    'assets/icons/icon-96x96.png',
    'assets/icons/icon-128x128.png',
    'assets/icons/icon-144x144.png',
    'assets/icons/icon-152x152.png',
    'assets/icons/icon-192x192.png',
    'assets/icons/icon-384x384.png',
    'assets/icons/icon-512x512.png',
    'assets/icons/maskable_icon.png',

    // Assets - Imágenes placeholder u otras importantes
    'assets/images/placeholder-image.png',
    'assets/images/watermark-default.png', // Si tienes uno por defecto

    // Opcional: Bibliotecas de terceros si no usas CDN y están locales
    // 'libs/papaparse.min.js',

    // Opcional: Bootstrap CSS y JS si los bajas localmente en lugar de usar CDN
    // 'libs/bootstrap/bootstrap.min.css',
    // 'libs/bootstrap/bootstrap.bundle.min.js',

    // Opcional: Una página offline.html
    // OFFLINE_URL
];

// 1. Instalación del Service Worker: Cachear los assets principales.
self.addEventListener('install', (event) => {
    console.log('[Service Worker] Instalando...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[Service Worker] Cacheando App Shell y assets principales:', ASSETS_TO_CACHE);
                return cache.addAll(ASSETS_TO_CACHE);
            })
            .then(() => {
                console.log('[Service Worker] Instalación completa. Todos los assets cacheados.');
                // Forzar al SW en espera a convertirse en el activo.
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('[Service Worker] Fallo al cachear durante la instalación:', error);
            })
    );
});

// 2. Activación del Service Worker: Limpiar cachés antiguos.
self.addEventListener('activate', (event) => {
    console.log('[Service Worker] Activando...');
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== CACHE_NAME) {
                            console.log('[Service Worker] Borrando caché antigua:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('[Service Worker] Activación completa. Cachés antiguas limpiadas.');
                // Tomar control de los clientes (páginas abiertas) inmediatamente.
                return self.clients.claim();
            })
    );
});

// 3. Interceptar peticiones (Fetch): Servir desde caché o red.
self.addEventListener('fetch', (event) => {
    // Solo manejar peticiones GET. Otras (POST, PUT, etc.) deben ir a la red.
    if (event.request.method !== 'GET') {
        // console.log('[Service Worker] Fetch (no GET), dejando pasar a la red:', event.request.url);
        return; // Dejar que el navegador maneje peticiones no-GET por defecto.
    }

    // Estrategia: Cache First, falling back to Network
    event.respondWith(
        caches.match(event.request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    // console.log('[Service Worker] Sirviendo desde caché:', event.request.url);
                    return cachedResponse;
                }

                // console.log('[Service Worker] No en caché, buscando en red:', event.request.url);
                return fetch(event.request)
                    .then((networkResponse) => {
                        // Opcional: Cachear la respuesta de la red si no estaba en el App Shell
                        // Esto es útil para recursos cargados dinámicamente que quieres offline
                        // Pero cuidado con cachear TODO, especialmente APIs de terceros o Blobs grandes.
                        // if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                        //     const responseToCache = networkResponse.clone();
                        //     caches.open(CACHE_NAME_DINAMICO) // Podrías tener otro cache para assets dinámicos
                        //         .then(cache => {
                        //             cache.put(event.request, responseToCache);
                        //         });
                        // }
                        return networkResponse;
                    })
                    .catch((error) => {
                        console.error('[Service Worker] Error de Fetch (red y caché fallaron):', event.request.url, error);
                        // Opcional: Servir una página offline.html si existe y la petición es de navegación
                        // if (event.request.mode === 'navigate' && OFFLINE_URL) {
                        //     return caches.match(OFFLINE_URL);
                        // }
                        // Devolver el error para que la aplicación pueda manejarlo si es necesario.
                        // O simplemente dejar que la promesa se rechace.
                        // No es necesario un throw aquí, la promesa ya está rechazada por fetch().
                    });
            })
    );
});

// Opcional: Escuchar mensajes desde la aplicación cliente (ej. para forzar actualización del SW)
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        console.log('[Service Worker] Mensaje recibido: SKIP_WAITING. Activando nuevo SW.');
        self.skipWaiting();
    }
});