const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright-core');
const { openApp, android, iphone } = require('./site.cjs');
let chrome, safariEngine;

before(async () => {
  chrome = await chromium.launch();
  safariEngine = await webkit.launch();
});
after(async () => {
  await Promise.all([chrome?.close(), safariEngine?.close()]);
});


const installButton = page => page.getByRole('button', { name: 'Installer l’app' });
const resultIds = page => page.locator('#results .band').allTextContents();

function ignoreNativeOffer() {
  window.addEventListener('beforeinstallprompt', event => {
    if (event.isTrusted) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

// Seul le dialogue système est simulé. Le clic, le DOM et le focus passent par le navigateur.
async function offerPrompt(page, behavior = 'userChoice') {
  const capture = await page.evaluate(behavior => {
    const invitation = new Event('beforeinstallprompt', { cancelable: true });
    const trial = window.installTrial = { calls: 0, userGesture: false };
    const choice = new Promise(resolve => {
      trial.choose = outcome => resolve({ outcome });
    });
    invitation.prompt = () => {
      trial.calls++;
      trial.userGesture = navigator.userActivation.isActive;
      if (behavior === 'error') return Promise.reject(new Error('Prompt indisponible'));
      if (behavior === 'result') return choice;
      return Promise.resolve();
    };
    if (behavior === 'userChoice') invitation.userChoice = choice;
    window.dispatchEvent(invitation);
    return { deferred: invitation.defaultPrevented, calls: trial.calls };
  }, behavior);
  assert.deepEqual(capture, { deferred: true, calls: 0 });
}

async function checkSearch(page) {
  const search = page.getByLabel('Trouver une bande ou une fréquence');
  await search.fill('n78');
  assert.deepEqual(await resultIds(page), ['n78']);
  await page.locator('#results summary').click();
  const ranges = page.locator('#results details[open] .grid b');
  assert.deepEqual(await ranges.allTextContents(), ['3300 à 3800 MHz', '3300 à 3800 MHz']);
  await search.fill('3550');
  assert.deepEqual(await resultIds(page), ['B48', 'n48', 'n77', 'n78']);
  assert.deepEqual(await page.locator('#results summary .badge:last-child').allTextContents(), Array(4).fill('TX (DL) + RX (UL)'));
}

async function checkTowerBands(page) {
  assert.match(await page.locator('footer').innerText(), /Outil indépendant, sans affiliation à un opérateur de télécommunications\./);
  const search = page.getByLabel('Trouver une bande ou une fréquence');
  for (const [band, mode, tx, rx] of [
    ['B66', 'FDD', '2110 à 2200 MHz', '1710 à 1780 MHz'],
    ['n29', 'SDL', '717 à 728 MHz', 'Aucun RX tour'],
    ['B29', 'FDD', '717 à 728 MHz', 'Aucun RX tour'],
    ['B12', 'FDD', '729 à 746 MHz', '699 à 716 MHz'],
    ['B17', 'FDD', '734 à 746 MHz', '704 à 716 MHz'],
    ['n12', 'FDD', '729 à 746 MHz', '699 à 716 MHz']
  ]) {
    await search.fill(band);
    assert.deepEqual(await resultIds(page), [band]);
    const row = page.locator('#results details');
    assert.equal(await row.locator('summary .badge').innerText(), mode);
    await row.locator('summary').click();
    assert.deepEqual(await row.locator('.grid span').allInnerTexts(), ['TX (DL)', 'RX (UL)']);
    assert.deepEqual(await row.locator('.grid b').allInnerTexts(), [tx, rx]);
    const note = row.getByText(/La B17 est entièrement comprise dans la B12 \(700 MHz inférieur\), mais la B12 est plus large/);
    if (band === 'B12' || band === 'B17') {
      assert.ok(await note.isVisible());
      assert.match(await note.innerText(), /ne garantit pas la compatibilité réseau.*n12.*distincte/);
      assert.match(await note.getByRole('link').getAttribute('href'), /ts_136101v123000p\.pdf#page=29$/);
    } else {
      assert.equal(await note.count(), 0);
    }
  }
  for (const [mhz, band, direction] of [
    ['2190', 'B66', 'TX (DL)'], ['1750', 'B66', 'RX (UL)'], ['720', 'n29', 'TX (DL)']
  ]) {
    await search.fill(mhz);
    const result = page.locator('#results summary').filter({ has: page.getByText(band, {exact:true}) });
    assert.equal(await result.locator('.badge').last().innerText(), direction);
  }
}

async function checkBandInfo(page) {
  const name = 'À propos des bandes et de la recherche';
  const trigger = page.getByRole('button', {name, exact:true});
  const dialog = page.getByRole('dialog', {name, exact:true});
  const search = page.getByLabel('Trouver une bande ou une fréquence');
  const previousQuery = await search.inputValue();
  assert.equal(await page.locator('#band-info').boundingBox(), null);
  const target = await trigger.boundingBox();
  assert.ok(target.width >= 44 && target.height >= 44);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  assert.ok(await dialog.evaluate(el => el.matches(':modal')));
  assert.deepEqual(await dialog.locator('p').allInnerTexts(), [
    'La radio de la tour émet vers le mobile en TX (DL) et reçoit le signal du mobile en RX (UL).',
    'La recherche en MHz inclut les bornes des bandes sélectionnées. Une fréquence peut appartenir à plusieurs bandes. Le déploiement local dépend de l’opérateur.'
  ]);
  const bounds = await dialog.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width);
  const close = dialog.getByRole('button', {name:'Fermer', exact:true});
  assert.ok(await close.evaluate(el => el === document.activeElement));
  await close.click();
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(() => document.activeElement.id === 'band-info-open');
  await trigger.click();
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(() => document.activeElement.id === 'band-info-open');
  assert.equal(await search.inputValue(), previousQuery);
}

async function checkThreeTabs(page) {
  const nav = page.locator('header + main > nav:first-child');
  const buttons = nav.getByRole('group', {name:'Onglets'}).getByRole('button');
  assert.deepEqual(await buttons.allTextContents(), ['Bandes', 'Calculs', 'Boussole']);
  assert.equal(await page.locator('.hero, #field, #notes').count(), 0);
  assert.equal(new Set(await buttons.evaluateAll(items => items.map(item => item.offsetTop))).size, 1);
  const activePanel = () => page.locator('main > section:visible').getAttribute('id');
  assert.equal(await activePanel(), 'bands');
  await checkTowerBands(page);
  await checkSearch(page);
  await checkBandInfo(page);
  await nav.getByRole('button', {name:'Calculs'}).click();
  assert.equal(await activePanel(), 'tools');
  await page.getByLabel('Lecture de référence (dBm)').fill('-85');
  await page.getByLabel('Nouvelle lecture (dBm)').fill('-90');
  assert.match(await page.locator('#delta').innerText(), /-5 dB/);
  await nav.getByRole('button', {name:'Boussole'}).click();
  assert.equal(await activePanel(), 'compass');
  await page.getByRole('button', {name:'Mode manuel'}).click();
  await page.locator('#manual-heading').fill('120');
  assert.equal(await page.locator('#compass-reading').innerText(), '120° · SE');
  await nav.getByRole('button', {name:'Bandes'}).click();
  assert.equal(await activePanel(), 'bands');
  assert.equal(await page.locator('#search').inputValue(), '3550');
}

test('390 px sur Chromium et WebKit, trois onglets et boîte d’information au clavier et au clic', async t => {
  for (const [name, browser, device] of [['Chromium', chrome, android], ['WebKit', safariEngine, iphone]]) {
    await t.test(name, async t => {
      const { page } = await openApp(t, browser, device);
      const button = installButton(page);
      const bounds = await button.boundingBox();
      assert.equal(await page.evaluate(() => innerWidth), 390);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.ok(bounds && bounds.y >= 0 && bounds.width >= 350 && bounds.height >= 48);
      assert.ok(await page.getByRole('heading', {name:'Radio Terrain', level:1}).isVisible());
      assert.ok(bounds.y + bounds.height <= (await page.getByRole('navigation', {name:'Sections'}).boundingBox()).y);
      if (process.env.RADIO_TERRAIN_CAPTURES) {
        await page.screenshot({ path: path.join(process.env.RADIO_TERRAIN_CAPTURES, name + '-390.png') });
      }
      await checkThreeTabs(page);
    });
  }
});

test('Android, un seul prompt sur clic, annulation, aide et nouvelle invitation', async t => {
  const { page } = await openApp(t, chrome, android, ignoreNativeOffer);
  const button = installButton(page);
  await offerPrompt(page);
  await button.click();
  await button.dispatchEvent('click');
  assert.deepEqual(await page.evaluate(() => [window.installTrial.calls, window.installTrial.userGesture]), [1, true]);
  await page.evaluate(() => window.installTrial.choose('dismissed'));
  await page.getByText('Installation annulée.', { exact: true }).waitFor();
  await button.click();
  assert.ok(await page.locator('[data-platform=android]').isVisible());
  assert.equal(await page.evaluate(() => window.installTrial.calls), 1);
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await offerPrompt(page, 'result');
  await button.click();
  await page.evaluate(() => window.installTrial.choose('accepted'));
  await page.getByText('Demande d’installation acceptée.', { exact: true }).waitFor();
  assert.ok(await button.isVisible());
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await page.getByText('Installée', { exact: true }).waitFor();
  assert.equal(await button.count(), 0);
});

test('appinstalled reçu pendant le prompt prévaut sur sa résolution tardive', async t => {
  const { page } = await openApp(t, chrome, android, ignoreNativeOffer);
  await offerPrompt(page);
  await installButton(page).click();
  await page.evaluate(() => {
    window.dispatchEvent(new Event('appinstalled'));
    window.installTrial.choose('dismissed');
  });
  assert.equal(await page.locator('#install-status').textContent(), 'Installée');
  assert.ok(await page.locator('#install-button').isHidden());
  await page.reload();
  assert.ok(await installButton(page).isVisible());
});

test('une invitation arrivée pendant la lecture de l’aide attend le prochain clic', async t => {
  const { page } = await openApp(t, chrome, android, ignoreNativeOffer);
  const button = installButton(page);
  await button.click();
  await offerPrompt(page);
  assert.ok(await page.locator('[data-platform=android]').isVisible());
  await button.click();
  assert.ok(await page.locator('#install-help').isHidden());
  assert.equal(await page.evaluate(() => window.installTrial.calls), 1);
  await page.evaluate(() => window.installTrial.choose('dismissed'));
  await page.getByText('Installation annulée.', { exact: true }).waitFor();
});

test('le moteur Chromium valide l’installabilité du manifeste sous /Tech-Radio/', async t => {
  const { page, context } = await openApp(t, chrome, android);
  await page.getByText('Prêt hors ligne', { exact: true }).waitFor();
  const session = await context.newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
  const manifest = await session.send('Page.getAppManifest');
  assert.deepEqual(manifest.errors, []);
  assert.equal(manifest.url, await page.locator('link[rel=manifest]').evaluate(link => link.href));
  assert.equal(JSON.parse(manifest.data).name, 'Radio Terrain');
});

test('une invitation devenue indisponible ouvre les instructions Android', async t => {
  const { page } = await openApp(t, chrome, android, ignoreNativeOffer);
  await offerPrompt(page, 'error');
  await installButton(page).click();
  await page.locator('[data-platform=android]').waitFor();
  assert.equal(await page.locator('#install-title').evaluate(el => document.activeElement === el), true);
  assert.equal(await page.locator('#install-status').textContent(), '');
});

test('Safari iPhone en onglet, aide au clavier, fermeture et retour du focus', async t => {
  const { page } = await openApp(t, safariEngine, iphone);
  const button = installButton(page);
  await button.focus();
  await page.keyboard.press('Enter');
  const help = page.getByRole('region', { name: 'Installer Radio Terrain' });
  assert.ok(await help.isVisible());
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  assert.match(await help.innerText(), /Partager[\s\S]*Sur l’écran d’accueil[\s\S]*Ajouter/);
  assert.ok(await page.locator('[data-platform=android]').isHidden());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'install-title');
  await page.keyboard.press('Escape');
  assert.ok(await help.isHidden());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'install-button');
  await button.click();
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  assert.equal(await button.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'install-button');
});

test('sans invitation sur ordinateur, aide du navigateur et favoris', async t => {
  const { page } = await openApp(t, chrome, {}, ignoreNativeOffer);
  await installButton(page).click();
  const steps = page.locator('[data-platform=other]');
  assert.ok(await steps.isVisible());
  assert.match(await steps.innerText(), /barre d’adresse[\s\S]*favoris/);
  assert.ok(await page.locator('[data-platform=ios]').isHidden());
});

async function checkInstalledHeader(t, page, name) {
  await page.getByText('Prêt hors ligne', {exact:true}).waitFor();
  for (const width of [390, 320]) {
    await page.setViewportSize({width, height:844});
    await page.waitForFunction(expected => innerWidth === expected, width);
    const elements = page.locator('header h1, #offline, #install-status');
    assert.deepEqual(await elements.allInnerTexts(), ['◉ Radio Terrain', 'Prêt hors ligne', 'Installée']);
    assert.equal(await page.locator('header [role="status"]').count(), 2);
    const boxes = await elements.evaluateAll(items => items.map(el => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const center = (box.top + box.bottom) / 2;
      const textFits = Array.from(range.getClientRects()).every(rect =>
        rect.left >= box.left - 1 && rect.right <= box.right + 1 &&
        Math.abs((rect.top + rect.bottom) / 2 - center) <= 3);
      return {left:box.left, right:box.right, center, textFits};
    }));
    const [title, offline, badge] = boxes;
    assert.ok(boxes.every(box => box.left >= 0 && box.right <= width && box.textFits), JSON.stringify(boxes));
    assert.ok(boxes.every(box => Math.abs(box.center - title.center) <= 1), JSON.stringify(boxes));
    assert.ok(title.right <= offline.left && offline.right <= badge.left);
    const gap = Math.round((badge.left - offline.right) * 10) / 10;
    assert.ok(gap <= 10);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    t.diagnostic(name + ' ' + width + ' px, centres verticaux ' + boxes.map(box => box.center).join(' / ') + ' px, écart entre statuts ' + gap + ' px.');
    if (process.env.RADIO_TERRAIN_CAPTURES) {
      await page.screenshot({path:path.join(process.env.RADIO_TERRAIN_CAPTURES, name + '-installee-' + width + '.png')});
    }
  }
}

