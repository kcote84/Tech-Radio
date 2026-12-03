const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright-core');
const { openApp, android, iphone } = require('./site.cjs');

const engines = {};
before(async () => {
  engines.Chromium = await chromium.launch();
  engines.WebKit = await webkit.launch();
});
after(async () => { await Promise.all(Object.values(engines).map(browser => browser.close())); });

function simulatePermission() {
  window.trial = { calls: 0, result: 'granted', gps: 0 };
  for (const key of ['getCurrentPosition', 'watchPosition']) {
    navigator.geolocation[key] = () => { window.trial.gps++; throw new Error('GPS inattendu'); };
  }
  Object.defineProperty(window, 'DeviceOrientationEvent', { configurable:true, value: class {
    static requestPermission(absolute) {
      window.trial.calls++;
      window.trial.gesture = navigator.userActivation.isActive;
      window.trial.absolute = absolute;
      if (window.trial.result === 'pending') return new Promise(resolve => { window.answer = resolve; });
      return Promise.resolve(window.trial.result);
    }
  } });
}

async function sensor(page, values, type = 'deviceorientation') {
  await page.evaluate(({values, type}) => {
    const event = Object.assign(new Event(type), values);
    window.dispatchEvent(event);
  }, {values, type});
}
const tab = page => page.getByRole('button', {name:'Boussole', exact:true});
const activate = page => page.getByRole('button', {name:'Activer', exact:true});
const reading = page => page.locator('#compass-reading').innerText();

async function portraitSensor(page) {
  await page.evaluate(() => {
    Object.defineProperty(screen, 'orientation', { configurable:true, value:{angle:0} });
    for (const type of ['deviceorientation','deviceorientationabsolute']) {
      window.addEventListener(type, event => { if (event.isTrusted) event.stopImmediatePropagation(); }, true);
    }
  });
}

