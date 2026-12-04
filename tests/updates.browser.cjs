const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium, webkit } = require('playwright-core');
const { startSite, openApp, android, iphone } = require('./site.cjs');
const { buildRelease, readAsset } = require('../scripts/release.cjs');

const version = require('../package.json').version;
const next = version.replace(/\d+$/, patch => String(Number(patch) + 1)); // Version d’essai sur loopback.
const first = buildRelease(version);
const second = buildRelease(next, file => file === 'data.js'
  ? Buffer.from(readAsset(file).toString().replace('Bande C · 3500', 'Bande C · série B'))
  : readAsset(file));
const engines = {};
before(async () => {
  engines.Chromium = await chromium.launch();
  engines.WebKit = await webkit.launch();
});
after(async () => { await Promise.all(Object.values(engines).map(browser => browser.close())); });

async function controlled(page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}
function installedDisplay() {
  if (/iPhone/.test(navigator.userAgent)) {
    Object.defineProperty(navigator, 'standalone', {value: true});
  } else {
    const native = window.matchMedia.bind(window);
    window.matchMedia = query => native(query === '(display-mode: standalone)' ? 'all' : query);
  }
}
function watchNavigations(page) {
  let count = 0;
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) count++; });
  return () => count;
}
async function visibleVersion(page, number) {
  await page.waitForFunction(text => document.readyState === 'complete' && document.querySelector('footer small')?.textContent === text,
    'VERSION ' + number + ' · RÉFÉRENCE PUBLIQUE');
}
async function waitForWorkerState(page, predicate, argument) {
  // getRegistration() et caches.keys() sont asynchrones. Attendre leur résultat à chaque essai.
  const deadline = Date.now() + 15000;
  while (!await page.evaluate(predicate, argument)) {
    if (Date.now() >= deadline) assert.fail('État du service worker attendu après 15 s : ' + predicate);
    await delay(50);
  }
}
async function activated(page, url, expected, files) {
  await waitForWorkerState(page, async ({url, expected, count}) => {
    const reg = await navigator.serviceWorker.getRegistration(url);
    const name = (await caches.keys()).find(key => key.startsWith('radio-terrain:' + url + ':' + expected + ':'));
    return reg?.active?.state === 'activated' && !reg.waiting && !reg.installing && name &&
      (await (await caches.open(name)).keys()).length === count;
  }, {url, expected, count: files.size - 1});
  const digests = await page.evaluate(async ({url, expected}) => {
    const name = (await caches.keys()).find(key => key.startsWith('radio-terrain:' + url + ':' + expected + ':'));
    const cache = await caches.open(name);
    const contents = {};
    for (const request of await cache.keys()) {
      const bytes = await (await cache.match(request)).arrayBuffer();
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      contents[request.url] = btoa(String.fromCharCode(...digest));
    }
    return contents;
  }, {url, expected});
  const expectedDigests = {};
  for (const [file, bytes] of files) {
    if (file === 'sw.js') continue;
    const path = file === 'index.html' ? file : file + '?v=' + expected;
    expectedDigests[new URL(path, url).href] = createHash('sha256').update(bytes).digest('base64');
  }
  assert.deepEqual(digests, expectedDigests);
}
async function startSearch(page) {
  await page.getByLabel('Trouver une bande ou une fréquence').fill('3550');
  await page.getByRole('button', { name: '5G NR' }).click();
  await page.getByText('n78', { exact: true }).click();
  return page.evaluate(() => performance.timeOrigin);
}
async function intact(page, origin) {
  if (origin !== undefined) assert.equal(await page.evaluate(() => performance.timeOrigin), origin);
  assert.equal(await page.locator('#search').inputValue(), '3550');
  assert.equal(await page.locator('#count').textContent(), '3 bandes');
  assert.equal(await page.locator('#results details[open] .band').textContent(), 'n78');
}
async function repeatNotifications(page) {
  await page.evaluate(() => new Promise(resolve => {
    const workers = navigator.serviceWorker;
    let replies = 0;
    function acknowledged(event) {
      if (event.source !== workers.controller || event.data?.type !== 'radio-terrain:version') return;
      if (++replies < 3) return;
      workers.removeEventListener('message', acknowledged);
      resolve();
    }
    workers.addEventListener('message', acknowledged);
    for (let i = 0; i < 3; i++) workers.controller.postMessage('radio-terrain:get-version');
  }));
}
async function offline(context, page) {
  // Le port HTTP est fermé. WebKit sous Windows bloque aussi le SW si l’émulation offline est forcée.
  if (context.browser().browserType().name() === 'chromium') await context.setOffline(true);
  assert.equal(await page.evaluate(() => fetch('./temoin-reseau').then(() => true, () => false)), false);
}

