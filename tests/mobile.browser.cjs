const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const scope = '/radio-terrain/';
const mime = {
  'index.html': 'text/html; charset=utf-8',
  'styles.css': 'text/css',
  'install.js': 'text/javascript',
  'app.js': 'text/javascript',
  'data.js': 'text/javascript',
  'sw.js': 'text/javascript',
  'manifest.webmanifest': 'application/manifest+json',
  'icon-192.png': 'image/png',
  'icon-512.png': 'image/png'
};
const android = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } };
const iphone = devices['iPhone 13'];
let chrome, safariEngine;

before(async () => {
  chrome = await chromium.launch();
  safariEngine = await webkit.launch();
});
after(async () => {
  await Promise.all([chrome?.close(), safariEngine?.close()]);
});

// Une origine par essai évite de partager des caches ou une installation précédente.
async function openApp(t, browser, options, initScript) {
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const asset = pathname.slice(scope.length) || 'index.html';
    if (!pathname.startsWith(scope) || !Object.hasOwn(mime, asset)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': mime[asset], 'Cache-Control': 'no-store' });
    res.end(readFileSync(path.join(root, asset)));
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const stopServer = async () => {
    if (!server.listening) return;
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
  };
  t.after(stopServer);
  const context = await browser.newContext(options);
  t.after(() => context.close());
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto('http://127.0.0.1:' + server.address().port + scope);
  await page.getByText('30 bandes', { exact: true }).waitFor();
  return { page, context, stopServer };
}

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
  assert.deepEqual(await page.locator('#results summary .badge:last-child').allTextContents(), Array(4).fill('UL + DL'));
}

test('390 px sur Chromium et WebKit, bouton en haut, fiche n78 et recherche 3550', async t => {
  for (const [name, browser, device] of [['Chromium', chrome, android], ['WebKit', safariEngine, iphone]]) {
    await t.test(name, async t => {
      const { page } = await openApp(t, browser, device);
      const button = installButton(page);
      const bounds = await button.boundingBox();
      assert.equal(await page.evaluate(() => innerWidth), 390);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.ok(bounds && bounds.y >= 0 && bounds.width >= 350 && bounds.height >= 48);
      assert.ok(bounds.y + bounds.height <= (await page.locator('h1').boundingBox()).y);
      if (process.env.RADIO_TERRAIN_CAPTURES) {
        await page.screenshot({ path: path.join(process.env.RADIO_TERRAIN_CAPTURES, name + '-390.png') });
      }
      await checkSearch(page);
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

test('le moteur Chromium valide l’installabilité du manifeste sous /radio-terrain/', async t => {
  const { page, context } = await openApp(t, chrome, android);
  await page.getByText('Prêt hors ligne', { exact: true }).waitFor();
  const session = await context.newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
  const manifest = await session.send('Page.getAppManifest');
  assert.deepEqual(manifest.errors, []);
  assert.equal(manifest.url, new URL('manifest.webmanifest', page.url()).href);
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

test('lancement en display-mode standalone et retour en onglet', async t => {
  const { page } = await openApp(t, chrome, android, () => {
    const nativeMatch = window.matchMedia.bind(window);
    const mode = window.testDisplayMode = new EventTarget();
    mode.matches = true;
    window.matchMedia = query => query === '(display-mode: standalone)' ? mode : nativeMatch(query);
  });
  assert.ok(await page.locator('#install-button').isHidden());
  assert.equal(await page.locator('#install-status').textContent(), 'Installée');
  await page.evaluate(() => {
    window.testDisplayMode.matches = false;
    window.testDisplayMode.dispatchEvent(new Event('change'));
  });
  assert.ok(await installButton(page).isVisible());
  assert.equal(await page.locator('#install-status').textContent(), '');
});

test('lancement iOS avec navigator.standalone', async t => {
  const { page } = await openApp(t, safariEngine, iphone, () => {
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  assert.ok(await page.locator('#install-button').isHidden());
  assert.equal(await page.locator('#install-status').textContent(), 'Installée');
});

test('hors ligne réel, serveur arrêté, rechargement depuis le service worker', async t => {
  const { page, context, stopServer } = await openApp(t, chrome, android, ignoreNativeOffer);
  await page.getByText('Prêt hors ligne', { exact: true }).waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await stopServer();
  await context.setOffline(true);
  const response = await page.reload({ waitUntil: 'load' });
  assert.ok(response.ok() && response.fromServiceWorker());
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  const networkReachable = await page.evaluate(() => fetch('./network-probe').then(() => true, () => false));
  assert.equal(networkReachable, false);
  await checkSearch(page);
  await installButton(page).click();
  assert.ok(await page.locator('[data-platform=android]').isVisible());
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await page.getByRole('button', { name: 'Fiches terrain' }).click();
  assert.equal(await page.locator('#notes details').count(), 8);
  await page.getByText('Voir le signal sur un Pixel', { exact: true }).click();
  assert.match(await page.locator('#notes details[open]').innerText(), /État de la SIM/);
  await page.getByRole('button', { name: 'Calculs' }).click();
  await page.getByLabel('Lecture de référence (dBm)').fill('-85');
  await page.getByLabel('Nouvelle lecture (dBm)').fill('-90');
  assert.match(await page.locator('#delta').innerText(), /-5 dB/);
});
