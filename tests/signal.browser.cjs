const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright-core');
const {openApp, android, iphone} = require('./site.cjs');
const {signalGuides} = require('../signal-data.js');

const browsers = {};
before(async () => {
  browsers.Chromium = await chromium.launch();
  browsers.WebKit = await webkit.launch();
});
after(async () => { await Promise.all(Object.values(browsers).map(browser => browser.close())); });

const trigger = page => page.getByRole('button', {name:'Voir mon signal', exact:true});
const chooser = page => page.getByLabel('Choisir votre téléphone', {exact:true});
const copy = page => page.locator('#signal-copy');
const barsFallback = 'Si la mesure manque, consulte les barres du réseau cellulaire. Elles donnent seulement un niveau approximatif.';
const expectedGuidance = {
  iphone: 'Si la mesure manque, ouvre le centre de contrôle pour voir les barres de chaque ligne.',
  pixel: 'S’il reste fermé, efface le code et utilise l’état de la SIM.',
  motorola: 'Le razr 5G documenté affiche les dBm. ' + barsFallback,
  xiaomi: 'Si rien ne s’ouvre, efface le code et cherche « état SIM » dans les paramètres. ' + barsFallback
};
async function checkDeviceCard(page, id, guide) {
  await chooser(page).selectOption(id);
  const dialog = page.locator('#signal-guide'), scope = dialog.locator('#signal-scope');
  assert.equal(await dialog.locator('.signal-note').count(), 0);
  assert.doesNotMatch(await dialog.innerText(),
    /rapportés par la communauté|leur accès varie|sans essai sur téléphone physique|les menus varient|Google ne garantit pas|dépend du modèle|varient avec iOS|le chemin peut différer|peut désactiver ce menu/i, id);
  const scopeExpected = !['galaxy', 'android', 'xiaomi', 'unknown'].includes(id);
  assert.equal(await scope.isVisible(), scopeExpected, id);
  assert.equal(await scope.textContent(), scopeExpected ? guide.scope : '', id);
  assert.equal(await dialog.locator('#signal-method').innerText(), guide.title, id);
  assert.deepEqual(await dialog.locator('#signal-steps li').allInnerTexts(), guide.steps, id);
  assert.equal(await dialog.locator('#signal-limit').innerText(), expectedGuidance[id] ?? guide.limit, id);
  assert.equal(await copy(page).isVisible(), !!guide.code, id);
  assert.equal(await dialog.locator('#signal-code').inputValue(), guide.code || '', id);
  assert.equal(await dialog.locator('#signal-code-help').textContent(), guide.codeHelp || '', id);
  assert.equal(await dialog.locator('#signal-code-help').isVisible(), !!guide.codeHelp, id);
  if (guide.code) assert.equal(await dialog.locator('#signal-code-label').innerText(), guide.codeLabel || 'Code à saisir dans Téléphone');
  assert.equal(await dialog.locator('#galaxy-band-code').count(), id === 'galaxy' ? 1 : 0);
  if (id !== 'galaxy') assert.doesNotMatch(await dialog.innerText(), /2263/);
  assert.deepEqual(await dialog.locator('#signal-sources a').evaluateAll(links => links.map(a => [a.textContent, a.getAttribute('href')])), guide.sources, id);
}
const external = (page, url) => {
  const requests = [];
  page.context().on('request', req => {
    if (!req.url().startsWith(url)) requests.push(req.url());
  });
  return requests;
};
async function bounds(page) {
  const sizes = await page.locator('#signal-guide').evaluate(el => ({
    left:el.getBoundingClientRect().left, right:el.getBoundingClientRect().right,
    top:el.getBoundingClientRect().top, bottom:el.getBoundingClientRect().bottom,
    scroll:el.scrollWidth, client:el.clientWidth, width:innerWidth, height:innerHeight,
    body:document.documentElement.scrollWidth
  }));
  assert.ok(sizes.left >= 0 && sizes.right <= sizes.width && sizes.top >= 0 && sizes.bottom <= sizes.height, JSON.stringify(sizes));
  assert.ok(sizes.scroll <= sizes.client && sizes.body <= sizes.width, JSON.stringify(sizes));
  for (const control of [chooser(page), page.locator('#signal-close'), copy(page)]) {
    if (await control.isVisible()) {
      const box = await control.boundingBox();
      assert.ok(box.height >= 44 && box.width >= 44);
    }
  }
  if (await copy(page).isVisible()) {
    const fullyVisible = await page.locator('#signal-code').evaluate(el => {
      const style = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = style.fontSize + ' ' + style.fontFamily;
      return ctx.measureText(el.value).width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 2 <= el.clientWidth;
    });
    assert.ok(fullyVisible, 'Le code complet doit rester lisible sans défilement horizontal.');
  }
}
async function capture(page, name) {
  if (process.env.RADIO_TERRAIN_CAPTURES) {
    await page.screenshot({path:path.join(process.env.RADIO_TERRAIN_CAPTURES, name + '.png'), scale:'css'});
  }
}
function simulateAndroidHints() {
  window.modelRequests = [];
  Object.defineProperty(navigator, 'userAgentData', {configurable:true, value:{
    platform:'Android', mobile:true, getHighEntropyValues(keys) {
      window.modelRequests.push({keys, gesture:navigator.userActivation.isActive});
      return Promise.resolve({model:'Pixel 7', platform:'Android', mobile:true});
    }
  }});
}
function clipboardFixture() {
  window.writes = [];
  window.denyCopy = false;
  Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{
    async writeText(text) {
      window.writes.push({text, gesture:navigator.userActivation.isActive});
      if (window.denyCopy) throw new DOMException('Refus simulé', 'NotAllowedError');
    }
  }});
}
for (const [engine, profile] of [['Chromium', android], ['WebKit', iphone]]) {
  for (const width of [320, 390, 1024]) {
    test(engine + ' : Galaxy à ' + width + ' px, deux codes sur clic, retour initial et copie hors ligne', async t => {
      const viewport = {width, height: width === 320 ? 568 : width === 390 ? 844 : 720};
      const options = width === 1024 ? {viewport} : {...profile, viewport};
      const native = engine === 'Chromium';
      const {page, context, url, stopServer} = await openApp(t, browsers[engine], options, native ? undefined : clipboardFixture);
      if (native) await context.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: new URL(url).origin});
      const requests = external(page, url);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      for (const online of [true, false]) {
        if (!online) {
          await stopServer();
          if (native) await context.setOffline(true);
          assert.equal(await page.evaluate(() => fetch('./temoin-galaxy').then(() => true, () => false)), false);
          assert.ok((await page.reload()).fromServiceWorker());
        }
        if (native) await page.evaluate(() => navigator.clipboard.writeText('témoin de copie'));
        await trigger(page).click();
        await chooser(page).selectOption('galaxy');
        assert.ok(await page.locator('#signal-scope').isHidden());
        assert.match(await page.locator('#signal-steps').innerText(), /SIM en service.*cellule servante.*LTE Band.*NR Band.*EARFCN.*NR-ARFCN.*PCI.*voisines.*NSA.*LTE d’ancrage/s);
        assert.match(await page.locator('#signal-limit').innerText(), /Repli officiel Samsung.*État de la carte SIM/);
        const tutorial = page.locator('.galaxy-tutorial');
        const instructions = await tutorial.locator(':scope > ol > li').allInnerTexts();
        assert.equal(instructions.length, 3);
        assert.match(instructions[0], /Préparer le retour normal.*configuration initiale.*\*#2263#.*même SIM.*Select All Bands.*All Band.*sélection notée.*Apply Band Configuration.*vérifie de nouveau la réception/s);
        assert.match(instructions[1], /Clear All Bands.*jamais une sélection vide.*LTE Band Preference.*une seule bande LTE.*Go Main.*Apply Band Configuration.*NSA.*NR seule/s);
        assert.match(instructions[2], /\*#0011#.*cellule servante.*ni fréquence ni secteur.*rétablissant la configuration initiale/s);
        assert.match(await tutorial.innerText(), /couper le réseau et les appels.*indispensable/);
        await bounds(page);
        if (native) assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'témoin de copie');
        else assert.deepEqual(await page.evaluate(() => window.writes), []);
        for (const [label, id, code] of [['lecture', 'signal-code', '*#0011#'], ['sélection', 'galaxy-band-code', '*#2263#']]) {
          const field = page.locator('#' + id);
          const button = page.getByRole('button', {name:'Copier le code de ' + label + ' Samsung', exact:true});
          assert.equal(await field.inputValue(), code);
          await button.click();
          await page.locator('.signal-code-box').filter({has:field}).getByRole('status').filter({hasText:'Code copié.'}).waitFor({timeout:5000});
          if (native) assert.equal(await page.evaluate(() => navigator.clipboard.readText()), code);
          else assert.deepEqual(await page.evaluate(() => window.writes.at(-1)), {text:code, gesture:true});
        }
        if (!native) {
          await page.evaluate(() => { window.denyCopy = true; });
          await page.getByRole('button', {name:'Copier le code de sélection Samsung'}).click();
          assert.equal(await page.locator('#galaxy-band-code').evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd)), '*#2263#');
        }
        if (process.env.RADIO_TERRAIN_CAPTURES && width === 390 && native && online) {
          await tutorial.evaluate(el => {
            const dialog = el.closest('dialog');
            dialog.scrollTop += el.getBoundingClientRect().top - dialog.getBoundingClientRect().top - 18;
          });
          await capture(page, 'galaxy-parcours-390');
        }
        await chooser(page).selectOption('pixel');
        assert.equal(await page.locator('#galaxy-band-code').count(), 0);
        assert.equal(await page.locator('#signal-code').inputValue(), '*#*#4636#*#*');
        assert.doesNotMatch(await page.locator('#signal-guide').innerText(), /2263/);
        await page.locator('#signal-reading summary').click();
        assert.match(await page.locator('#signal-reading').innerText(), /EARFCN.*NR-ARFCN.*PCI.*cellule servante/s);
        await page.locator('#signal-reading summary').click();
        assert.equal(await page.locator('a[href^="tel:"], a[href^="intent:"], iframe, video').count(), 0);
        await page.locator('#signal-close').click();
      }
      assert.equal(context.pages().length, 1);
      assert.deepEqual(requests, []);
    });
  }
  for (const width of [320, 390]) {
    test(engine + ' : guide mobile à ' + width + ' px, famille, correction et maintien de la recherche', async t => {
      const device = {...profile, viewport:{width, height:width === 320 ? 568 : 844}};
      if (engine === 'Chromium') device.userAgent = profile.userAgent.replace('Pixel 7', 'K');
      const {page, url} = await openApp(t, browsers[engine], device, engine === 'Chromium' ? simulateAndroidHints : undefined);
      const requests = external(page, url);
      await page.evaluate(clipboardFixture);
      if (engine === 'Chromium') assert.deepEqual(await page.evaluate(() => window.modelRequests), []);
      await page.locator('#search').fill('3550');
      assert.deepEqual(await page.locator('nav [aria-haspopup="dialog"]').allInnerTexts(), ['Voir mon signal', 'Lexique et normes']);
      await trigger(page).click();
      const id = engine === 'Chromium' ? 'pixel' : 'iphone';
      await page.waitForFunction(id => document.querySelector('#signal-family').value === id, id);
      assert.ok(await page.locator('#signal-guide').evaluate(el => el.matches(':modal')));
      const context = await page.locator('#signal-device').innerText();
      if (engine === 'Chromium') {
        assert.match(context, /Pixel 7/);
        assert.deepEqual(await page.evaluate(() => window.modelRequests), [{keys:['model'], gesture:true}]);
        assert.ok(await copy(page).isVisible());
        assert.equal(await page.locator('#signal-code').inputValue(), '*#*#4636#*#*');
      } else {
        assert.match(context, /iPhone.*Modèle non précisé/);
        assert.doesNotMatch(context, /iPhone 13/);
        assert.equal(await page.locator('#signal-code').inputValue(), signalGuides.iphone.code);
      }
      await bounds(page);
      if (width === 390) await capture(page, 'signal-' + engine + '-390');
      await chooser(page).selectOption('xiaomi');
      assert.equal(await page.locator('#signal-code').inputValue(), signalGuides.xiaomi.code);
      await bounds(page);
      await chooser(page).selectOption('unknown');
      assert.match(await page.locator('#signal-limit').innerText(), /sans valeur en dBm/);
      assert.equal(await copy(page).isVisible(), false);
      await page.getByRole('button', {name:'Fermer', exact:true}).click();
      await page.waitForFunction(() => document.activeElement.id === 'signal-open');
      assert.equal(await page.locator('#search').inputValue(), '3550');
      assert.deepEqual(await page.locator('#results .band').allTextContents(), ['B48', 'n48', 'n77', 'n78']);
      assert.deepEqual(await page.evaluate(() => window.writes), []);
      assert.deepEqual(requests, []);
    });
  }

  test(engine + ' : ordinateur, 26 fiches sans avertissement générique, procédures, sources et copie sur geste', async t => {
    const {page, url} = await openApp(t, browsers[engine], {viewport:{width:1024, height:720}}, clipboardFixture);
    const requests = external(page, url);
    await page.evaluate(() => {
      window.modelRequests = 0;
      Object.defineProperty(navigator, 'userAgentData', {configurable:true, value:{platform:'Windows', mobile:false,
        getHighEntropyValues() { window.modelRequests++; throw new Error('Appel inattendu sur ordinateur'); }
      }});
    });
    await trigger(page).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#signal-device').innerText(), 'Suivez ces étapes sur votre téléphone');
    assert.equal(await chooser(page).inputValue(), '');
    assert.ok(await page.locator('#signal-scope').isHidden());
    assert.ok(await chooser(page).evaluate(el => el.size > 1 && el === document.activeElement));
    await bounds(page);
    if (engine === 'Chromium') await capture(page, 'signal-PC-choix');
    assert.equal(await chooser(page).locator('option[value]:not([value=""])').count(), 26);
    for (const [id, guide] of Object.entries(signalGuides)) {
      await checkDeviceCard(page, id, guide);
      if (engine === 'Chromium' && id === 'pixel') await capture(page, 'signal-PC-pixel');
    }
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    assert.equal(await page.locator('a[href^="tel:"],a[href^="sms:"],a[href^="intent:"]').count(), 0);
    await chooser(page).selectOption('iphone');
    if (engine === 'Chromium') await capture(page, 'signal-PC-procedure');
    await copy(page).click();
    await page.getByText('Code copié.', {exact:true}).waitFor();
    await chooser(page).selectOption('xiaomi');
    await page.evaluate(() => { window.denyCopy = true; });
    await copy(page).click();
    await page.getByText('Code sélectionné.', {exact:false}).waitFor();
    const selection = await page.locator('#signal-code').evaluate(el => [el === document.activeElement, el.value.slice(el.selectionStart, el.selectionEnd)]);
    assert.deepEqual(selection, [true, signalGuides.xiaomi.code]);
    assert.deepEqual(await page.evaluate(() => window.writes), [signalGuides.iphone.code, signalGuides.xiaomi.code].map(text => ({text, gesture:true})));
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', {value:undefined}); });
    await chooser(page).selectOption('iphone');
    await copy(page).click();
    assert.equal(await page.locator('#signal-code').evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd)), signalGuides.iphone.code);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.id === 'signal-open');
    assert.equal(await page.evaluate(() => window.modelRequests), 0);
    assert.deepEqual(requests, []);
  });

  test(engine + ' : 26 fiches, précautions et replis hors ligne après fermeture du serveur', async t => {
    const {page, context, url, stopServer} = await openApp(t, browsers[engine], profile);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await stopServer();
    if (engine === 'Chromium') await context.setOffline(true);
    assert.equal(await page.evaluate(() => fetch('./temoin-signal').then(() => true, () => false)), false);
    const tab = await context.newPage();
    assert.ok((await tab.goto(url)).fromServiceWorker());
    await trigger(tab).click();
    for (const [id, guide] of Object.entries(signalGuides)) await checkDeviceCard(tab, id, guide);
    await chooser(tab).selectOption('sonim');
    assert.match(await tab.locator('#signal-scope').innerText(), /TELUS.*Rogers/);
    assert.match(await tab.locator('#signal-steps').innerText(), /cellulaire/);
    await tab.getByText('Sources de la procédure').click();
    assert.equal(await tab.locator('#signal-sources a:visible').count(), 2);
  });

  test(engine + ' : ordinateur tactile étroit et navigateur non identifié gardent le choix manuel', async t => {
    const {page} = await openApp(t, browsers[engine], {viewport:{width:320, height:568}, hasTouch:true,
      userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}, () => {
      Object.defineProperty(navigator, 'userAgentData', {value:undefined});
    });
    await trigger(page).click();
    assert.equal(await page.locator('#signal-device').innerText(), 'Suivez ces étapes sur votre téléphone');
    assert.equal(await chooser(page).inputValue(), '');
    assert.equal(await chooser(page).evaluate(el => el.size), 1);
    await page.locator('#signal-close').click();
    await page.evaluate(() => Object.defineProperty(navigator, 'userAgent', {value:'Mozilla/5.0'}));
    await trigger(page).click();
    assert.match(await page.locator('#signal-device').innerText(), /ne précise pas le téléphone/);
    assert.equal(await chooser(page).inputValue(), '');
    assert.equal(await copy(page).isVisible(), false);
    await chooser(page).selectOption('unknown');
    assert.match(await page.locator('#signal-method').innerText(), /signal cellulaire/);
  });
}

