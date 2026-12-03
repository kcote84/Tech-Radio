const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { bandRows, fieldRows } = require('./data.js');
const { lookup, frequency, parseMeasurement } = require('./app.js');

const bandsFor = (query, technique = 'all') => lookup(query, technique, bandRows).map(row => row[0]);

test('30 bandes uniques et 8 fiches publiques', () => {
  assert.equal(bandRows.filter(([id]) => id.startsWith('B')).length, 16);
  assert.equal(bandRows.filter(([id]) => id.startsWith('n')).length, 14);
  assert.equal(new Set(bandRows.map(row => row[0])).size, 30);
  assert.equal(new Set(fieldRows.map(row => row[0])).size, 8);
  assert.equal(fieldRows.length, 8);
  assert.doesNotMatch(JSON.stringify(fieldRows), /[*#]{2,}\d+[*#]{2,}/);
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
    const png = fs.readFileSync(src);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
  }
  const worker = fs.readFileSync('./sw.js', 'utf8');
  for (const asset of ['index.html', 'styles.css', 'install.js', 'data.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']) {
    assert.ok(worker.includes('./' + asset), asset);
  }
});
