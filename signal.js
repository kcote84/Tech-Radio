'use strict';

// Un préfixe de marque explicite suffit pour proposer une famille. Une référence
// ambiguë (p. ex. CPH…) reste une référence, sans traduction en modèle commercial.
const signalFamilies = [
  ['pixel', /^(?:Google\s+)?Pixel\b/i], ['galaxy', /^(?:Samsung(?:\s+Galaxy)?\b|Galaxy\b|SM-(?=[AGFSMNJ]\d))/i],
  ['motorola', /^(?:Motorola(?:\s+moto)?|moto)\b/i], ['sony', /^(?:Sony\s+)?Xperia\b/i],
  ['oneplus', /^OnePlus\b/i], ['oppo', /^OPPO\b/i], ['sharp', /^(?:Sharp\s+)?AQUOS\b/i],
  ['xiaomi', /^(?:Xiaomi|Redmi|POCO)\b/i], ['realme', /^realme\b/i],
  ['alcatel', /^Alcatel\b/i], ['asus', /^(?:ASUS(?:\s+ZenFone)?|ZenFone)\b/i],
  ['blackberry', /^BlackBerry\b/i], ['htc', /^HTC\b/i], ['huawei', /^Huawei\b/i],
  ['kyocera', /^(?:Kyocera(?:\s+DuraForce)?|DuraForce)\b/i], ['lenovo', /^Lenovo\b/i],
  ['lg', /^LG\b/i], ['nokia', /^Nokia\b/i], ['sonim', /^Sonim\b/i], ['tcl', /^TCL\b/i],
  ['zebra', /^Zebra\b/i], ['zte', /^ZTE\b/i]
];

function modelInfo(value) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!/^[a-z0-9][a-z0-9 ,.()+_/-]{1,63}$/i.test(name) ||
      /^(?:unknown|undefined|null|android|mobile|smartphone|phone|model|linux|arm\w*|aarch64)$/i.test(name) ||
      /\b(?:sdk|emulator|generic|simulator|build|tablet|watch)\b/i.test(name)) return {family: '', model: ''};
  for (const [family, pattern] of signalFamilies) {
    const prefix = name.match(pattern);
    if (prefix) return {family, model: name.slice(prefix[0].length).trim() ? name : ''};
  }
  // Un identifiant de matériel inconnu peut être affiché tel quel si le navigateur le donne.
  return {family: '', model: /\d/.test(name) ? name : ''};
}

