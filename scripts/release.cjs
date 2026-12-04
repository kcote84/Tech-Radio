const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const assets = ['index.html', 'styles.css', 'install.js', 'data.js', 'app.js', 'compass.js', 'signal-data.js', 'signal.js', 'glossary-data.js', 'benchmark-data.js', 'glossary.js', 'updates.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const readAsset = file => fs.readFileSync(path.join(root, file));
const digest = bytes => createHash('sha256').update(bytes).digest('base64');

// Produit en mémoire les mêmes fichiers pour GitHub Pages et le serveur des essais de transition.
function buildRelease(version, read = readAsset) {
  const files = new Map(assets.map(file => [file, read(file)]));
  const manifestName = 'manifest.webmanifest';
  const manifest = JSON.parse(files.get(manifestName));
  for (const icon of manifest.icons) icon.src = icon.src.split('?')[0] + '?v=' + version;
  files.set(manifestName, Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));

  const html = files.get('index.html').toString()
    .replace(/\b(src|href)="\.\/([^"?]+)(?:\?v=[^"]+)?"(?: integrity="[^"]*")?/g, (_, attr, file) => {
      if (!files.has(file)) throw new Error('Ressource absente du précache : ' + file);
      const sri = /\.(js|css)$/.test(file) ? ' integrity="sha256-' + digest(files.get(file)) + '"' : '';
      return attr + '="./' + file + '?v=' + version + '"' + sri;
    })
    .replace(/>VERSION [\d.]+ ·/, '>VERSION ' + version + ' ·');
  files.set('index.html', Buffer.from(html));

  const hashes = Object.fromEntries(Array.from(files, ([name, bytes]) => ['./' + name, 'sha256-' + digest(bytes)]));
  const revision = createHash('sha256').update(JSON.stringify(hashes)).digest('hex').slice(0, 24);
  const metadata = JSON.stringify({ version, revision, files: hashes }, null, 2);
  const worker = read('sw.js').toString();
  const block = /^const RELEASE = \{[\s\S]*?^\};$/m;
  if (!block.test(worker)) throw new Error('Bloc de version absent de sw.js');
  files.set('sw.js', Buffer.from(worker.replace(block, () => 'const RELEASE = ' + metadata + ';')));
  return files;
}

if (require.main === module) {
  const { version } = require('../package.json');
  for (const [name, bytes] of buildRelease(version)) {
    if (!bytes.equals(readAsset(name))) fs.writeFileSync(path.join(root, name), bytes);
  }
}
module.exports = { buildRelease, readAsset };
