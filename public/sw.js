/*
 * PresUniv Store Service Worker
 * Safely caches static public assets and provides an offline fallback.
 * NEVER caches Supabase API calls, authentication, private account data,
 * orders, payment proofs, or checkout responses.
 */

const CACHE_NAME = 'presuniv-store-static-v3'
const OFFLINE_URL = '/offline.html'

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/favicon.png',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
]

const PRIVATE_ROUTE_PREFIXES = [
  '/auth',
  '/rest',
  '/storage',
  '/functions',
  '/realtime',
  '/checkout',
  '/orders',
  '/order-confirmation',
  '/profile',
  '/admin',
  '/notifications',
  '/wishlist',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
]

function isPrivateOrDynamicRequest(url) {
  if (url.origin !== self.location.origin) return true
  if (url.hostname.includes('supabase.co')) return true
  if (PRIVATE_ROUTE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return true
  return false
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Ignore cross-origin and authenticated requests (e.g. Supabase)
  if (url.origin !== self.location.origin) return
  if (request.headers.get('authorization') || url.searchParams.has('token')) return

  // Ignore Chrome's only-if-cached requests during dev/reload edge cases
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return

  // Navigation requests: network-first with safe URL fetch, fallback to offline page only when unreachable
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request.url, { credentials: 'same-origin', cache: 'no-cache' })
        .catch(() => fetch(request))
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME)
          return (await cache.match(OFFLINE_URL)) || Response.error()
        }),
    )
    return
  }

  // Never cache private routes
  if (isPrivateOrDynamicRequest(url)) return

  // JS/CSS/manifest: network-first so new Vercel deploys show up immediately
  if (/\.(?:js|css|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => caches.match(request)),
    )
    return
  }

  // Images, icons, fonts: cache-first with background refresh
  const isMediaAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)

  if (!isMediaAsset) return

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached)

      return cached || fetchPromise
    }),
  )
})
