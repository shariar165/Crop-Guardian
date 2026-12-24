// Offline support for the leaf diagnosis. Registered in production only (src/components/ServiceWorker.tsx).
// The model, its config and the wasm runtime are cached by the model worker itself (Cache API
// 'crop-guardian-model'), so this worker leaves /model/ and /ort/ alone.

const SHELL = 'crop-guardian-shell-v11'
// Hashed build files never change, so they are kept across versions.
const STATIC = 'crop-guardian-static'
// Recordings of the app's voice. src/lib/voice/offline.ts adds a crop's, and drops the ones no longer used.
const VOICE = 'crop-guardian-voice'
const KEEP = [SHELL, STATIC, VOICE, 'crop-guardian-model']

// The screens of the diagnosis flow, the guide, the crop guides (/potato, /brinjal, /maize, /mango) and settings,
// which must open with no internet. Home is not here: its weather risk would be stale, so offline it
// shows /offline instead.
const PAGES = ['/camera', '/result', '/result/uncertain', '/questions', '/unknown', '/offline', '/guide', '/potato', '/brinjal', '/maize', '/mango', '/settings']

const ASSET = /\/_next\/static\/[^"'\s\\)]+/g

// How long a weak signal may keep the farmer waiting for a page that is already on the phone.
const PATIENCE_MS = 3000

async function precache() {
  const shell = await caches.open(SHELL)
  const assets = new Set()
  for (const page of PAGES) {
    const res = await fetch(page, { cache: 'reload' })
    if (!res.ok) throw new Error(`${page}: HTTP ${res.status}`)
    const html = await res.clone().text()
    for (const url of html.match(ASSET) ?? []) assets.add(url)
    await shell.put(page, res)
  }
  const statics = await caches.open(STATIC)
  await Promise.all(
    [...assets].map(async (url) => {
      if (await statics.match(url)) return
      const res = await fetch(url)
      if (res.ok) await statics.put(url, res)
    }),
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => !KEEP.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

// Saving is a bonus: on a full phone it fails, and that mustn't take the page down with it.
const save = (cache, key, res) => cache.put(key, res).catch((err) => console.warn('Could not save for offline use:', err))

// For files whose name changes with what is in them.
async function keptFirst(name, request) {
  const cache = await caches.open(name)
  const hit = await cache.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok) await save(cache, request, res.clone())
  return res
}

// Online: the fresh page (and a fresh copy for later). Offline: the saved page, or /offline. A saved
// page also opens when the network is too slow to answer, or the server answers with an error.
async function page(event) {
  const { request } = event
  const path = new URL(request.url).pathname
  const shell = await caches.open(SHELL)
  const saved = PAGES.includes(path) ? await shell.match(path) : undefined
  const fresh = fetch(request).then(async (res) => {
    if (res.ok && PAGES.includes(path)) await save(shell, path, res.clone())
    return res
  })
  if (!saved) return fresh.catch(async (err) => (await shell.match('/offline')) ?? Promise.reject(err))
  // Keeps this worker running until a slow answer is saved for next time.
  event.waitUntil(fresh.catch(() => {}))
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))
  const res = await Promise.race([fresh, late]).catch(() => undefined)
  return res?.ok ? res : saved
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/_next/static/')) return event.respondWith(keptFirst(STATIC, request))
  if (url.pathname.startsWith('/audio/')) return event.respondWith(keptFirst(VOICE, request))
  if (request.mode === 'navigate') return event.respondWith(page(event))
  // Everything else (the risk API, the model, client-side navigation data) goes to the network as usual.
})
