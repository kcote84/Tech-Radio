const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright-core');
const {openApp, android, iphone} = require('./site.cjs');

const browsers = {};
before(async () => {
  browsers.Chromium = await chromium.launch();
  browsers.WebKit = await webkit.launch();
});
after(async () => { await Promise.all(Object.values(browsers).map(browser => browser.close())); });

const trigger = page => page.getByRole('button', {name: 'Lexique et normes', exact: true});
const search = page => page.getByRole('searchbox', {name: 'Rechercher dans le lexique'});
const category = page => page.getByLabel('Catégorie', {exact: true});
const titles = page => page.locator('#glossary-results h4');
const expectedTerms = ['VSWR / ROS', 'RL', 'DTF', 'RF', 'TX', 'RX', 'UL', 'DL', 'FDD', 'TDD', 'SDL', 'MIMO',
  'RSRP', 'RSRQ', 'RSSI', 'SINR', 'RTWP', 'LTE', 'NR', 'UE', 'BS', 'PCI', 'EARFCN', 'NR-ARFCN', 'dB', 'dBm', 'dBi'];
const expectedSources = ['3GPP TS 36.101', '3GPP TS 38.101-1', '3GPP TS 36.214', '3GPP TS 38.215',
  '3GPP TS 25.215', '3GPP TS 36.104', '3GPP TS 38.104', 'ISDE', 'PNRH-520', 'PNR-100', 'Rohde & Schwarz', 'Anritsu · RL', 'Anritsu · DTF'];

async function checkRTWP(page) {
  await search(page).fill('RTWP');
  assert.deepEqual(await titles(page).allTextContents(), ['RTWP', '3GPP TS 25.215']);
  const items = page.locator('#glossary-results article');
  const term = items.first();
  assert.equal(await term.locator('[lang=en]').innerText(), 'Received Total Wideband Power');
  assert.equal(await term.locator('strong').innerText(), 'Puissance totale reçue en large bande');
  const field = await term.locator('p').innerText();
  for (const word of ['UMTS FDD', 'dBm', 'signaux utiles', 'interférences', 'bruit du récepteur',
    'plancher de bruit', 'bande passante', 'branche', 'charge', 'équipement']) assert.ok(field.includes(word), word);
  assert.doesNotMatch(field, /[−-]?\d+\s*dBm/);
  const source = items.last();
  assert.match(await source.innerText(), /§ 5\.2\.1.*moyenne linéaire.*compteur LTE ou NR/s);
  assert.equal(await source.getByRole('link').getAttribute('href'),
    'https://www.etsi.org/deliver/etsi_ts/125200_125299/125215/19.00.00_60/ts_125215v190000p.pdf#page=16');
}

function watchExternal(context, url) {
  const external = [];
  context.on('request', request => {
    if (new URL(request.url()).origin !== new URL(url).origin) external.push(request.url());
  });
  return external;
}

async function bounds(page) {
  const layout = await page.evaluate(() => {
    const dialog = document.getElementById('glossary');
    const box = dialog.getBoundingClientRect();
    const widths = [document.documentElement, dialog, document.getElementById('glossary-results')]
      .map(el => [el.scrollWidth, el.clientWidth]);
    return {inside: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight, widths};
  });
  assert.ok(layout.inside);
  for (const [scroll, client] of layout.widths) assert.ok(scroll <= client, JSON.stringify(layout));
}

