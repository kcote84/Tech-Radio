'use strict';
const PREFIX='radio-terrain-', CACHE=PREFIX+'v1.1.0';
const assets=['./','./index.html','./styles.css','./install.js','./data.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(cache =>
  cache.addAll(assets.map(url => new Request(url, {cache: 'reload'})))
)));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return; const url=new URL(e.request.url);if(!url.href.startsWith(self.registration.scope))return;
if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match(assets[1]))));return;}
if(assets.includes(url.href))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));});
