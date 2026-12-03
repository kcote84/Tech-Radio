'use strict';

(() => {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const wrap = degrees => ((degrees % 360) + 360) % 360;
  const asDegree = degrees => wrap(Math.round(degrees));
  const cardinal = degrees => directions[Math.round(degrees / 45) % 8];
  const shortestTurn = (heading, target) => wrap(target - heading + 180) - 180;
  const parseAzimuth = value => /^\d{1,3}$/.test(value) && Number(value) < 360 ? Number(value) : null;

  function readHeading(event, screenAngle = 0) {
    const magnetic = event.webkitCompassHeading;
    if (Number.isFinite(magnetic)) {
      const accuracy = event.webkitCompassAccuracy;
      if (magnetic < 0 || magnetic > 360 || (accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0))) return null;
      return { degrees: asDegree(magnetic + screenAngle), source: 'Nord magnétique', accuracy };
    }
    const { alpha, beta, gamma } = event;
    if (event.absolute !== true || !Number.isFinite(alpha) || alpha < 0 || alpha > 360) return null;

    // Projection horizontale du bord supérieur de l’écran après rotation Z-X-Y (W3C).
    // Certains navigateurs ne donnent que alpha. Dans ce cas, le téléphone se tient à plat.
    const rad = Math.PI / 180;
    const b = Number.isFinite(beta) ? beta * rad : 0;
    const g = Number.isFinite(gamma) ? gamma * rad : 0;
    const s = screenAngle * rad;
    const east = Math.cos(g) * Math.sin(s);
    const north = Math.cos(b) * Math.cos(s) + Math.sin(b) * Math.sin(g) * Math.sin(s);
    if (Math.hypot(east, north) < 0.1) return null;
    return { degrees: asDegree(Math.atan2(east, north) / rad - alpha), source: 'Référence du nord non confirmée' };
  }

  if (typeof module !== 'undefined') module.exports = { readHeading, cardinal, shortestTurn, parseAzimuth };
  if (typeof document === 'undefined') return;

  const by = id => document.getElementById(id);
  const activate = by('compass-activate');
  const manual = by('compass-manual');
  const manualInput = by('manual-heading');
  const target = by('target-heading');
  const needle = by('compass-needle');
  const status = by('compass-status');
  let mode = 'idle';
  let heading = null;
  let attempt = 0;
  let timeout;

  function updateDelta() {
    const azimuth = parseAzimuth(target.value);
    let message = '';
    if (azimuth === null && (target.value || target.validity.badInput)) {
      message = 'Entre une cible entière de 0 à 359°.';
    } else if (azimuth !== null && heading !== null) {
      const turn = shortestTurn(heading, azimuth);
      if (turn === 0) message = 'Cible alignée · 0°';
      else if (Math.abs(turn) === 180) message = 'Demi-tour · 180°';
      else message = Math.abs(turn) + '° à ' + (turn > 0 ? 'droite' : 'gauche');
    }
    if (by('compass-delta').textContent !== message) by('compass-delta').textContent = message;
  }

  function showHeading(value, source) {
    if (value === null || source === 'Saisie manuelle') by('compass-accuracy').hidden = true;
    if (heading !== value) {
      heading = value;
      needle.hidden = value === null;
      if (value !== null) needle.style.transform = 'rotate(' + value + 'deg)';
      by('compass-reading').textContent = value === null ? '—' : value + '° · ' + cardinal(value);
      updateDelta();
    }
    if (by('compass-source').textContent !== source) by('compass-source').textContent = source;
  }

  function setStatus(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  function unavailable() {
    showHeading(null, 'Cap indisponible');
    setStatus('Aucun cap absolu exploitable. Garde le téléphone à plat, éloigne-le du métal ou utilise le mode manuel.');
  }

  function onOrientation(event) {
    if (mode !== 'live') return;
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
    const reading = readHeading(event, angle);
    if (!reading) {
      // Un événement relatif peut alterner avec des événements absolus valides.
      if (event.absolute === true || Number.isFinite(event.webkitCompassHeading)) unavailable();
      return;
    }
    showHeading(reading.degrees, reading.source);
    const accuracy = reading.accuracy;
    const precision = by('compass-accuracy');
    precision.hidden = !Number.isFinite(accuracy);
    if (!precision.hidden) {
      const message = 'Précision du capteur ±' + Math.round(accuracy) + '°';
      if (precision.textContent !== message) precision.textContent = message;
    }
    setStatus(Number.isFinite(accuracy) && accuracy >= 45
      ? 'Cap peu précis. Éloigne-toi du métal et reprends la mesure.' : '');
    clearTimeout(timeout);
    timeout = setTimeout(unavailable, 5000);
  }

  function setMode(next) {
    attempt++;
    clearTimeout(timeout);
    window.removeEventListener('deviceorientationabsolute', onOrientation);
    window.removeEventListener('deviceorientation', onOrientation);
    mode = next;
    const isManual = mode === 'manual';
    by('manual-entry').hidden = !isManual;
    manual.setAttribute('aria-pressed', String(isManual));
    activate.textContent = mode === 'live' || mode === 'pending' ? 'Désactiver' : 'Activer';
    const source = isManual ? 'Saisie manuelle' : mode === 'pending' ? 'En attente du capteur' : 'Capteur inactif';
    showHeading(isManual ? parseAzimuth(manualInput.value) : null, source);
    setStatus('');
  }

  activate.addEventListener('click', async () => {
    if (mode === 'live' || mode === 'pending') {
      setMode('idle');
      return;
    }
    setMode('pending');
    const current = attempt;
    const orientation = window.DeviceOrientationEvent;
    if (!window.isSecureContext || !orientation) {
      setMode('idle');
      setStatus('Capteur inaccessible dans ce navigateur. Le mode manuel est disponible.');
      return;
    }
    try {
      if (typeof orientation.requestPermission === 'function') {
        // L’appel doit partir directement du geste. true demande aussi la référence absolue.
        const result = await orientation.requestPermission(true);
        if (current !== attempt) return;
        if (result !== 'granted') {
          setMode('idle');
          setStatus('Permission refusée. Le mode manuel est disponible.');
          return;
        }
      }
      mode = 'live';
      setStatus('En attente d’un cap absolu…');
      window.addEventListener('deviceorientationabsolute', onOrientation);
      window.addEventListener('deviceorientation', onOrientation);
      timeout = setTimeout(unavailable, 5000);
    } catch {
      if (current !== attempt) return;
      setMode('idle');
      setStatus('Accès au capteur impossible. Le mode manuel est disponible.');
    }
  });

  manual.addEventListener('click', () => {
    setMode(mode === 'manual' ? 'idle' : 'manual');
    if (mode === 'manual') manualInput.focus();
  });
  manualInput.addEventListener('input', () => {
    if (mode !== 'manual') return;
    const value = parseAzimuth(manualInput.value);
    showHeading(value, 'Saisie manuelle');
    setStatus(value === null && (manualInput.value || manualInput.validity.badInput) ? 'Entre un cap entier de 0 à 359°.' : '');
  });
  target.addEventListener('input', updateDelta);

  function stopLive() {
    if (mode === 'pending' || mode === 'live') setMode('idle');
  }
  document.querySelector('nav').addEventListener('click', () => { if (by('compass').hidden) stopLive(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopLive(); });
  window.addEventListener('pagehide', stopLive);
})();
