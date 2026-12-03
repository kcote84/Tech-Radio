'use strict';

// Les métadonnées ci-dessous sont générées par npm run release:assets.
const RELEASE = {
  "version": "1.2.1",
  "revision": "9b15470e8a597fdf053ccf44",
  "files": {
    "./index.html": "sha256-hgZTNpwDtYf/Wu0Q6uBt1Zs5QVDg63rneKphF07xmr0=",
    "./styles.css": "sha256-TyJvZUwN/2+WsaNQX0xFbExYE0UcN42lCFKYcTCIGTE=",
    "./install.js": "sha256-V8yk5NXDVB5sSqxQviA7jXSLJh5rmkf6RYdURfVpom8=",
    "./data.js": "sha256-bH8hh3sBipkvd1/stL5oUBvYG2NXNuxlvU1Vi1OJXYs=",
    "./app.js": "sha256-Q5eB89m+j4vcNzVsgwO1OXqDeY3HLj7RGYT6LJbti+w=",
    "./compass.js": "sha256-MtGDFql31ErAeX1uc65pLTCELTDBs2gNZ4z+3xFrZw8=",
    "./manifest.webmanifest": "sha256-AEFuAQV6xuPVQw9L7z17sgJN3d7xI1h5WMa1jCb1h7k=",
    "./icon-192.png": "sha256-7lYCBZy1iqcbYDQaxDkXg+ZABuG43QBGC9HvCClG5Ns=",
    "./icon-512.png": "sha256-8bbB0m768B/E7pDWn6C68QUsQo9qWAH8NoVgjcPn9Sg="
  }
};

const scope = self.registration.scope;
const prefix = 'radio-terrain:' + scope + ':';
const cacheName = prefix + RELEASE.version + ':' + RELEASE.revision;
const shell = new URL('index.html', scope).href;
const integrityByURL = new Map(Object.entries(RELEASE.files).map(([file, integrity]) => {
  const url = new URL(file, scope);
  if (url.href !== shell) url.searchParams.set('v', RELEASE.version);
  return [url.href, integrity];
}));

function requestFor(url) {
  return new Request(url, {cache: 'reload', integrity: integrityByURL.get(url), redirect: 'error'});
}

async function installRelease() {
  const existed = await caches.has(cacheName);
  const cache = await caches.open(cacheName);
  try {
    // addAll valide toute la transaction avant de rendre les entrées disponibles.
    await cache.addAll(Array.from(integrityByURL.keys(), requestFor));
  } catch (error) {
    if (!existed) await caches.delete(cacheName);
    throw error;
  }
}

self.addEventListener('install', event => event.waitUntil(installRelease()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
    .map(name => caches.delete(name)));
  await self.clients.claim();
})()));

async function fromRelease(url) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(url);
  if (cached) return cached;
  // Si le stockage a été évincé, la réponse réseau doit passer la même vérification.
  const response = await fetch(requestFor(url));
  if (!response.ok) return Response.error();
  await cache.put(url, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (event.request.mode === 'navigate') {
    url.search = '';
    url.hash = '';
    if (url.href === scope || url.href === shell) event.respondWith(fromRelease(shell));
  } else if (integrityByURL.has(url.href)) {
    event.respondWith(fromRelease(url.href));
  }
});
