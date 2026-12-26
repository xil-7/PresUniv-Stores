/*
 * PresUniv Store Service Worker
 * Safely caches static public assets and provides an offline fallback.
 * NEVER caches Supabase API calls, authentication, private account data,
 * orders, payment proofs, or checkout responses.
 */

const CACHE_NAME = 'presuniv-store-static-v2'
const OFFLINE_URL = '/offline.html'

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/favicon.png',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/assets/presuniv-hero.png',
  '/assets/presuniv-products.png',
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
  // Never cache cross-origin API calls (e.g. Supabase)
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

  // Always bypass cache for auth, Supabase, private pages, and API calls
  if (request.headers.get('authorization') || url.searchParams.has('token')) return

  // Navigation requests: network-first, fallback to offline page if unreachable
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME)
        return (await cache.match(OFFLINE_URL)) || Response.error()
      }),
    )
    return
  }

  // Never cache private or cross-origin requests
  if (isPrivateOrDynamicRequest(url)) return

  // Static same-origin assets (JS, CSS, images, icons, fonts): cache-first with network fallback
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest)$/i.test(url.pathname)

  if (!isStaticAsset) return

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