test('Chromium Pixel 7 : copie et collage du code exact en ligne et hors ligne, puis sélection manuelle sur refus', async t => {
  const {page, context, url, stopServer} = await openApp(t, browsers.Chromium, android, simulateAndroidHints);
  const search = page.locator('#search'), code = page.locator('#signal-code');
  const expected = '*#*#4636#*#*';
  const requests = external(page, url);
  const permissionScope = {origin:new URL(url).origin};
  await context.grantPermissions(['clipboard-write'], permissionScope);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  for (const online of [true, false]) {
    if (!online) {
      await stopServer();
      await context.setOffline(true);
      assert.equal(await page.evaluate(() => fetch('./temoin-pixel').then(() => true, () => false)), false);
      assert.ok((await page.reload()).fromServiceWorker());
    }

    // Écrase l’ancienne valeur du presse-papier de Chromium headless à chaque essai.
    const marker = online ? '3550' : 'n78';
    await search.fill(marker);
    await search.press('ControlOrMeta+a');
    await search.press('ControlOrMeta+c');
    await search.fill('');
    await search.press('ControlOrMeta+v');
    await page.waitForFunction(value => document.querySelector('#search').value === value, marker, {timeout:5000});

    await trigger(page).click();
    await page.getByText(/Le navigateur indique « Pixel 7 »/).waitFor();
    assert.equal(await chooser(page).inputValue(), 'pixel');
    assert.match(await page.locator('#signal-steps').innerText(), /Paramètres → À propos du téléphone → État de la carte SIM/);
    assert.match(await page.locator('#signal-code-help').innerText(), /dernier \*.*à la main.*pas sur Appeler.*sans modifier aucun réglage/);
    assert.equal(await page.locator('#signal-limit').innerText(), expectedGuidance.pixel);
    assert.equal(await code.inputValue(), expected);
    await copy(page).click();
    await page.getByText('Code copié.', {exact:true}).waitFor({timeout:5000});
    if (!online) await capture(page, 'signal-Pixel-copie-hors-ligne');
    await page.locator('#signal-close').click();
    // Geste de collage natif dans un champ local. Le test ne remplace pas l’API de copie.
    await search.fill('');
    await search.press('ControlOrMeta+v');
    await page.waitForFunction(value => document.querySelector('#search').value === value, expected, {timeout:5000});
    assert.equal(page.url(), url);
  }
  await context.clearPermissions();
  await context.grantPermissions([], permissionScope);
  assert.equal(await page.evaluate(async () => (await navigator.permissions.query({name:'clipboard-write'})).state), 'denied');
  await trigger(page).click();
  await page.getByText(/Le navigateur indique « Pixel 7 »/).waitFor();
  await copy(page).click();
  await page.getByText(/Code sélectionné/).waitFor();
  assert.deepEqual(await code.evaluate(el => [el === document.activeElement, el.value.slice(el.selectionStart, el.selectionEnd)]), [true, expected]);
  await page.getByText('Sources de la procédure').click();
  const receiver = page.getByRole('link', {name:'AOSP Settings · TestingSettingsBroadcastReceiver'});
  assert.ok(await receiver.isVisible());
  assert.match(await receiver.getAttribute('href'), /^https:\/\/android\.googlesource\.com\/platform\/packages\/apps\/Settings\/.+\/TestingSettingsBroadcastReceiver\.java$/);
  assert.ok(await page.getByRole('link', {name:'Google Pixel · accès à l’état SIM'}).isVisible());
  assert.equal(context.pages().length, 1);
  assert.deepEqual(requests, []);
});

