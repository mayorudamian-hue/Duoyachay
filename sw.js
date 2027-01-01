/* sw.js */
const CACHE_VERSION = 'yachakuna-v3';
const RUNTIME_CACHE = 'yachakuna-runtime-v3';
const FONTS_CACHE   = 'yachakuna-fonts-v3';

// Precaché: solo archivos que existen y se usan en index.html
const PRECACHE_URLS = [
    './',
    './index.html',
    './manifest.json',
    './css/variables.css',
    './css/base.css',
    './css/layout.css',
    './css/components.css',
    './css/path.css',
    './css/dictionary.css',
    './css/stories.css',
    './css/ruway.css',
    './js/state.js',
    './js/audio.js',
    './js/app.js',
    './js/ruway.js',
    './js/dictionary.js',
    './js/path.js',
    './js/stories.js',
    './js/achievements.js',
    './js/guide.js',
    './data/unidades.js',
    './data/historias.js',
    './data/grammar_data.js'
];

// Instalación: precachear (tolerante a fallos individuales)
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_VERSION)
            .then((cache) => Promise.all(
                PRECACHE_URLS.map(url =>
                    cache.add(url).catch(err => {
                        console.warn('[SW] No se pudo precachear:', url, err);
                    })
                )
            ))
            .then(() => self.skipWaiting())
    );
});

// Activación: limpiar caches viejos + reclamar clientes
self.addEventListener('activate', (event) => {
    const current = [CACHE_VERSION, RUNTIME_CACHE, FONTS_CACHE];
    event.waitUntil(
        caches.keys()
            .then(names => Promise.all(
                names
                    .filter(n => !current.includes(n))
                    .map(n => caches.delete(n))
            ))
            .then(() => self.clients.claim())
    );
});

// Fetch: estrategia mixta
self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Solo GET (POST/PUT/etc → red directa)
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    // Solo http(s) — ignora chrome-extension://, etc.
    if (!url.protocol.startsWith('http')) return;

    // ── 1) Navegación (HTML): network-first con fallback a cache ──
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(response => {
                    if (response && response.status === 200) {
                        const copy = response.clone();
                        caches.open(CACHE_VERSION).then(c => c.put(request, copy));
                    }
                    return response;
                })
                .catch(() =>
                    caches.match('./index.html').then(cached =>
                        cached || new Response(
                            `<!doctype html><html lang="es"><head><meta charset="utf-8">
                            <meta name="viewport" content="width=device-width,initial-scale=1">
                            <title>Sin conexión</title>
                            <style>body{font-family:system-ui,sans-serif;padding:24px;text-align:center;
                            background:#fdf6e8;color:#3c3c3c}h1{font-size:22px}p{opacity:.7;line-height:1.5}</style>
                            </head><body>
                            <h1>📴 Sin conexión</h1>
                            <p>Abrí la app una vez con conexión<br>para que quede disponible offline.</p>
                            </body></html>`,
                            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                        )
                    )
                )
        );
        return;
    }

    // ── 2) Google Fonts: cache-first (inmutables) ──
    if (url.hostname.includes('fonts.googleapis.com') ||
        url.hostname.includes('fonts.gstatic.com')) {
        event.respondWith(
            caches.open(FONTS_CACHE).then(cache =>
                cache.match(request).then(cached => {
                    if (cached) return cached;
                    return fetch(request).then(response => {
                        // Cachear respuestas exitosas u opacas
                        if (response.status === 200 || response.type === 'opaque') {
                            cache.put(request, response.clone());
                        }
                        return response;
                    }).catch(() => cached);
                })
            )
        );
        return;
    }

    // ── 3) Same-origin (JS, CSS, data, imágenes): stale-while-revalidate ──
    event.respondWith(
        caches.open(CACHE_VERSION).then(cache =>
            cache.match(request).then(cached => {
                const networkFetch = fetch(request)
                    .then(response => {
                        if (response && response.status === 200) {
                            cache.put(request, response.clone());
                        }
                        return response;
                    })
                    .catch(() => cached);
                // Devuelve cache si existe (rápido), actualiza en background
                return cached || networkFetch;
            })
        )
    );
});