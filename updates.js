'use strict';

(() => {
  if (!('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  const scope = new URL('./', document.baseURI).href;
  const workerURL = new URL('sw.js', scope).href;
  const pageVersion = new URL(document.currentScript.src).searchParams.get('v');
  const storageKey = 'radio-terrain:update:' + scope;
  const displayMode = window.matchMedia('(display-mode: standalone)');
  const standalone = () => displayMode.matches || navigator.standalone === true;
  const by = id => document.getElementById(id);
  const inputIds = ['search', 'first', 'second', 'manual-heading', 'target-heading'];
  const bands = () => Array.from(document.querySelectorAll('#results details'));
  const bandId = row => row.querySelector('.band').textContent;
  let hadController = !!workers.controller;
  let firstClaim;
  let attemptedVersion;
  let reloading = false;

  function captureView() {
    const active = document.activeElement;
    return {
      fields: Object.fromEntries(inputIds.map(id => [id, by(id).value])),
      filter: document.querySelector('[data-filter][aria-pressed="true"]').dataset.filter,
      tab: document.querySelector('[data-tab][aria-pressed="true"]').dataset.tab,
      openBands: bands().filter(row => row.open).map(bandId),
      manual: by('compass-manual').getAttribute('aria-pressed') === 'true',
      info: by('band-info').open,
      signal: by('signal-guide').open ? {
        manual: by('signal-family').dataset.manual, sources: by('signal-sources').open, reading: by('signal-reading').open, scroll: by('signal-guide').scrollTop
      } : null,
      glossary: by('glossary').open ? {
        benchmarks: by('glossary-benchmarks').checked,
        sources: Array.from(by('glossary-results').querySelectorAll('details[open]'), item => item.id),
        query: by('glossary-search').value, category: by('glossary-category').value, scroll: by('glossary-results').scrollTop
      } : null,
      focus: active.id,
      focusedBand: active.matches('#results summary') ? bandId(active.parentElement) : null,
      selection: typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd, active.selectionDirection] : null,
      scrollY: window.scrollY
    };
  }

  function restoreView(view) {
    for (const id of inputIds) {
      if (typeof view.fields[id] === 'string') {
        by(id).value = view.fields[id];
        by(id).dispatchEvent(new Event('input'));
      }
    }
    for (const button of document.querySelectorAll('[data-filter], [data-tab]')) {
      if (button.dataset.filter === view.filter || button.dataset.tab === view.tab) button.click();
    }
    const rows = bands();
    for (const row of rows) row.open = view.openBands.includes(bandId(row));
    if (view.manual) by('compass-manual').click();
    if (view.info && !by('bands').hidden) by('band-info').showModal();
    if (view.signal) {
      by('signal-guide').dispatchEvent(new CustomEvent('radio-terrain:restore-guide', {detail: view.signal}));
    }
    if (view.glossary) {
      const mode = by('glossary-benchmarks');
      mode.checked = view.glossary.benchmarks === true;
      mode.dispatchEvent(new Event('change'));
      by('glossary-search').value = view.glossary.query;
      by('glossary-category').value = view.glossary.category;
      by('glossary-open').click();
      for (const details of by('glossary-results').querySelectorAll('details')) {
        details.open = view.glossary.sources?.includes(details.id) === true;
      }
      by('glossary-results').scrollTop = view.glossary.scroll;
    }
    const focused = view.glossary && view.focus === 'glossary-search' ? by('glossary-title') :
      by(view.focus) || rows.find(row => bandId(row) === view.focusedBand)?.querySelector('summary');
    if (focused) {
      focused.focus({preventScroll: true});
      if (view.selection && typeof focused.selectionStart === 'number') focused.setSelectionRange(...view.selection);
    } else if (!by('band-info').open && !by('signal-guide').open && !by('glossary').open) {
      document.activeElement.blur();
    }
    window.scrollTo(0, view.scrollY);
  }

  // Une seule transmission par fenêtre. Un ancien HTML resservi ne doit pas boucler.
  function restoreAfterUpdate() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (!saved || typeof saved.to !== 'string') return;
      if (saved.to !== pageVersion) attemptedVersion = saved.to;
      try {
        // Une seconde livraison peut avoir remplacé la cible pendant la navigation.
        if (saved.view) restoreView(saved.view);
      } finally {
        if (attemptedVersion) sessionStorage.setItem(storageKey, JSON.stringify({to: attemptedVersion}));
        else sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Le stockage de session peut être indisponible dans ce navigateur.
    }
  }

  function applyUpdate(event) {
    const controller = workers.controller;
    const message = event.data;
    if (!standalone() || reloading || !controller || controller === firstClaim ||
        event.source !== controller || controller.scriptURL !== workerURL || message?.type !== 'radio-terrain:version') return;
    const version = message.version;
    if (typeof version !== 'string' || !pageVersion || version === pageVersion || version === attemptedVersion) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({to: version, view: captureView()}));
    } catch {
      // Garder la saisie affichée si elle ne peut pas être transmise à la nouvelle page.
      return;
    }
    reloading = true;
    window.location.reload();
  }

  function syncController() {
    const controller = workers.controller;
    if (controller?.scriptURL !== workerURL) return;
    by('offline').textContent = 'Prêt hors ligne';
    if (!hadController) firstClaim = controller;
    hadController = true;
    if (controller !== firstClaim && standalone()) {
      try {
        controller.postMessage('radio-terrain:get-version');
      } catch {
        // Un autre worker a pu prendre le contrôle. controllerchange le consultera.
      }
    }
  }

  function waitForInstall(worker) {
    return new Promise(resolve => {
      function settled() {
        if (worker.state === 'installing') return;
        worker.removeEventListener('statechange', settled);
        resolve();
      }
      worker.addEventListener('statechange', settled);
      settled();
    });
  }

  let checking = false;
  let retryRequested = false;
  async function checkForUpdates() {
    if (checking) {
      retryRequested = true;
      return;
    }
    checking = true;
    do {
      retryRequested = false;
      try {
        const registration = await workers.register('./sw.js', {updateViaCache: 'none'});
        if (registration.active) {
          if (registration.installing) await waitForInstall(registration.installing);
          await registration.update();
        }
      } catch {
        // Une prochaine ouverture, reprise ou reconnexion relancera le contrôle.
      }
    } while (retryRequested);
    checking = false;
  }

  function resume() {
    syncController();
    checkForUpdates();
  }
  restoreAfterUpdate();
  workers.addEventListener('message', applyUpdate);
  workers.addEventListener('controllerchange', syncController);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  window.addEventListener('pageshow', event => { if (event.persisted) resume(); });
  window.addEventListener('online', resume);
  resume();
})();