function detectSignalPhone(ua = '', hints = {}, reportedModel = '') {
  const result = (platform, family = '', model = '', conflict = false) => ({platform, family, model, conflict});
  const ambiguous = () => result('unknown', '', '', true);
  const platform = (hints?.platform || '').toLowerCase();
  const android = /\bAndroid\b/i.test(ua);
  const ios = /\biPhone(?:\d+,\d+)?\b/i.test(ua) && !/\b(?:iPad|iPod)\b/i.test(ua);
  const desktop = /\b(?:Windows NT|Macintosh|CrOS|X11)\b/i.test(ua);
  const mobileUA = /\bMobile\b/i.test(ua);
  const mobile = hints?.mobile;
  if (/\bWindows Phone\b/i.test(ua)) {
    // Certains Lumia contiennent aussi les noms Android et iPhone par compatibilité.
    return (!platform || platform === 'windows') && /\bLumia\b/i.test(ua) ? result('mobile', 'lumia') : ambiguous();
  }
  if ((desktop && (android || ios || platform === 'android' || platform === 'ios' || mobile === true)) ||
      (android && ios) || (android && platform && platform !== 'android') ||
      (ios && platform && platform !== 'ios') || (mobile === false && (ios || (android && mobileUA)))) return ambiguous();
  if (ios) {
    const identifier = ua.match(/\biPhone\d+,\d+\b/i)?.[0];
    const iphoneModel = /^(?:iPhone\d+,\d+|iPhone (?:\d{1,2}|SE|X[RS]?)(?: [a-z\d]+){0,3})$/i;
    if (reportedModel && reportedModel !== 'iPhone' && !iphoneModel.test(reportedModel)) return ambiguous();
    if (identifier && iphoneModel.test(reportedModel) && identifier.toLowerCase() !== reportedModel.toLowerCase()) return ambiguous();
    return result('ios', 'iphone', identifier || (iphoneModel.test(reportedModel) ? reportedModel : ''));
  }
  if (desktop || ['windows', 'macos', 'linux', 'chrome os'].includes(platform)) return result('desktop');
  if (/\b(?:iPad|iPod)\b/i.test(ua)) return result('unknown');
  if (android || platform === 'android') {
    if (mobile === false || (!mobileUA && mobile !== true)) return result('unknown');
    const devicePart = ua.match(/\([^()]*\bAndroid\b((?:[^()]|\([^()]*\))*)\)/i)?.[1] || '';
    const legacy = devicePart.includes(';') ? devicePart.split(/\s+Build\//i)[0].split(';')
      .slice(1).map(part => part.trim()).filter(part => part && part !== 'wv').at(-1) : '';
    if ([legacy, reportedModel].some(value => /\b(?:iPhone(?:\d+,\d+)?|iPad(?:\d+,\d+)?|Lumia|tablet|watch)\b/i.test(value || ''))) return ambiguous();
    const a = modelInfo(legacy), b = modelInfo(reportedModel);
    if ((a.family && b.family && a.family !== b.family) ||
        (a.model && b.model && a.model.toLowerCase() !== b.model.toLowerCase())) return ambiguous();
    return result('android', b.family || a.family || 'android', b.model || a.model);
  }
  if (/\bBB10\b/i.test(ua) && !platform) return result('mobile', 'blackberry');
  return result('unknown');
}

function setupSignalGuide() {
  const by = id => document.getElementById(id);
  const dialog = by('signal-guide'), picker = by('signal-family'), code = by('signal-code');
  const openButton = by('signal-open'), sources = by('signal-sources');
  const genericScopes = new Set(['galaxy', 'android', 'xiaomi', 'unknown']);
  // Ces fiches mêlent une réserve de compatibilité au repli. Garder le repli du catalogue.
  const compatibilityNotices = {
    iphone: 'Les rubriques et la présence du RSRP varient avec iOS, le modem et l’opérateur.',
    pixel: 'Ce menu AOSP dépend du modèle, de la version d’Android, de l’opérateur et du composeur. Google ne garantit pas son accès sur chaque Pixel.',
    motorola: 'Sur un autre modèle moto, le chemin peut différer.',
    xiaomi: 'Le fabricant ou l’opérateur peut désactiver ce menu.'
  };
  const firstChoices = ['iphone', 'galaxy', 'pixel', 'motorola', 'android', 'unknown'];
  const names = Object.keys(signalGuides).filter(id => !firstChoices.includes(id))
    .sort((a, b) => signalGuides[a].name.localeCompare(signalGuides[b].name, 'fr-CA'));
  for (const id of [...firstChoices, ...names]) picker.add(new Option(signalGuides[id].name, id));

  // Cette largeur contrôle uniquement la présentation du sélecteur.
  const wide = matchMedia('(min-width: 720px)');
  const sizePicker = () => { picker.size = wide.matches ? 8 : 1; };
  wide.addEventListener('change', sizePicker);
  sizePicker();
  let identity, manualChoice = null, revision = 0;

  function render() {
    const selected = manualChoice ?? identity.family;
    picker.value = selected;
    const guide = signalGuides[selected] || signalGuides.unknown;
    let context;
    if (identity.platform === 'desktop') context = 'Suivez ces étapes sur votre téléphone';
    else if (manualChoice !== null) context = 'Famille choisie manuellement.';
    else if (identity.conflict) context = 'Les indications du navigateur se contredisent. Choisis ton téléphone.';
    else if (identity.model) context = 'Le navigateur indique « ' + identity.model + ' ».';
    else if (identity.family === 'android') context = 'Téléphone Android. Le navigateur ne précise pas le modèle.';
    else if (identity.family) context = 'Le navigateur indique la famille ' + guide.name + '. Modèle non précisé.';
    else context = 'Le navigateur ne précise pas le téléphone. Choisis sa famille ou « Modèle inconnu ».';
    by('signal-device').textContent = context;
    by('signal-method').textContent = guide.title;
    const scope = by('signal-scope');
    scope.hidden = genericScopes.has(selected || 'unknown');
    scope.textContent = scope.hidden ? '' : guide.scope;
    by('signal-steps').replaceChildren(...guide.steps.map(step => {
      const li = document.createElement('li');
      li.textContent = step;
      return li;
    }));
    by('signal-code-box').hidden = !guide.code;
    by('signal-code-label').textContent = guide.codeLabel || 'Code à saisir dans Téléphone';
    by('signal-copy').setAttribute('aria-label', guide.bandCode ? 'Copier le code de lecture Samsung' : 'Copier le code');
    code.value = guide.code || '';
    by('signal-code-help').textContent = guide.codeHelp || '';
    by('signal-code-help').hidden = !guide.codeHelp;
    by('signal-copy-status').textContent = '';
    const notice = compatibilityNotices[selected];
    by('signal-limit').textContent = notice ? guide.limit.replace(notice + ' ', '') : guide.limit;
    const extra = by('signal-extra');
    extra.replaceChildren();
    if (guide.bandCode) {
      extra.append(by('galaxy-band-template').content.cloneNode(true));
      by('galaxy-band-code').value = guide.bandCode;
    }
    sources.open = false;
    sources.querySelector('ul').replaceChildren(...guide.sources.map(([label, url]) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.textContent = label;
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.append(a);
      return li;
    }));
  }

  async function openGuide(requestModel) {
    const ticket = ++revision;
    const ua = navigator.userAgent, hints = navigator.userAgentData;
    identity = detectSignalPhone(ua, hints);
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
    if (!requestModel || manualChoice !== null || !['ios', 'android'].includes(identity.platform) || !hints?.getHighEntropyValues) return;
    try {
      const answer = await hints.getHighEntropyValues(['model']);
      if (ticket !== revision || !dialog.open || manualChoice !== null || !answer) return;
      const conflict = (answer.platform && hints.platform && answer.platform !== hints.platform) ||
        (typeof answer.mobile === 'boolean' && typeof hints.mobile === 'boolean' && answer.mobile !== hints.mobile);
      if (!conflict && !answer.model) return;
      revision++;
      identity = conflict ? {platform: 'unknown', family: '', model: '', conflict: true}
        : detectSignalPhone(ua, {platform:answer.platform || hints.platform, mobile:answer.mobile ?? hints.mobile}, answer.model);
      render();
    } catch {
      // Le navigateur peut refuser ou omettre le modèle. Le choix manuel reste disponible.
    }
  }
  openButton.addEventListener('click', () => openGuide(true));
  picker.addEventListener('change', () => {
    revision++;
    manualChoice = picker.value;
    picker.dataset.manual = manualChoice;
    render();
  });
  dialog.addEventListener('close', () => {
    revision++;
    openButton.focus({preventScroll: true});
  });
  dialog.addEventListener('radio-terrain:restore-guide', event => {
    const view = event.detail;
    if (Object.hasOwn(signalGuides, view.manual)) {
      manualChoice = view.manual;
      picker.dataset.manual = manualChoice;
    }
    openGuide(false);
    sources.open = !!view.sources;
    by('signal-reading').open = !!view.reading;
    dialog.scrollTop = view.scroll;
  });
  dialog.addEventListener('click', async event => {
    const box = event.target.closest('button[data-copy-code]')?.closest('.signal-code-box');
    if (!box) return;
    const field = box.querySelector('input'), status = box.querySelector('[role=status]');
    const ticket = revision, value = field.value;
    if (!dialog.open || !value) return;
    try {
      await navigator.clipboard.writeText(value);
      if (ticket === revision && dialog.open) status.textContent = 'Code copié.';
    } catch {
      if (ticket !== revision || !dialog.open) return;
      field.focus();
      field.select();
      field.setSelectionRange(0, value.length);
      status.textContent = 'Code sélectionné. Utilise Copier dans le menu de sélection ou le raccourci de ton clavier.';
    }
  });
}

if (typeof document !== 'undefined') setupSignalGuide();
if (typeof module !== 'undefined') module.exports = { detectSignalPhone };