test('Chromium, mode Installée simulé à 390 et 320 px avec B66 et n29, puis retour en onglet', async t => {
  const { page } = await openApp(t, chrome, android, () => {
    const nativeMatch = window.matchMedia.bind(window);
    const mode = window.testDisplayMode = new EventTarget();
    mode.matches = true;
    window.matchMedia = query => query === '(display-mode: standalone)' ? mode : nativeMatch(query);
  });
  assert.ok(await page.locator('#install-button').isHidden());
  assert.equal(await page.locator('#install-status').textContent(), 'Installée');
  await checkInstalledHeader(t, page, 'Chromium');
  await checkTowerBands(page);
  await checkBandInfo(page);
  await page.evaluate(() => {
    window.testDisplayMode.matches = false;
    window.testDisplayMode.dispatchEvent(new Event('change'));
  });
  assert.ok(await installButton(page).isVisible());
  assert.equal(await page.locator('#install-status').textContent(), '');
});

test('WebKit, mode Installée simulé à 390 et 320 px avec navigator.standalone, B66 et n29', async t => {
  const { page } = await openApp(t, safariEngine, iphone, () => {
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  assert.ok(await page.locator('#install-button').isHidden());
  assert.equal(await page.locator('#install-status').textContent(), 'Installée');
  await checkInstalledHeader(t, page, 'WebKit');
  await checkTowerBands(page);
  await checkBandInfo(page);
});

test('hors ligne réel, serveur arrêté, rechargement depuis le service worker', async t => {
  for (const [name, browser, device, platform] of [['Chromium', chrome, android, 'android'], ['WebKit', safariEngine, iphone, 'ios']]) {
    await t.test(name, async t => {
      const {page, context, stopServer} = await openApp(t, browser, device, ignoreNativeOffer);
      await page.getByText('Prêt hors ligne', {exact:true}).waitFor();
      await stopServer();
      if (name === 'Chromium') {
        await context.setOffline(true);
        assert.equal(await page.evaluate(() => navigator.onLine), false);
      }
      const response = await page.reload();
      assert.ok(response.ok() && response.fromServiceWorker());
      const networkReachable = await page.evaluate(() => fetch('./network-probe').then(() => true, () => false));
      assert.equal(networkReachable, false);
      await installButton(page).click();
      assert.ok(await page.locator('[data-platform=' + platform + ']').isVisible());
      await page.getByRole('button', {name:'Fermer l’aide'}).click();
      await checkThreeTabs(page);
    });
  }
});
