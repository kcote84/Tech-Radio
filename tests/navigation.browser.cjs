const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {chromium, webkit} = require('playwright-core');
const {openApp, android, iphone} = require('./site.cjs');

const engines = {};
before(async () => {
  engines.Chromium = await chromium.launch();
  engines.WebKit = await webkit.launch();
});
after(() => Promise.all(Object.values(engines).map(browser => browser.close())));

async function capture(page, filename) {
  if (!process.env.RADIO_TERRAIN_CAPTURES) return;
  // Laisser disparaître le halo transitoire du dernier toucher sur les captures.
  await delay(350);
  await page.screenshot({path:path.join(process.env.RADIO_TERRAIN_CAPTURES, filename + '.png'), scale:'css'});
}

function viewport() {
  const menu = document.getElementById('nav-items'), rect = menu.getBoundingClientRect();
  const back = document.getElementById('nav-back'), forward = document.getElementById('nav-forward');
  const left = rect.left + back.offsetWidth, right = rect.right - forward.offsetWidth;
  const entries = Array.from(menu.querySelectorAll('button'), button => {
    const box = button.getBoundingClientRect();
    return {left:box.left, top:box.top, width:box.width, height:box.height, visible:Math.max(0, Math.min(right, box.right) - Math.max(left, box.left))};
  });
  return {entries, width:document.documentElement.scrollWidth, start:back.hidden, end:forward.hidden};
}

async function swipeLeft(page, context, box) {
  const session = await context.newCDPSession(page);
  try {
    const x = box.x + box.width - 60, y = box.y + box.height / 2;
    const touch = (type, x) => session.send('Input.dispatchTouchEvent', {type, touchPoints:x === undefined ? [] : [{x, y}]});
    await touch('touchStart', x);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', x - (box.width - 85) * i / 8);
      await delay(18);
    }
    // Lever le doigt à l’arrêt pour tester le glissement séparément de l’inertie.
    await delay(200);
    await touch('touchEnd');
  } finally {
    await session.detach();
  }
}