test('Chromium : modèle masqué, refus, indications contradictoires et priorité au choix manuel tardif', async t => {
  const {page} = await openApp(t, browsers.Chromium, {...android, userAgent:android.userAgent.replace('Pixel 7', 'K')});
  await page.evaluate(() => {
    window.behavior = 'deny';
    Object.defineProperty(navigator, 'userAgentData', {configurable:true, value:{
      platform:'Android', mobile:true, getHighEntropyValues() {
        if (window.behavior === 'deny') return Promise.reject(new Error('Modèle masqué'));
        if (window.behavior === 'conflict') return Promise.resolve({platform:'iOS', mobile:true, model:'iPhone 15'});
        return new Promise(resolve => { window.answerModel = resolve; });
      }
    }});
  });
  await trigger(page).click();
  assert.equal(await chooser(page).inputValue(), 'android');
  assert.match(await page.locator('#signal-device').innerText(), /ne précise pas le modèle/);
  await page.locator('#signal-close').click();
  await page.evaluate(() => { window.behavior = 'conflict'; });
  await trigger(page).click();
  await page.getByText(/indications du navigateur se contredisent/).waitFor();
  assert.equal(await chooser(page).inputValue(), '');
  await page.locator('#signal-close').click();
  await page.evaluate(() => { window.behavior = 'delay'; });
  await trigger(page).click();
  await chooser(page).selectOption('sony');
  await page.evaluate(() => window.answerModel({platform:'Android', mobile:true, model:'Pixel 10'}));
  assert.equal(await chooser(page).inputValue(), 'sony');
  assert.match(await page.locator('#signal-scope').innerText(), /Xperia/);
});