for (const [name, device] of [['Chromium', android], ['WebKit', iphone]]) {
  test(name + ' mobile : geste de permission, cap absolu, cible et perte de mesure', async t => {
    const {page} = await openApp(t, engines[name], device, simulatePermission);
    await portraitSensor(page);
    await tab(page).click();
    assert.equal(await page.evaluate(() => window.trial.calls), 0);
    assert.equal(await reading(page), '—');
    await activate(page).click();
    assert.deepEqual(await page.evaluate(() => [window.trial.calls, window.trial.gesture, window.trial.absolute]), [1,true,true]);
    await sensor(page, {absolute:false, alpha:25});
    assert.equal(await reading(page), '—');
    const apple = name === 'WebKit';
    const eventType = apple ? 'deviceorientation' : 'deviceorientationabsolute';
    const values = heading => apple
      ? {webkitCompassHeading:heading, webkitCompassAccuracy:8, absolute:false, alpha:25}
      : {absolute:true, alpha:(360-heading)%360, beta:0, gamma:0};
    await page.locator('#target-heading').fill('0');
    await sensor(page, values(359), eventType);
    assert.equal(await reading(page), '359° · N');
    assert.equal(await page.locator('#compass-source').innerText(), apple ? 'Nord magnétique' : 'Référence du nord non confirmée');
    assert.equal(await page.locator('#compass-delta').innerText(), '1° à droite');
    assert.equal(await page.locator('#compass-needle').isVisible(), true);
    if (apple) {
      await sensor(page, {webkitCompassHeading:359, webkitCompassAccuracy:50});
      assert.match(await page.locator('#compass-status').innerText(), /Cap peu précis/);
    }
    await sensor(page, values(0), eventType);
    assert.equal(await reading(page), '0° · N');
    assert.equal(await page.locator('#compass-status').innerText(), '');
    await page.locator('#target-heading').fill('359');
    assert.equal(await page.locator('#compass-delta').innerText(), '1° à gauche');
    await page.locator('#target-heading').fill('120');
    await sensor(page, values(120), eventType);
    assert.equal(await page.locator('#compass-delta').innerText(), 'Cible alignée · 0°');
    assert.equal(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth].join('/')), '390/390');
    const face = await page.locator('.compass-face').boundingBox();
    assert.ok(face.width >= 210 && Math.abs(face.height - face.width) < 1);
    if (process.env.RADIO_TERRAIN_CAPTURES) {
      await page.locator('#compass').screenshot({path:path.join(process.env.RADIO_TERRAIN_CAPTURES, name + '-boussole.png'), scale:'css'});
    }
    await sensor(page, apple ? {webkitCompassHeading:120, webkitCompassAccuracy:-1} : {absolute:true, alpha:null}, eventType);
    assert.equal(await reading(page), '—');
    assert.ok(await page.locator('#compass-needle').isHidden());
    await sensor(page, values(120), eventType);
    await page.getByRole('button', {name:'Bandes', exact:true}).click();
    await sensor(page, values(45), eventType);
    await tab(page).click();
    assert.equal(await reading(page), '—');
    assert.equal(await page.evaluate(() => window.trial.gps), 0);
  });

  test(name + ' : refus, permission tardive et cap manuel prioritaire', async t => {
    const {page} = await openApp(t, engines[name], device, simulatePermission);
    await tab(page).click();
    await page.evaluate(() => { window.trial.result = 'denied'; });
    await activate(page).click();
    assert.match(await page.locator('#compass-status').innerText(), /Permission refusée/);
    await page.evaluate(() => { window.trial.result = 'pending'; });
    await activate(page).click();
    await page.getByRole('button', {name:'Mode manuel'}).click();
    await page.locator('#manual-heading').fill('315');
    await page.evaluate(() => window.answer('granted'));
    await sensor(page, {alpha:0, absolute:true});
    assert.equal(await reading(page), '315° · NO');
    assert.equal(await page.locator('#compass-source').innerText(), 'Saisie manuelle');
  });

  test(name + ' : silence du capteur, lecture relative et mesure périmée', async t => {
    const {page} = await openApp(t, engines[name], device, () => {
      Object.defineProperty(window, 'DeviceOrientationEvent', {configurable:true, value:class {}});
    });
    await tab(page).click();
    await page.clock.install();
    await portraitSensor(page);
    await activate(page).click();
    await sensor(page, {absolute:false, alpha:180});
    await page.clock.fastForward(5100);
    assert.match(await page.locator('#compass-status').innerText(), /Aucun cap absolu/);
    assert.equal(await reading(page), '—');
    await sensor(page, {absolute:true, alpha:90});
    assert.equal(await reading(page), '270° · O');
    await page.clock.fastForward(5100);
    assert.equal(await reading(page), '—');
  });

  test(name + ' : absence de capteur, cadran et azimut manuel après rechargement hors ligne', async t => {
    const {page, context, stopServer} = await openApp(t, engines[name], device, () => {
      Object.defineProperty(window, 'DeviceOrientationEvent', {configurable:true, value:undefined});
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await stopServer();
    if (name === 'Chromium') await context.setOffline(true);
    assert.ok((await page.reload()).fromServiceWorker());
    assert.equal(await page.evaluate(() => fetch('./temoin-reseau').then(() => true, () => false)), false);
    await tab(page).click();
    await activate(page).click();
    assert.match(await page.locator('#compass-status').innerText(), /Capteur inaccessible/);
    await page.getByRole('button', {name:'Mode manuel'}).click();
    await page.locator('#manual-heading').fill('0');
    await page.locator('#target-heading').fill('120');
    assert.equal(await page.locator('#compass-delta').innerText(), '120° à droite');
    await page.locator('#manual-heading').fill('300');
    assert.equal(await page.locator('#compass-delta').innerText(), 'Demi-tour · 180°');
    await page.locator('#target-heading').fill('360');
    assert.match(await page.locator('#compass-delta').innerText(), /0 à 359/);
    await page.locator('#target-heading').fill('');
    assert.equal(await page.locator('#compass-delta').innerText(), '');
    await page.locator('#manual-heading').fill('-1');
    assert.equal(await reading(page), '—');
  });
}