async function menuAtRest(menu) {
  await menu.evaluate(el => new Promise(resolve => {
    let previous = el.scrollLeft, still = 0;
    function frame() {
      still = el.scrollLeft === previous ? still + 1 : 0;
      previous = el.scrollLeft;
      if (still >= 4) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }));
}

async function checkStatus(status, expected, clipped) {
  assert.equal(await status.textContent(), expected);
  assert.equal(await status.getAttribute('role'), 'status');
  const hiddenFromSight = await status.evaluate(el => {
    const style = getComputedStyle(el), rect = el.getBoundingClientRect();
    return style.clipPath === 'inset(50%)' && rect.width <= 1 && rect.height <= 1 && style.position === 'absolute';
  });
  assert.equal(hiddenFromSight, clipped);
  assert.ok((await status.ariaSnapshot()).includes(expected));
  if (!clipped) assert.ok((await status.boundingBox()).height > 12);
}

for (const [engine, phone] of [['Chromium', android], ['WebKit', iphone]]) {
  for (const width of [320, 390, 1024]) {
    const mobile = width < 500;
    test(engine + ' : menu principal à ' + width + ' px, indices, focus et destinations', async t => {
      const size = {width, height:width === 320 ? 568 : mobile ? 844 : 768};
      const {page, context, url} = await openApp(t, engines[engine], {...(mobile ? phone : {}), viewport:size, reducedMotion:'reduce'});
      const menu = page.locator('#nav-items'), entries = menu.getByRole('button');
      const back = page.locator('#nav-back'), forward = page.locator('#nav-forward');
      const shortcut = page.locator('#glossary-open');
      const calculator = menu.getByRole('button', {name:'Calculs', exact:true});
      assert.deepEqual(await entries.allTextContents(), ['Bandes', 'Boussole', 'Voir mon signal', 'Lexique et normes', 'Calculs']);
      assert.equal(await page.locator('[aria-haspopup="dialog"][aria-controls="glossary"], [aria-haspopup="dialog"][aria-controls="signal-guide"]').count(), 2);
      assert.equal(await page.locator('#bands #signal-open, #bands #glossary-open').count(), 0);
      const initial = await page.evaluate(viewport);
      assert.equal(initial.width, width);
      assert.equal(new Set(initial.entries.map(item => item.top)).size, 1);
      assert.ok(initial.entries.every(item => item.height >= 44));
      assert.equal(initial.start, true);
      assert.equal(initial.end, !mobile);
      if (mobile) {
        const signal = initial.entries[2];
        assert.ok(signal.visible >= 20 && initial.entries[4].visible === 0);
        assert.ok((await forward.boundingBox()).width >= 44);
      } else {
        assert.ok(initial.entries.every(item => item.visible === item.width));
      }
      await capture(page, engine + '-menu-' + width);
      if (mobile) {
        const signal = initial.entries[2];
        await page.touchscreen.tap(signal.left + signal.visible / 2, signal.top + signal.height / 2);
        assert.ok(await page.locator('#signal-guide').evaluate(el => el.matches(':modal')));
        await page.keyboard.press('Escape');
        await entries.first().focus();
        await entries.nth(1).tap();
        assert.equal(await page.locator('[data-tab][aria-pressed=true]').innerText(), 'Boussole');
        await entries.first().tap();
        for (let i = 0; i < 3 && await forward.isVisible(); i++) {
          await forward.tap();
          await menuAtRest(menu);
        }
        await forward.waitFor({state:'hidden'});
        assert.ok(await back.isVisible());
        assert.equal(await page.locator('dialog[open]').count(), 0);
        const end = await page.evaluate(viewport);
        assert.ok([...initial.entries, ...end.entries].some(item => item.visible >= 20 && item.visible <= item.width * .8));
        assert.equal(end.entries[4].visible, end.entries[4].width);
        await capture(page, engine + '-menu-fin-' + width);
        await calculator.tap();
        assert.ok(await page.locator('#tools').isVisible());
        await back.tap();
        await forward.waitFor();
        await entries.first().focus();
        await entries.first().tap();
        await menuAtRest(menu);
        if (engine === 'Chromium') {
          await swipeLeft(page, context, await menu.boundingBox());
          await page.waitForFunction(() => document.getElementById('nav-items').scrollLeft > 40);
        } else {
          // WebKit mobile de Playwright fournit le toucher simple. Le même moteur reçoit
          // un geste horizontal de pavé tactile à la même largeur dans un contexte bureau.
          const trackpad = await engines.WebKit.newContext({viewport:size});
          try {
            const padPage = await trackpad.newPage();
            await padPage.goto(url);
            const box = await padPage.locator('#nav-items').boundingBox();
            await padPage.mouse.move(box.x + 110, box.y + box.height / 2);
            await padPage.mouse.wheel(190, 0);
            await padPage.waitForFunction(() => document.getElementById('nav-items').scrollLeft > 40);
            assert.equal(await padPage.locator('[data-tab][aria-pressed=true]').innerText(), 'Bandes');
            assert.equal(await padPage.locator('dialog[open]').count(), 0);
          } finally {
            await trackpad.close();
          }
          await forward.tap();
        }
        await back.waitFor();
        await menuAtRest(menu);
        assert.equal(await page.locator('[data-tab][aria-pressed=true]').innerText(), 'Bandes');
        assert.equal(await page.locator('dialog[open]').count(), 0);
        if (engine === 'Chromium') await capture(page, engine + '-balayage-' + width);
      }
      await page.locator('#install-button').focus();
      await page.keyboard.press('Tab');
      if (await back.evaluate(el => el === document.activeElement)) await page.keyboard.press('Tab');
      for (let i = 0; i < 5; i++) {
        if (i) await page.keyboard.press('Tab');
        assert.ok(await entries.nth(i).evaluate(el => el === document.activeElement));
        await menuAtRest(menu);
        const {entries:boxes} = await page.evaluate(viewport);
        assert.ok(boxes[i].visible >= boxes[i].width - 1, 'Titre entièrement visible au focus ' + i);
      }
      await page.keyboard.press('Enter');
      assert.equal(await calculator.getAttribute('aria-pressed'), 'true');
      assert.ok(await page.locator('#tools').isVisible());
      await page.locator('#first').fill('-95');
      await page.locator('#second').fill('-85');
      assert.equal(await page.locator('#delta').innerText(), '+10 dB : niveau en hausse.');
      await calculator.focus();
      await page.keyboard.press('Shift+Tab');
      assert.ok(await shortcut.evaluate(el => el === document.activeElement));
      await page.evaluate(() => {
        window.searchFocusEvents = 0;
        document.getElementById('glossary-search').addEventListener('focus', () => window.searchFocusEvents++);
      });
      if (mobile) await shortcut.tap();
      else await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'glossary-title');
      assert.equal(await page.evaluate(() => window.searchFocusEvents), 0);
      const check = page.getByRole('checkbox', {name:'Repères chiffrés', exact:true});
      const label = page.locator('label[for="glossary-benchmarks"]');
      const box = await check.boundingBox(), text = await label.locator('span').boundingBox();
      assert.ok(box.width >= 20 && box.x + box.width <= text.x);
      assert.ok((await label.boundingBox()).height >= 44);
      assert.equal(await check.isChecked(), false);
      assert.doesNotMatch(await check.ariaSnapshot(), /\[checked\]/);
      await capture(page, engine + '-lexique-' + width);
      if (mobile) await label.locator('span').tap();
      else await label.locator('span').click();
      assert.ok(await check.isChecked());
      assert.match(await check.ariaSnapshot(), /\[checked\]/);
      assert.equal(await page.locator('#glossary-results article').count(), 10);
      await capture(page, engine + '-case-' + width);
      if (mobile) await check.tap();
      else await check.click();
      assert.equal(await check.isChecked(), false);
      assert.equal(await page.locator('#glossary-results article').count(), 40);
      const query = page.locator('#glossary-search');
      if (mobile) await query.tap();
      else await query.click();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'glossary-search');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement.id === 'glossary-open');
    });
  }

  test(engine + ' : chevrons sur ordinateur, focus en bout de menu et accès à Calculs', async t => {
    const {page} = await openApp(t, engines[engine], {viewport:{width:1024, height:768}});
    const menu = page.locator('#nav-items'), back = page.locator('#nav-back'), forward = page.locator('#nav-forward');
    const bands = menu.getByRole('button', {name:'Bandes'}), calculator = menu.getByRole('button', {name:'Calculs'});
    assert.ok(await back.isHidden() && await forward.isHidden());
    await page.setViewportSize({width:520, height:768});
    await forward.waitFor();
    assert.ok(await back.isHidden());
    await forward.focus();
    await page.keyboard.press('Space');
    await forward.waitFor({state:'hidden'});
    assert.ok(await calculator.evaluate(el => el === document.activeElement));
    assert.equal(await bands.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('#tools').isVisible());
    await back.focus();
    await page.keyboard.press('Enter');
    await back.waitFor({state:'hidden'});
    assert.ok(await bands.evaluate(el => el === document.activeElement));
    assert.equal(await calculator.getAttribute('aria-pressed'), 'true');
    await forward.click();
    await forward.waitFor({state:'hidden'});
    await back.click();
    await back.waitFor({state:'hidden'});
    await page.setViewportSize({width:1024, height:768});
    await forward.waitFor({state:'hidden'});
    assert.ok(await back.isHidden());
    const {entries, width} = await page.evaluate(viewport);
    assert.equal(width, 1024);
    assert.ok(entries.every(item => item.visible === item.width));
  });

  test(engine + ' : hors ligne, trois onglets, deux panneaux, compteurs et case après filtres', async t => {
    const {page, context, url, stopServer} = await openApp(t, engines[engine], phone);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await stopServer();
    if (engine === 'Chromium') await context.setOffline(true);
    const offline = await context.newPage();
    assert.ok((await offline.goto(url)).fromServiceWorker());
    assert.equal(await offline.evaluate(() => fetch('./temoin-absent').then(() => true, () => false)), false);
    const bands = offline.locator('#count'), search = offline.locator('#search');
    await checkStatus(bands, '30 bandes', true);
    await search.fill('3550');
    await checkStatus(bands, '4 bandes', true);
    await offline.getByRole('button', {name:'5G NR'}).click();
    await checkStatus(bands, '3 bandes', true);
    await search.fill('xyz');
    await checkStatus(bands, 'Aucune bande de cette sélection ne correspond. Essaie n78, B66 ou 3550 MHz.', false);
    await search.fill('');
    await offline.getByRole('button', {name:'Toutes', exact:true}).click();
    await checkStatus(bands, '30 bandes', true);
    for (const tab of ['Bandes', 'Boussole', 'Calculs']) {
      await offline.getByRole('button', {name:tab, exact:true}).click();
      if (tab === 'Calculs') {
        await offline.locator('#first').fill('-85');
        await offline.locator('#second').fill('-95');
        assert.equal(await offline.locator('#delta').innerText(), '-10 dB : niveau en baisse.');
      }
      for (const [id, dialog] of [['signal-open', 'signal-guide'], ['glossary-open', 'glossary']]) {
        await offline.locator('#' + id).focus();
        await offline.keyboard.press('Enter');
        const panel = offline.locator('#' + dialog);
        assert.ok(await panel.evaluate(el => el.matches(':modal')));
        if (dialog === 'glossary') assert.equal(await offline.evaluate(() => document.activeElement.id), 'glossary-title');
        // Le focus natif peut revenir au raccourci avant l’événement close du panneau.
        await Promise.all([
          panel.evaluate(el => new Promise(resolve => el.addEventListener('close', () => resolve(), {once:true}))),
          panel.getByRole('button', {name:'Fermer', exact:true}).click()
        ]);
        await offline.waitForFunction(id => document.activeElement.id === id, id);
        assert.equal(await offline.locator('[data-tab][aria-pressed=true]').innerText(), tab);
      }
    }
    await offline.locator('#glossary-open').click();
    const check = offline.getByRole('checkbox', {name:'Repères chiffrés'});
    const status = offline.locator('#glossary-count'), cat = offline.locator('#glossary-category'), query = offline.locator('#glossary-search');
    await checkStatus(status, '40 entrées', true);
    await cat.selectOption('Mesures du signal');
    await query.fill('RTWP');
    await checkStatus(status, '1 entrée', true);
    await check.focus();
    await offline.keyboard.press('Space');
    await cat.selectOption('Pas de seuil universel');
    await checkStatus(status, '1 repère', true);
    assert.match(await offline.locator('#glossary-results table').innerText(), /−105 dBm/);
    await query.fill('xyz');
    await checkStatus(status, 'Aucun résultat. Essaie un autre terme ou une autre catégorie.', false);
    await query.fill('');
    await cat.selectOption('');
    assert.ok(await check.isChecked());
    await checkStatus(status, '10 repères', true);
    await check.uncheck();
    assert.equal(await cat.inputValue(), 'Mesures du signal');
    await checkStatus(status, '5 entrées', true);
    await cat.selectOption('');
    await checkStatus(status, '40 entrées', true);
    await check.check();
    assert.equal(await cat.inputValue(), '');
    await checkStatus(status, '10 repères', true);
  });
}
