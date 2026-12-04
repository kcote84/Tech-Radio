const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium, webkit } = require('playwright-core');
const { startSite, openApp, android, iphone } = require('./site.cjs');
const { buildRelease, readAsset } = require('../scripts/release.cjs');

const version = require('../package.json').version;
const next = '99.0.0'; // Version d’essai servie uniquement sur loopback.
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
async function waitForWorkerState(page, predicate, argument) {
  // getRegistration() et caches.keys() sont asynchrones. Attendre leur résultat à chaque essai.
  const deadline = Date.now() + 15000;
  while (!await page.evaluate(predicate, argument)) {
    if (Date.now() >= deadline) assert.fail('État du service worker attendu après 15 s : ' + predicate);
    await delay(50);
  }
}
async function waiting(page) {
  await waitForWorkerState(page, async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state === 'installed');
}
async function outsideScope(context, url) {
  const page = await context.newPage();
  await page.goto(new URL('../temoin', url).href);
  return page;
}
async function activated(witness, url, expected) {
  await waitForWorkerState(witness, async ({url, expected}) => {
    const reg = await navigator.serviceWorker.getRegistration(url);
    const names = (await caches.keys()).filter(key => key.startsWith('radio-terrain:' + url + ':'));
    return reg?.active?.state === 'activated' && !reg.waiting && names.length === 1
      && names[0].startsWith('radio-terrain:' + url + ':' + expected + ':');
  }, { url, expected });
}
async function startSearch(page) {
  await page.getByLabel('Trouver une bande ou une fréquence').fill('3550');
  await page.getByRole('button', { name: '5G NR' }).click();
  await page.getByText('n78', { exact: true }).click();
  return page.evaluate(() => performance.timeOrigin);
}
async function intact(page, origin) {
  assert.equal(await page.evaluate(() => performance.timeOrigin), origin);
  assert.equal(await page.locator('#search').inputValue(), '3550');
  assert.equal(await page.locator('#count').textContent(), '3 bandes');
  assert.equal(await page.locator('#results details[open] .band').textContent(), 'n78');
}
async function offline(context, page) {
  // Le port HTTP est fermé. WebKit sous Windows bloque aussi le SW si l’émulation offline est forcée.
  if (context.browser().browserType().name() === 'chromium') await context.setOffline(true);
  assert.equal(await page.evaluate(() => fetch('./temoin-reseau').then(() => true, () => false)), false);
}

for (const [name, device] of [['Chromium', android], ['WebKit', iphone]]) {
  test(name + ' : ouverture avec téléchargement lent, bascule complète et redémarrage hors ligne', {timeout: 40000}, async t => {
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
    const {page, context} = await openApp(t, engines[name], device, undefined, site);
    await controlled(page);
    const witness = await outsideScope(context, site.url);
    release = second;
    await page.reload();
    await downloading;
    const origin = await startSearch(page);
    await waitForWorkerState(page, async () => !!(await navigator.serviceWorker.getRegistration()).installing);
    assert.match(await page.locator('footer small').textContent(), new RegExp(version.replaceAll('.', '\\.')));
    unblock();
    await waiting(page);
    assert.ok(delayed > 0);
    await intact(page, origin);
    assert.match(await page.locator('#results details[open] summary').innerText(), /Bande C · 3500/);
    await page.close();
    await activated(witness, site.url, next);
    await site.stopServer();
    await offline(context, witness);
    const reopened = await context.newPage();
    assert.ok((await reopened.goto(site.url)).fromServiceWorker());
    assert.match(await reopened.locator('footer small').innerText(), /99\.0\.0/);
    await reopened.locator('#search').fill('n78');
    assert.match(await reopened.locator('#results').innerText(), /série B/);
    assert.ok(await reopened.getByRole('button', {name:'Installer l’app'}).isVisible());
  });

  test(name + ' : reprise visible, fichier HTTP 200 périmé rejeté, échec hors ligne et nouvelle tentative', {timeout: 40000}, async t => {
    let release = first, corrupt = false;
    const site = await startSite(t, (file, url) => {
      if (corrupt && file === 'data.js' && url.searchParams.get('v') === next) return first.get(file);
      return release.get(file);
    });
    const {page, context} = await openApp(t, engines[name], device, undefined, site);
    await controlled(page);
    const origin = await startSearch(page);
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
    corrupt = false;
    if (name === 'WebKit') await context.setOffline(true);
    await site.resumeServer();
    await context.setOffline(false);
    await waiting(page);
    await intact(page, origin);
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
    const {page, context} = await openApp(t, engines[name], device, undefined, site);
    await controlled(page);
    const origin = await startSearch(page);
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
    await waiting(page);
    await intact(page, origin);
  });

  if (process.env.RADIO_TERRAIN_PREVIOUS) {
    test(name + ' : migration de la version publique précédente vers ' + version, {timeout: 40000}, async t => {
      const ref = process.env.RADIO_TERRAIN_PREVIOUS;
      const previousVersion = JSON.parse(execFileSync('git', ['show', ref + ':package.json'])).version;
      const tracked = new Set(execFileSync('git', ['ls-tree', '--name-only', ref], {encoding:'utf8'}).trimEnd().split(/\r?\n/));
      const old = new Map();
      for (const file of first.keys()) {
        if (tracked.has(file)) old.set(file, execFileSync('git', ['show', ref + ':' + file]));
      }
      let release = old;
      const site = await startSite(t, file => release.get(file));
      const {page, context} = await openApp(t, engines[name], device, undefined, site);
      await controlled(page);
      assert.equal(await page.locator('footer small').innerText(), 'VERSION ' + previousVersion + ' · RÉFÉRENCE PUBLIQUE');
      const origin = await startSearch(page);
      const headers = page.locator('#results details[open] .grid span');
      const previousHeaders = await headers.allInnerTexts();
      const witness = await outsideScope(context, site.url);
      release = first;
      const arriving = await context.newPage();
      await arriving.goto(site.url);
      await waiting(arriving);
      await intact(page, origin);
      assert.deepEqual(await headers.allInnerTexts(), previousHeaders);
      await arriving.close();
      await page.close();
      await activated(witness, site.url, version);
      await site.stopServer();
      await offline(context, witness);
      const reopened = await context.newPage();
      assert.ok((await reopened.goto(site.url)).fromServiceWorker());
      assert.equal(await reopened.locator('footer small').innerText(), 'VERSION ' + version + ' · RÉFÉRENCE PUBLIQUE');
      assert.deepEqual(await reopened.locator('header + main > nav:first-child button').allTextContents(), ['Bandes', 'Calculs', 'Boussole']);
      assert.equal(await reopened.locator('.hero, #field, #notes').count(), 0);
      await reopened.locator('#search').fill('n29');
      await reopened.locator('#results summary').click();
      assert.deepEqual(await reopened.locator('#results .grid span').allInnerTexts(), ['TX (DL)', 'RX (UL)']);
      assert.deepEqual(await reopened.locator('#results .grid b').allInnerTexts(), ['717 à 728 MHz', 'Aucun RX tour']);
      await reopened.getByRole('button', {name:'Boussole'}).click();
      await reopened.getByRole('button', {name:'Mode manuel'}).click();
      await reopened.locator('#manual-heading').fill('120');
      assert.equal(await reopened.locator('#compass-reading').textContent(), '120° · SE');
    });
  }
}
