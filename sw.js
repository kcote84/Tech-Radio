'use strict';

// Les métadonnées ci-dessous sont générées par npm run release:assets.
const RELEASE = {
  "version": "1.2.8",
  "revision": "499fcf731ce74a6fd613423f",
  "files": {
    "./index.html": "sha256-K0hOClKlugie8IqgDzD0+ZPsfNH+1hjym2p4HUaoJLg=",
    "./styles.css": "sha256-hrgDoJOmYdo3lQOYxEIdwn4TwZSfTKqq5egANkguJFY=",
    "./install.js": "sha256-+7TDyFVnrCBPq+u77di2jc8LtXq0PcCCN1je/CVS+JQ=",
    "./data.js": "sha256-DiNOTDCnVe8FzCm3ZKnuZrzdnlzGNU9msIuwocMmAxY=",
    "./app.js": "sha256-MD8va1+pQIFC2qR+W05MPbBqJ2tif9/5WvK1PN3xTZQ=",
    "./compass.js": "sha256-MtGDFql31ErAeX1uc65pLTCELTDBs2gNZ4z+3xFrZw8=",
    "./signal-data.js": "sha256-V+AFIrlcBduR8CxF0/5xYYgmUCf6ZLcAOsZHOvjEVho=",
    "./signal.js": "sha256-xsTAh19iS1WsJ2u8yNORFC9RrxiPm3XEJjHBkxAns1M=",
    "./glossary-data.js": "sha256-GXqTf4qEivgi3xmVcBBIh23ZoOE2Xfw5rqO07kQ0f8g=",
    "./benchmark-data.js": "sha256-M+c8BjbuDMytPSMd1A3qU16mjFeI0yjh+BcyH7YYYc8=",
    "./glossary.js": "sha256-jOJRYEx5jVQJxO5QWLNZbzqrq6WK8RxhiVgPeIEXqu8=",
    "./updates.js": "sha256-Y5JhjrdXe9RfVIg7NNH0833KHzAHkkAeYBjOjWehop4=",
    "./manifest.webmanifest": "sha256-n1etvdmHjqUNgRXsLRzrQBWbbNDzrdbw0tzEOaxDY5s=",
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
  await self.skipWaiting();
}

self.addEventListener('install', event => event.waitUntil(installRelease()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  // Un document déjà ouvert peut encore demander un fichier de la génération précédente.
  const releases = (await caches.keys()).filter(name => name.startsWith(prefix));
  const expired = releases.slice(0, Math.max(0, releases.indexOf(cacheName) - 1));
  await Promise.all(expired.map(name => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener('message', event => {
  if (event.data === 'radio-terrain:get-version') {
    event.source?.postMessage({type: 'radio-terrain:version', version: RELEASE.version});
  }
});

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

async function previousAsset(request, version) {
  const releases = (await caches.keys()).filter(name => name.startsWith(prefix));
  const previous = releases[releases.indexOf(cacheName) - 1];
  if (previous?.startsWith(prefix + version + ':')) {
    const cached = await caches.match(request, {cacheName: previous});
    if (cached) return cached;
  }
  // Pages sert un même fichier pour toutes les valeurs de ?v. Ses nouveaux octets
  // ne peuvent pas remplacer une ancienne ressource de l’app évincée du cache.
  const current = new URL(request.url);
  current.searchParams.set('v', RELEASE.version);
  if (integrityByURL.has(current.href)) return new Response(null, {status: 503, headers: {'Cache-Control': 'no-store'}});
  return fetch(request);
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
  } else if (url.href.startsWith(scope) && url.searchParams.has('v')) {
    event.respondWith(previousAsset(event.request, url.searchParams.get('v')));
  }
});
