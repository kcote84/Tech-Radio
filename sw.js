'use strict';

// Les métadonnées ci-dessous sont générées par npm run release:assets.
const RELEASE = {
  "version": "1.2.2",
  "revision": "9502d5017b04edf92b67aa01",
  "files": {
    "./index.html": "sha256-eLtosky/zp4bf16oQgWZwMutQZsg839NCoyifmQedik=",
    "./styles.css": "sha256-7pgFV3BShlPYevplL9yzmnochoG8dohNhJpDSEva0RA=",
    "./install.js": "sha256-+7TDyFVnrCBPq+u77di2jc8LtXq0PcCCN1je/CVS+JQ=",
    "./data.js": "sha256-Ogr6WvgWRdlaVceMmwnqM0j/U9BIZlqTcQpfiwy8c0k=",
    "./app.js": "sha256-kl2XA8QIFaWhnGdtbvgGYJTq5DPUhUx5baveYv9oJyo=",
    "./compass.js": "sha256-MtGDFql31ErAeX1uc65pLTCELTDBs2gNZ4z+3xFrZw8=",
    "./manifest.webmanifest": "sha256-hCN5x86GofgyLe3vU0QN8YH5nBC5rHITt4G2wvU5QZM=",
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