for (const [engine, phone] of [['Chromium', android], ['WebKit', iphone]]) {
  for (const width of [320, 390, 1024]) {
    test(engine + ' : lexique à ' + width + ' px, VSWR, ROS, SINR, RTWP, accents, clavier et catégories', async t => {
      const viewport = {width, height: width === 320 ? 568 : width === 390 ? 844 : 720};
      const options = width === 1024 ? {viewport} : {...phone, viewport};
      const {page, context, url} = await openApp(t, browsers[engine], options);
      const external = watchExternal(context, url);
      await page.locator('#search').fill('3550');
      assert.deepEqual(await page.locator('nav button').allTextContents(), ['Bandes', 'Calculs', 'Boussole']);
      for (const button of [trigger(page), page.getByRole('button', {name: 'Voir mon signal'})]) {
        const box = await button.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.height >= 44);
      }
      await trigger(page).focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', {name: 'Lexique et normes'});
      assert.ok(await dialog.evaluate(el => el.matches(':modal')));
      assert.ok(await search(page).evaluate(el => el === document.activeElement));
      assert.deepEqual(await titles(page).allTextContents(), [...expectedTerms, ...expectedSources]);
      assert.equal(await dialog.locator('article [lang=en]').count(), expectedTerms.length);
      assert.equal(await dialog.getByRole('status').innerText(), '40 entrées');
      await bounds(page);

      for (const q of ['VSWR', 'ros', 'SinR', 'NR ARFCN']) {
        await search(page).fill(q);
        const first = dialog.locator('article').first();
        const code = await first.locator('h4').innerText();
        if (q === 'SinR') {
          assert.equal(code, 'SINR');
          assert.match(await first.innerText(), /rapport en dB/);
        } else if (q === 'NR ARFCN') {
          assert.equal(code, 'NR-ARFCN');
        } else {
          assert.equal(code, 'VSWR / ROS');
          assert.match(await first.innerText(), /1:1.*idéale.*2:1.*11 %.*réfléchie.*aucun seuil universel/s);
        }
      }
      await checkRTWP(page);
      await bounds(page);
      if (process.env.RADIO_TERRAIN_CAPTURES && engine === 'Chromium' && width === 390) {
        await page.screenshot({path: path.join(process.env.RADIO_TERRAIN_CAPTURES, 'rtwp-mobile-390.png'), scale: 'css'});
      }
      await search(page).fill('réfléchie');
      const accent = await titles(page).allTextContents();
      assert.ok(accent.includes('VSWR / ROS') && accent.includes('RL'));
      await search(page).fill('REFLECHIE');
      assert.deepEqual(await titles(page).allTextContents(), accent);
      await search(page).fill('aucunmatchxyz');
      assert.equal(await titles(page).count(), 0);
      assert.match(await dialog.getByRole('status').innerText(), /Aucun résultat/);
      await search(page).fill('');
      assert.equal(await titles(page).count(), 40);
      await page.keyboard.press('Tab');
      assert.ok(await category(page).evaluate(el => el === document.activeElement));
      await category(page).selectOption('Mesures du signal');
      assert.deepEqual(await titles(page).allTextContents(), ['RSRP', 'RSRQ', 'RSSI', 'SINR', 'RTWP']);
      await search(page).fill('ROS');
      assert.equal(await titles(page).count(), 0);
      await search(page).fill('');
      await category(page).selectOption('Normes et sources');
      assert.deepEqual(await titles(page).allTextContents(), expectedSources);
      assert.ok(await dialog.getByText(/nécessitent Internet/).isVisible());
      await bounds(page);
      await category(page).focus();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'glossary-results');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Consulter 3GPP TS 36.101');
      await search(page).fill('36.101');
      assert.deepEqual(await titles(page).allTextContents(), ['3GPP TS 36.101']);
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'glossary-close');
      await page.keyboard.press('Enter');
      assert.equal(await dialog.count(), 0);
      await page.waitForFunction(() => document.activeElement.id === 'glossary-open');

      await page.keyboard.press('Enter');
      await search(page).fill('');
      await category(page).selectOption('Mesures d’antenne et de câble');
      await bounds(page);
      if (process.env.RADIO_TERRAIN_CAPTURES && engine === 'Chromium' && width === 390) {
        await page.screenshot({path: path.join(process.env.RADIO_TERRAIN_CAPTURES, 'lexique-mobile-390.png'), scale: 'css'});
      }
      await search(page).fill('ROS');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement.id === 'glossary-open');
      assert.equal(await dialog.count(), 0);
      assert.equal(await page.locator('#search').inputValue(), '3550');
      assert.deepEqual(await page.locator('#results .band').allTextContents(), ['B48', 'n48', 'n77', 'n78']);
      assert.deepEqual(external, []);
    });
  }

  test(engine + ' : RTWP, lexique complet et sources après arrêt du serveur et nouvelle navigation', async t => {
    const {page, context, url, stopServer} = await openApp(t, browsers[engine], phone);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await stopServer();
    if (engine === 'Chromium') await context.setOffline(true);
    const external = watchExternal(context, url);
    const offline = await context.newPage();
    assert.ok((await offline.goto(url)).fromServiceWorker());
    assert.equal(await offline.evaluate(() => fetch('./temoin-hors-cache').then(() => true, () => false)), false);
    await trigger(offline).click();
    assert.deepEqual(await titles(offline).allTextContents(), [...expectedTerms, ...expectedSources]);
    for (const q of ['VSWR', 'ROS', 'SINR']) {
      await search(offline).fill(q);
      assert.equal(await titles(offline).first().innerText(), q === 'SINR' ? q : 'VSWR / ROS');
    }
    await checkRTWP(offline);
    await search(offline).fill('');
    await category(offline).selectOption('Normes et sources');
    const docs = offline.locator('#glossary-results article');
    assert.equal(await docs.count(), expectedSources.length);
    for (const doc of await docs.all()) {
      assert.ok((await doc.locator('p').innerText()).length > 70);
      const url = new URL(await doc.getByRole('link').getAttribute('href'));
      assert.equal(url.protocol, 'https:');
      assert.ok(['www.etsi.org', 'ised-isde.canada.ca', 'cdn.rohde-schwarz.com', 'dl.cdn-anritsu.com'].includes(url.host));
    }
    await search(offline).fill('PNRH-520');
    assert.match(await docs.innerText(), /3 450 à 3 900 MHz/);
    await search(offline).fill('seuil');
    assert.match(await docs.innerText(), /seuil spécifié par l’opérateur ou le fabricant/);
    assert.deepEqual(external, []);
  });
}