for (const [name, device] of [['Chromium', android], ['WebKit', iphone]]) {
  test(name + ' : première installation sans rechargement ni perte de recherche', {timeout: 40000}, async t => {
    let unblock;
    const gate = new Promise(resolve => { unblock = resolve; });
    t.after(unblock);
    const site = await startSite(t, async file => {
      if (file === 'icon-512.png') await gate;
      return first.get(file);
    });
    const {page} = await openApp(t, engines[name], device, installedDisplay, site);
    const navigations = watchNavigations(page);
    const origin = await startSearch(page);
    assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), false);
    unblock();
    await controlled(page);
    await activated(page, site.url, version, first);
    await repeatNotifications(page);
    await intact(page, origin);
    assert.equal(navigations(), 0);
  });

  test(name + ' : ouverture installée, cache complet puis un seul rechargement par fenêtre', {timeout: 50000}, async t => {
    let release = first, unblock, started;
    const gate = new Promise(resolve => { unblock = resolve; });
    const downloading = new Promise(resolve => { started = resolve; });
    t.after(unblock);
    let delayed = 0;
    const site = await startSite(t, async (file, url) => {
      if (file === 'data.js' && url.searchParams.get('v') === next) {
        delayed++;
        started();
        await gate;
      }
      return release.get(file);
    });
    const {page:initial, context} = await openApp(t, engines[name], device, installedDisplay, site);
    await controlled(initial);
    // Une autre fenêtre garde sa propre recherche et sa position dans la liste.
    await initial.locator('#search').fill('B');
    await initial.locator('#search').blur();
    await initial.evaluate(() => window.scrollTo(0, 240));
    assert.equal(await initial.evaluate(() => window.scrollY), 240);
    const otherNavigations = watchNavigations(initial);
    release = second;
    const page = await context.newPage();
    const navigations = watchNavigations(page);
    await page.goto(site.url);
    await downloading;
    await visibleVersion(page, version);
    assert.equal(await page.locator('#install-status').innerText(), 'Installée');
    const origin = await startSearch(page);
    await page.getByRole('button', {name:'Boussole'}).click();
    await page.getByRole('button', {name:'Mode manuel'}).click();
    await page.locator('#manual-heading').fill('359');
    await page.locator('#target-heading').fill('0');
    await page.getByRole('button', {name:'Calculs'}).click();
    await page.locator('#second').fill('-90');
    await page.locator('#first').fill('-85,5');
    await page.locator('#first').evaluate(input => input.setSelectionRange(1, 3));
    await waitForWorkerState(page, async () => !!(await navigator.serviceWorker.getRegistration()).installing);
    await intact(page, origin);
    assert.equal(navigations(), 1);
    assert.equal(await initial.evaluate(() => window.scrollY), 240);
    unblock();
    await visibleVersion(page, next);
    await visibleVersion(initial, next);
    await activated(page, site.url, next, second);
    await repeatNotifications(page);
    assert.ok(delayed > 0);
    assert.equal(navigations(), 2);
    assert.equal(otherNavigations(), 1);
    assert.equal(await initial.locator('#search').inputValue(), 'B');
    assert.equal(await initial.evaluate(() => window.scrollY), 240);
    assert.notEqual(await page.evaluate(() => performance.timeOrigin), origin);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'reload');
    await intact(page);
    assert.match(await page.locator('#results details[open] summary').textContent(), /série B/);
    assert.ok(await page.locator('#tools').isVisible());
    assert.equal(await page.locator('#first').inputValue(), '-85,5');
    assert.equal(await page.locator('#second').inputValue(), '-90');
    assert.match(await page.locator('#delta').innerText(), /-4,5 dB/);
    assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.activeElement.selectionStart, document.activeElement.selectionEnd]), ['first', 1, 3]);
    await page.getByRole('button', {name:'Boussole'}).click();
    assert.equal(await page.locator('#compass-reading').innerText(), '359° · N');
    assert.equal(await page.locator('#target-heading').inputValue(), '0');
    assert.equal(await page.locator('#compass-delta').innerText(), '1° à droite');
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    await site.stopServer();
    await offline(context, page);
    const reopened = await context.newPage();
    assert.ok((await reopened.goto(site.url)).fromServiceWorker());
    await visibleVersion(reopened, next);
    await reopened.locator('#search').fill('n78');
    assert.match(await reopened.locator('#results').innerText(), /série B/);
    assert.equal(await reopened.locator('#install-status').innerText(), 'Installée');
  });

  test(name + ' : reprise visible, fichier HTTP 200 périmé rejeté, échec hors ligne et nouvelle tentative', {timeout: 40000}, async t => {
    let release = first, corrupt = false;
    const site = await startSite(t, (file, url) => {
      if (corrupt && file === 'data.js' && url.searchParams.get('v') === next) return first.get(file);
      return release.get(file);
    });
    const {page, context} = await openApp(t, engines[name], device, installedDisplay, site);
    await controlled(page);
    const origin = await startSearch(page);
    const navigations = watchNavigations(page);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      window.failedInstalls = 0;
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'redundant') window.failedInstalls++;
        });
      });
    });
    release = second;
    corrupt = true;
    // Signal de reprise reproduit dans le document visible. Les requêtes et les workers sont réels.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(() => window.failedInstalls > 0, null, {timeout: 10000});
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), false);
    await intact(page, origin);
    await site.stopServer();
    await offline(context, page);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true})));
    const offlineTab = await context.newPage();
    assert.ok((await offlineTab.goto(site.url)).fromServiceWorker());
    assert.match(await offlineTab.locator('footer small').textContent(), new RegExp(version.replaceAll('.', '\\.')));
    await offlineTab.locator('#search').fill('n78');
    assert.match(await offlineTab.locator('#results').innerText(), /Bande C · 3500/);
    await offlineTab.close();
    await page.getByRole('button', {name:'À propos des bandes et de la recherche'}).click();
    corrupt = false;
    if (name === 'WebKit') await context.setOffline(true);
    await site.resumeServer();
    await context.setOffline(false);
    await visibleVersion(page, next);
    await activated(page, site.url, next, second);
    await intact(page);
    assert.ok(await page.getByRole('dialog').isVisible());
    assert.equal(navigations(), 1);
  });

  test(name + ' : coupure pendant le téléchargement et reprise automatique de la même version', {timeout: 40000}, async t => {
    let release = first, blocking = true, received, unblock;
    const requested = new Promise(resolve => { received = resolve; });
    const gate = new Promise(resolve => { unblock = resolve; });
    t.after(unblock);
    const site = await startSite(t, async (file, url) => {
      if (blocking && file === 'compass.js' && url.searchParams.get('v') === next) {
        received();
        await gate;
      }
      return release.get(file);
    });
    const {page, context} = await openApp(t, engines[name], device, installedDisplay, site);
    await controlled(page);
    const origin = await startSearch(page);
    const navigations = watchNavigations(page);
    release = second;
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true})));
    await requested;
    await context.setOffline(true);
    await site.stopServer();
    blocking = false;
    unblock();
    await waitForWorkerState(page, async () => !(await navigator.serviceWorker.ready).installing);
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), false);
    await intact(page, origin);
    await site.resumeServer();
    await context.setOffline(false);
    await visibleVersion(page, next);
    await activated(page, site.url, next, second);
    await intact(page);
    assert.equal(navigations(), 1);
  });

  test(name + ' : un onglet ordinaire garde sa recherche après activation', {timeout: 40000}, async t => {
    let release = first;
    const site = await startSite(t, file => release.get(file));
    const {page, context} = await openApp(t, engines[name], device, undefined, site);
    await controlled(page);
    const origin = await startSearch(page);
    const navigations = watchNavigations(page);
    release = second;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await activated(page, site.url, next, second);
    await repeatNotifications(page);
    await visibleVersion(page, version);
    await intact(page, origin);
    assert.equal(navigations(), 0);
    const evicted = await page.evaluate(async v => {
      const name = (await caches.keys()).find(key => key.startsWith('radio-terrain:' + location.href + ':' + v + ':'));
      const url = new URL('data.js?v=' + v, location.href);
      const removed = await (await caches.open(name)).delete(url);
      const response = await fetch(url, {cache:'no-store'});
      return {removed, status:response.status, body:await response.text()};
    }, version);
    assert.deepEqual(evicted, {removed:true, status:503, body:''});
    const other = await context.newPage();
    await other.goto(site.url);
    await visibleVersion(other, next);
  });

  test(name + ' : saisie protégée si le stockage de session est indisponible', {timeout: 40000}, async t => {
    let release = first;
    const site = await startSite(t, file => release.get(file));
    const {page} = await openApp(t, engines[name], device, installedDisplay, site);
    await controlled(page);
    const origin = await startSearch(page);
    const navigations = watchNavigations(page);
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = () => { throw new DOMException('Stockage indisponible', 'QuotaExceededError'); };
      window.restoreStorage = () => { Storage.prototype.setItem = original; };
    });
    release = second;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await activated(page, site.url, next, second);
    await repeatNotifications(page);
    await intact(page, origin);
    assert.equal(navigations(), 0);
    await page.evaluate(() => { window.restoreStorage(); document.dispatchEvent(new Event('visibilitychange')); });
    await visibleVersion(page, next);
    await intact(page);
    assert.equal(navigations(), 1);
  });

  test(name + ' : protection contre une annonce de version discordante répétée', {timeout: 40000}, async t => {
    let release = first;
    const site = await startSite(t, file => release.get(file));
    const {page} = await openApp(t, engines[name], device, installedDisplay, site);
    await controlled(page);
    await startSearch(page);
    const navigations = watchNavigations(page);
    // Défaillance simulée uniquement ici : le worker d’essai annonce une autre
    // version que celle qu’il sert. Le cache et les navigations restent réels.
    release = new Map(second);
    const worker = second.get('sw.js').toString().replace('version: RELEASE.version}', "version: '99.9.9'}");
    assert.notEqual(worker, second.get('sw.js').toString());
    release.set('sw.js', Buffer.from(worker));
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await visibleVersion(page, next);
    await repeatNotifications(page);
    await intact(page);
    assert.equal(navigations(), 1);
    const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('radio-terrain:update:' + new URL('./', document.baseURI).href)));
    assert.deepEqual(saved, {to:'99.9.9'});
  });

  if (process.env.RADIO_TERRAIN_PREVIOUS) {
    const ref = process.env.RADIO_TERRAIN_PREVIOUS;
    const previousVersion = JSON.parse(execFileSync('git', ['show', ref + ':package.json'])).version;
    test(name + ' : vraie ' + previousVersion + ' → ' + version + ' puis ' + next + ' sur la même origine', {timeout: 60000}, async t => {
      assert.ok(['1.2.2', '1.2.3', '1.2.4', '1.2.5', '1.2.6', '1.2.7'].includes(previousVersion));
      const tracked = new Set(execFileSync('git', ['ls-tree', '--name-only', ref], {encoding:'utf8'}).trimEnd().split(/\r?\n/));
      const old = new Map();
      for (const file of first.keys()) {
        if (tracked.has(file)) old.set(file, execFileSync('git', ['show', ref + ':' + file]));
      }
      let release = old, unblock;
      const gate = new Promise(resolve => { unblock = resolve; });
      t.after(unblock);
      const site = await startSite(t, async file => {
        if (release === first && file === 'benchmark-data.js') await gate;
        return release.get(file);
      });
      const {page, context} = await openApp(t, engines[name], device, installedDisplay, site);
      await controlled(page);
      await visibleVersion(page, previousVersion);
      await activated(page, site.url, previousVersion, old);
      const fromButton = previousVersion === '1.2.6';
      const fromOldMenu = previousVersion === '1.2.7';
      assert.equal(await page.locator('button#glossary-benchmarks').count(), fromButton ? 1 : 0);
      const origin = await startSearch(page);
      if (fromOldMenu) {
        assert.deepEqual(await page.locator('#nav-items button').allTextContents(),
          ['Bandes', 'Calculs', 'Boussole', 'Voir mon signal', 'Lexique et normes']);
        assert.match(await page.locator('#signal-guide .signal-note').textContent(), /Les menus varient/);
        await page.getByRole('button', {name:'Calculs', exact:true}).click();
        await page.locator('#first').fill('-95');
        await page.locator('#second').fill('-85');
      }
      const fromGlossary = fromButton || previousVersion === '1.2.5';
      if (fromGlossary) {
        await page.locator('#glossary-open').click();
        if (fromButton) await page.locator('button#glossary-benchmarks').click();
        await page.locator('#glossary-category').selectOption(fromButton ? 'Pas de seuil universel' : 'Mesures du signal');
        await page.locator('#glossary-search').fill('RTWP');
        if (fromButton) await page.locator('.benchmark-sources summary').click();
        await page.locator('#glossary-search').focus();
      }
      const oldNavigations = watchNavigations(page);
      release = first;
      const arriving = await context.newPage();
      const openingNavigations = watchNavigations(arriving);
      await arriving.goto(site.url);
      await visibleVersion(arriving, previousVersion);
      const openingOrigin = await startSearch(arriving);
      if (fromButton) {
        await arriving.locator('#glossary-open').click();
        await arriving.locator('#glossary-category').selectOption('Mesures du signal');
        await arriving.locator('#glossary-search').fill('RSRP');
      }
      unblock();
      if (previousVersion !== '1.2.2') {
        // Les clients installés depuis la 1.2.3 se rafraîchissent eux-mêmes après l’ouverture.
        await visibleVersion(arriving, version);
        await visibleVersion(page, version);
        await activated(arriving, site.url, version, first);
        await repeatNotifications(arriving);
        assert.equal(oldNavigations(), 1);
        assert.equal(openingNavigations(), 2);
        assert.notEqual(await arriving.evaluate(() => performance.timeOrigin), openingOrigin);
        await intact(page);
        await intact(arriving);
        await site.stopServer();
        await offline(context, arriving);
        if (fromOldMenu) {
          assert.deepEqual(await page.locator('#nav-items button').allTextContents(),
            ['Bandes', 'Boussole', 'Voir mon signal', 'Lexique et normes', 'Calculs']);
          assert.equal(await page.locator('#nav-items button').last().getAttribute('aria-pressed'), 'true');
          assert.ok(await page.locator('#tools').isVisible());
          assert.equal(await page.locator('#first').inputValue(), '-95');
          assert.equal(await page.locator('#second').inputValue(), '-85');
          assert.equal(await page.locator('#delta').innerText(), '+10 dB : niveau en hausse.');
          assert.equal(await page.evaluate(() => document.activeElement.id), 'second');
        }
        if (fromGlossary) {
          assert.ok(await page.locator('#glossary').isVisible());
          const mode = page.getByRole('checkbox', {name:'Repères chiffrés'});
          assert.equal(await mode.isChecked(), fromButton);
          assert.equal(await page.locator('#glossary-search').inputValue(), 'RTWP');
          assert.equal(await page.locator('#glossary-category').inputValue(), fromButton ? 'Pas de seuil universel' : 'Mesures du signal');
          assert.equal(await page.evaluate(() => document.activeElement.id), 'glossary-title');
          if (fromButton) {
            assert.ok(await page.locator('.benchmark-sources').evaluate(el => el.open));
            assert.match(await page.locator('#glossary-results table').innerText(), /−105 dBm/);
            await mode.uncheck();
            assert.equal(await arriving.getByRole('checkbox', {name:'Repères chiffrés'}).isChecked(), false);
            assert.equal(await arriving.locator('#glossary-search').inputValue(), 'RSRP');
            assert.equal(await arriving.locator('#glossary-category').inputValue(), 'Mesures du signal');
            assert.equal(await arriving.locator('#glossary-results table').count(), 0);
            await arriving.locator('#glossary-close').click();
          }
        } else {
          await page.getByRole('button', {name:'Lexique et normes'}).click();
        }
        await page.locator('#glossary-category').selectOption('Mesures d’antenne et de câble');
        await page.locator('#glossary-search').fill('ROS');
        assert.equal(await page.locator('#glossary-results h4').innerText(), 'VSWR / ROS');
        await page.locator('#glossary-category').selectOption('Mesures du signal');
        await page.locator('#glossary-search').fill('RTWP');
        assert.equal(await page.locator('#glossary-results h4').innerText(), 'RTWP');
        await page.locator('#glossary-benchmarks').click();
        await page.locator('#glossary-category').selectOption('Pas de seuil universel');
        assert.match(await page.locator('#glossary-results table').innerText(), /−105 dBm.*−95 dBm.*×10/s);
        await page.locator('.benchmark-sources summary').click();
        await page.locator('#glossary-close').click();
        await page.getByRole('button', {name:'Calculs', exact:true}).click();
        await page.locator('#glossary-open').click();
        await page.locator('.benchmark-sources summary').click();
        await page.locator('#glossary-search').focus();
        await arriving.getByRole('button', {name:'Boussole', exact:true}).click();
        await arriving.getByRole('button', {name:'Voir mon signal'}).click();
        if (fromOldMenu) {
          await arriving.locator('#signal-family').selectOption('galaxy');
          assert.equal(await arriving.locator('#signal-guide .signal-note').count(), 0);
          assert.ok(await arriving.locator('#signal-scope').isHidden());
          assert.match(await arriving.locator('.galaxy-tutorial').innerText(), /même SIM.*Select All Bands.*Apply Band Configuration.*vérifie de nouveau la réception/s);
        }
        await arriving.locator('#signal-family').selectOption('iphone');
        assert.equal(await arriving.locator('#signal-code').inputValue(), '*3001#12345#*');
        await arriving.locator('#signal-sources summary').click();
        release = second;
        if (name === 'WebKit') await context.setOffline(true);
        await site.resumeServer();
        await context.setOffline(false);
        await visibleVersion(arriving, next);
        await visibleVersion(page, next);
        await activated(arriving, site.url, next, second);
        await repeatNotifications(arriving);
        assert.equal(openingNavigations(), 3);
        assert.equal(oldNavigations(), 2);
        await intact(page);
        assert.ok(await page.locator('#glossary').isVisible());
        assert.equal(await page.locator('#glossary-search').inputValue(), 'RTWP');
        assert.equal(await page.locator('#glossary-category').inputValue(), 'Pas de seuil universel');
        assert.ok(await page.getByRole('checkbox', {name:'Repères chiffrés'}).isChecked());
        assert.ok(await page.locator('.benchmark-sources').evaluate(el => el.open));
        assert.equal(await page.locator('#glossary-results h4').innerText(), 'RTWP');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'glossary-title');
        await page.locator('#glossary-close').click();
        assert.ok(await page.locator('#tools').isVisible());
        await page.waitForFunction(() => document.activeElement.id === 'glossary-open');
        await intact(arriving);
        assert.ok(await arriving.locator('#signal-guide').isVisible());
        assert.equal(await arriving.locator('#signal-family').inputValue(), 'iphone');
        assert.ok(await arriving.locator('#signal-sources').evaluate(el => el.open));
        await arriving.keyboard.press('Escape');
        assert.ok(await arriving.locator('#compass').isVisible());
        await arriving.waitForFunction(() => document.activeElement.id === 'signal-open');
        assert.equal(await arriving.evaluate(() => sessionStorage.length), 0);
        return;
      }
      await activated(arriving, site.url, version, first);
      await repeatNotifications(arriving);
      await intact(page, origin);
      await intact(arriving, openingOrigin);
      await visibleVersion(arriving, previousVersion);
      assert.equal(oldNavigations(), 0);
      assert.equal(openingNavigations(), 1);
      await site.stopServer();
      await offline(context, arriving);
      assert.equal(await arriving.evaluate(async v => (await fetch('./app.js?v=' + v)).text(), previousVersion), old.get('app.js').toString());
      await arriving.close();
      const reopened = await context.newPage();
      const navigations = watchNavigations(reopened);
      assert.ok((await reopened.goto(site.url)).fromServiceWorker());
      await visibleVersion(reopened, version);
      assert.equal(await reopened.locator('#install-status').innerText(), 'Installée');
      await startSearch(reopened);
      release = second;
      if (name === 'WebKit') await context.setOffline(true);
      await site.resumeServer();
      await context.setOffline(false);
      await visibleVersion(reopened, next);
      await activated(reopened, site.url, next, second);
      await repeatNotifications(reopened);
      await intact(reopened);
      assert.equal(navigations(), 2);
      assert.deepEqual(await reopened.evaluate(async () => (await caches.keys())
        .filter(k => k.startsWith('radio-terrain:' + location.href + ':')).map(k => k.split(':').at(-2))), [version, next]);
    });
  }
}
