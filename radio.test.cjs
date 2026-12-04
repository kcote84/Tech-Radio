const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { bandRows } = require('./data.js');
const { lookup, frequency, parseMeasurement } = require('./app.js');
const { buildRelease, readAsset } = require('./scripts/release.cjs');
const { readHeading, cardinal, shortestTurn, parseAzimuth } = require('./compass.js');
const { signalGuides } = require('./signal-data.js');
const { detectSignalPhone } = require('./signal.js');

const bandsFor = (query, technique = 'all') => lookup(query, technique, bandRows).map(row => row[0]);

test('30 bandes publiques uniques', () => {
  assert.equal(bandRows.filter(([id]) => id.startsWith('B')).length, 16);
  assert.equal(bandRows.filter(([id]) => id.startsWith('n')).length, 14);
  assert.equal(new Set(bandRows.map(row => row[0])).size, 30);
  assert.doesNotMatch(JSON.stringify(bandRows), /[*#]{2,}\d+[*#]{2,}/);
  for (const [id, name, mode, up, down] of bandRows) {
    assert.ok(name && down[0] < down[1], id);
    assert.ok(['FDD', 'TDD', 'SDL'].includes(mode), id);
    if (mode === 'TDD') assert.deepEqual(up, down, id);
    if (id === 'B29' || mode === 'SDL') assert.equal(up, null, id);
    else assert.ok(up[0] < up[1], id);
    if (mode === 'FDD' && up) assert.ok(up[1] <= down[0] || down[1] <= up[0], id);
  }
});

test('sens de liaison selon les tableaux 3GPP', () => {
  const radio = id => bandRows.find(row => row[0] === id).slice(2, 5);
  assert.deepEqual(radio('B29'), ['FDD', null, [717, 728]]);
  assert.deepEqual(radio('n29'), ['SDL', null, [717, 728]]);
  assert.deepEqual(radio('B66'), ['FDD', [1710, 1780], [2110, 2200]]);
  assert.deepEqual(radio('n78'), ['TDD', [3300, 3800], [3300, 3800]]);
  assert.deepEqual(bandsFor('SDL'), ['B29', 'n29']);
});

test('3550 MHz, bornes inclusives et filtres LTE et NR', () => {
  assert.deepEqual(bandsFor('3550'), ['B48', 'n48', 'n77', 'n78']);
  assert.deepEqual(bandsFor('3550 MHz', 'NR'), ['n48', 'n77', 'n78']);
  assert.deepEqual(bandsFor('3550', 'LTE'), ['B48']);
  assert.deepEqual(bandsFor('3549,9'), ['n77', 'n78']);
  assert.deepEqual(bandsFor('3800'), ['n77', 'n78']);
  assert.deepEqual(bandsFor('3800,1'), ['n77']);
  assert.deepEqual(bandsFor('b66', 'LTE'), ['B66']);
  assert.deepEqual(bandsFor('n78', 'LTE'), []);
  assert.equal(frequency('3550,5 MHz'), 3550.5);
  assert.equal(frequency('AWS'), null);
});

test('B12 et B17 restent deux fiches LTE avec recouvrement partiel de B12, n12 reste en NR', () => {
  for (const id of ['B12', 'B17', 'n12']) assert.deepEqual(bandsFor(id), [id]);
  for (const [mhz, expected] of [[699, ['B12']], [704, ['B12', 'B17']], [716, ['B12', 'B17']],
    [729, ['B12']], [734, ['B12', 'B17']], [746, ['B12', 'B17']]]) {
    assert.deepEqual(bandsFor(String(mhz), 'LTE').filter(id => id === 'B12' || id === 'B17'), expected);
  }
  assert.deepEqual(bandsFor('n12', 'LTE'), []);
});

test('écart en dB et lectures invalides', () => {
  assert.equal(parseMeasurement('−90,5') - parseMeasurement('-85'), -5.5);
  for (const value of ['', '-', 'ab', '1e9', '12kg']) assert.ok(Number.isNaN(parseMeasurement(value)));
});

test('portée relative du manifeste, mode autonome, icônes et ressources hors ligne', () => {
  const manifest = JSON.parse(fs.readFileSync('./manifest.webmanifest', 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const { src, sizes } of manifest.icons) {
    const png = fs.readFileSync(src.split('?')[0]);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
  }
  for (const [file, expected] of buildRelease(require('./package.json').version)) {
    assert.ok(expected.equals(readAsset(file)), file + ' — exécuter npm run release:assets');
  }
});

test('boussole, références absolues, précision et orientation de l’écran', () => {
  assert.equal(readHeading({ alpha: 40, absolute: false }), null);
  assert.equal(readHeading({ type: 'deviceorientationabsolute', alpha: null, absolute: true }), null);
  assert.equal(readHeading({ webkitCompassHeading: 20, webkitCompassAccuracy: -1 }), null);
  assert.equal(readHeading({ webkitCompassHeading: -1 }), null);
  assert.equal(readHeading({ alpha: 1, absolute: true }).degrees, 359);
  assert.equal(readHeading({ alpha: 0, absolute: true }).degrees, 0);
  assert.equal(readHeading({ webkitCompassHeading: 359.8 }).degrees, 0);
  assert.equal(readHeading({ webkitCompassHeading: 270 }, 90).degrees, 0);
  assert.equal(readHeading({ alpha: 90, beta: 0, gamma: 0, absolute: true }, 90).degrees, 0);
  assert.equal(readHeading({ alpha: 0, beta: 90, gamma: 0, absolute: true }), null);
  assert.deepEqual([0,45,90,135,180,225,270,315,359].map(cardinal), ['N','NE','E','SE','S','SO','O','NO','N']);
});

test('azimut facultatif, limites et rotation la plus courte', () => {
  for (const value of ['', '-1', '360', '12.5', '1e2']) assert.equal(parseAzimuth(value), null);
  assert.equal(parseAzimuth('0'), 0);
  assert.equal(parseAzimuth('359'), 359);
  assert.equal(shortestTurn(359, 0), 1);
  assert.equal(shortestTurn(0, 359), -1);
  assert.equal(shortestTurn(300, 120), -180);
  assert.equal(shortestTurn(120, 120), 0);
});

test('signal : chaque procédure fournit un exemple, des étapes, une limite et des sources publiques', () => {
  for (const [id, guide] of Object.entries(signalGuides)) {
    assert.ok(guide.name && guide.title && guide.scope && guide.steps.length && guide.limit && guide.sources.length, id);
    for (const [label, url] of guide.sources) assert.ok(label && new URL(url).protocol === 'https:', id);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(signalGuides).filter(([, guide]) => guide.code)
    .map(([id, guide]) => [id, guide.code])), {iphone:'*3001#12345#*', pixel:'*#*#4636#*#*', galaxy:'*#0011#', xiaomi:'*#*#4636#*#*'});
  assert.deepEqual(Object.entries(signalGuides).filter(([, guide]) => guide.bandCode)
    .map(([id, guide]) => [id, guide.bandCode]), [['galaxy', '*#2263#']]);
});

const androidUA = model => 'Mozilla/5.0 (Linux; Android 14; ' + model + ') Chrome/130.0 Mobile Safari/537.36';
const androidHints = {platform:'Android', mobile:true};
const iosUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1 Mobile/15E148 Safari/604.1';
test('signal : famille, référence déclarée et modèle masqué en Android et iOS', () => {
  const phone = (legacy, model) => detectSignalPhone(androidUA(legacy), androidHints, model);
  assert.deepEqual(phone('K', 'Pixel 9 Pro'), {platform:'android', family:'pixel', model:'Pixel 9 Pro', conflict:false});
  assert.equal(phone('Pixel 7 Build/TQ3A; wv', '').model, 'Pixel 7');
  assert.equal(phone('moto g(30) Build/RRCS', '').model, 'moto g(30)');
  assert.equal(phone('K', 'SM-S921W').family, 'galaxy');
  assert.equal(phone('K', 'SM-S921W').model, 'SM-S921W');
  assert.equal(phone('K', 'CPH2451').family, 'android');
  assert.equal(phone('K', 'CPH2451').model, 'CPH2451');
  assert.equal(phone('K', 'Galaxy').model, '');
  assert.equal(phone('K', 'Galaxy').family, 'galaxy');
  for (const model of ['', 'K', 'unknown', 'sdk gphone64 arm64']) {
    assert.deepEqual(phone('K', model), {platform:'android', family:'android', model:'', conflict:false});
  }
  assert.equal(detectSignalPhone(androidUA('K') + ' SamsungBrowser/25').family, 'android');
  assert.deepEqual(detectSignalPhone(iosUA), {platform:'ios', family:'iphone', model:'', conflict:false});
  assert.equal(detectSignalPhone(iosUA.replace('(iPhone;', '(iPhone15,4;')).model, 'iPhone15,4');
  assert.equal(detectSignalPhone(iosUA, {platform:'iOS', mobile:true}, 'iPhone 15 Pro').model, 'iPhone 15 Pro');
});

test('signal : divergences de sources, tablettes et ordinateurs laissent le choix ouvert', () => {
  for (const phone of [
    detectSignalPhone(iosUA, androidHints), detectSignalPhone(androidUA('K'), {platform:'Windows', mobile:false}),
    detectSignalPhone(androidUA('Pixel 8'), androidHints, 'SM-S921W'), detectSignalPhone(androidUA('Pixel 8'), androidHints, 'Pixel 9'),
    detectSignalPhone(androidUA('K'), androidHints, 'iPhone15,4'), detectSignalPhone(androidUA('K') + ' iPhone'),
    detectSignalPhone(androidUA('Samsung'), androidHints, 'Pixel 7'),
    detectSignalPhone(iosUA.replace('(iPhone;', '(iPhone15,4;'), {platform:'iOS', mobile:true}, 'iPhone17,1'),
    detectSignalPhone('Mozilla/5.0 (Macintosh; Intel Mac OS X)', androidHints)
  ]) assert.deepEqual(phone, {platform:'unknown', family:'', model:'', conflict:true});
  assert.equal(detectSignalPhone('Mozilla/5.0 (Windows NT 10.0; Win64; x64)').platform, 'desktop');
  assert.equal(detectSignalPhone('Mozilla/5.0 (Macintosh; Intel Mac OS X)').platform, 'desktop');
  assert.equal(detectSignalPhone('Mozilla/5.0 (iPad; CPU OS 17_3 like Mac OS X) Mobile').family, '');
  assert.equal(detectSignalPhone('Mozilla/5.0 (Linux; Android 13; Pixel Tablet)', {platform:'Android', mobile:false}).family, '');
  assert.equal(detectSignalPhone('Téléphone sans identification').family, '');
});
