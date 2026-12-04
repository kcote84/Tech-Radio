'use strict';

(() => {
  const button = document.getElementById('install-button');
  const help = document.getElementById('install-help');
  const title = document.getElementById('install-title');
  const status = document.getElementById('install-status');
  const displayMode = window.matchMedia('(display-mode: standalone)');
  let pendingPrompt = null;
  let installedThisVisit = false;

  function isInstalledHere() {
    return installedThisVisit || displayMode.matches || navigator.standalone === true;
  }

  function closeHelp() {
    help.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }

  function showHelp() {
    const ua = navigator.userAgent;
    const appleMobile = /iPhone|iPad|iPod/i.test(ua)
      || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const platform = appleMobile ? 'ios' : /Android/i.test(ua) ? 'android' : 'other';
    for (const steps of help.querySelectorAll('[data-platform]')) {
      steps.hidden = steps.dataset.platform !== platform;
    }
    help.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    title.focus();
  }

  function syncDisplay() {
    const installed = isInstalledHere();
    const moveFocus = installed && (document.activeElement === button || help.contains(document.activeElement));
    button.hidden = installed;
    status.classList.toggle('badge', installed);
    if (installed) {
      pendingPrompt = null;
      closeHelp();
      status.textContent = 'Installée';
      if (moveFocus) status.focus();
    } else if (status.textContent === 'Installée') {
      status.textContent = '';
    }
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    if (!isInstalledHere() && typeof event.prompt === 'function') pendingPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installedThisVisit = true;
    syncDisplay();
  });
  if (displayMode.addEventListener) displayMode.addEventListener('change', syncDisplay);
  else displayMode.addListener(syncDisplay);
  window.addEventListener('pageshow', syncDisplay);
  syncDisplay();

  button.addEventListener('click', async () => {
    if (isInstalledHere() || button.disabled) return;
    status.textContent = '';
    if (!pendingPrompt) {
      if (help.hidden) showHelp();
      else returnToButton();
      return;
    }

    // Le navigateur accepte une seule demande par événement et exige le geste du clic.
    const invitation = pendingPrompt;
    pendingPrompt = null;
    closeHelp();
    button.disabled = true;
    try {
      const result = await invitation.prompt();
      const choice = await (invitation.userChoice ?? result);
      if (isInstalledHere()) return;
      if (choice?.outcome === 'dismissed') status.textContent = 'Installation annulée.';
      if (choice?.outcome === 'accepted') status.textContent = 'Demande d’installation acceptée.';
    } catch {
      if (!isInstalledHere()) showHelp();
    } finally {
      button.disabled = false;
    }
  });

  function returnToButton() {
    closeHelp();
    button.focus();
  }

  document.getElementById('install-close').addEventListener('click', returnToButton);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !help.hidden && (help.contains(event.target) || event.target === button)) {
      event.preventDefault();
      returnToButton();
    }
  });
})();
