const { createServer } = require('node:http');
const assert = require('node:assert/strict');
const { devices } = require('playwright-core');
const { readAsset } = require('../scripts/release.cjs');

const scope = '/Tech-Radio/';
const mime = {
  'index.html': 'text/html; charset=utf-8',
  'styles.css': 'text/css', 'install.js': 'text/javascript', 'app.js': 'text/javascript',
  'data.js': 'text/javascript', 'compass.js': 'text/javascript', 'updates.js': 'text/javascript', 'sw.js': 'text/javascript',
  'signal-data.js': 'text/javascript', 'signal.js': 'text/javascript',
  'glossary-data.js': 'text/javascript', 'benchmark-data.js': 'text/javascript', 'glossary.js': 'text/javascript',
  'manifest.webmanifest': 'application/manifest+json', 'icon-192.png': 'image/png', 'icon-512.png': 'image/png'
};
const android = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } };
const iphone = devices['iPhone 13'];

// Une origine par essai évite de partager l’état de deux installations.
async function startSite(t, read = readAsset) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const asset = url.pathname.slice(scope.length) || 'index.html';
    if (!url.pathname.startsWith(scope) || !Object.hasOwn(mime, asset)) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end('<title>Hors du périmètre de la PWA</title>');
      return;
    }
    try {
      const bytes = await read(asset, url);
      if (!bytes) return res.writeHead(503).end();
      res.writeHead(200, { 'Content-Type': mime[asset], 'Cache-Control': 'no-store' });
      res.end(bytes);
    } catch {
      res.destroy();
    }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const stopServer = async () => {
    if (!server.listening) return;
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
  };
  t.after(stopServer);
  const resumeServer = () => new Promise((resolve, reject) => {
    server.once('error', reject).listen(port, '127.0.0.1', resolve);
  });
  return { url: 'http://127.0.0.1:' + port + scope, stopServer, resumeServer };
}

async function openApp(t, browser, options, initScript, site) {
  site ??= await startSite(t);
  const context = await browser.newContext(options);
  t.after(() => context.close());
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(site.url);
  await page.getByText('30 bandes', { exact: true }).waitFor();
  return { page, context, ...site };
}
module.exports = { startSite, openApp, android, iphone };
