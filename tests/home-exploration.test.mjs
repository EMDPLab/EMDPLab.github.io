import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { renderSite } from '../tools/site/build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.EMDP_TEST_CHROME || (process.env.GITHUB_ACTIONS && process.platform === 'linux' ? '/usr/bin/google-chrome' : '');

test('page links resolve to published routes and fragments', async () => {
  const pages = await renderSite();
  for (const [route, page] of pages) {
    if (route === 'publications.html') continue;
    const main = page.split('<main id="main-content"')[1].split('</main>')[0];
    const links = main.matchAll(/href="((?:\.\.?\/)?[^":#]*?\.html)?(?:#([^"]+))?"/g);
    for (const [, target, id] of links) {
      if (!target && !id) continue;
      const resolved = target ? path.posix.join(path.posix.dirname(route), target) : route;
      assert.ok(pages.has(resolved), route + ' → ' + resolved);
      if (id) assert.ok(pages.get(resolved).includes(`id="${id}"`), resolved + '#' + id);
    }
    if (route === 'index.html') assert.doesNotMatch(main, /<video\b|material-stage/);
  }
});

// This runs inside a same-origin iframe against the generated HTML and CSS.
async function exerciseSite() {
  const frame = document.querySelector('iframe');
  const doc = () => frame.contentDocument;
  const navigate = action => new Promise(resolve => {
    frame.addEventListener('load', resolve, { once: true });
    action();
  });
  const check = (value, message) => { if (!value) throw new Error(message); };
  for (const [width, height] of [[1366, 768], [390, 844], [320, 568]]) {
    frame.width = width;
    frame.height = height;
    await navigate(() => { frame.src = '/index.html?width=' + width; });
    await doc().fonts.ready;
    check([...doc().fonts].some(face => face.family.includes('Archivo') && face.status === 'loaded'), 'Archivo failed to load');
    const glyph = doc().querySelector('.type-mask > span');
    const style = frame.contentWindow.getComputedStyle(glyph);
    const reduced = frame.contentWindow.matchMedia('(prefers-reduced-motion: reduce)').matches;
    check(style.animationName === (reduced ? 'none' : 'baseline-in'), 'Incorrect wordmark motion setting');
    const entries = [...doc().querySelectorAll('.lab-gallery a')];
    check(entries.length === 3, 'Missing opening photographs');
    const boxes = entries.map(a => a.getBoundingClientRect());
    check(boxes.every(b => b.width >= 44 && b.height >= 44 && b.bottom <= height), 'Opening photos outside first viewport at ' + width);
    check(doc().documentElement.scrollWidth <= frame.contentWindow.innerWidth, 'Horizontal overflow at ' + width);
    check(width > 620 ? boxes[0].top === boxes[2].top : boxes[0].bottom <= boxes[1].top, 'Wrong photo layout at ' + width);
    const topics = doc().querySelectorAll('.research-paths details');
    topics[1].querySelector('summary').click();
    check(topics[1].open && !topics[0].open, 'Topic did not switch');
    await navigate(() => topics[1].querySelector('a[href*="transistor-bench"]').click());
    check(!!doc().querySelector('#transistor-bench:target'), 'Measurement setup link missed its target');
    await navigate(() => doc().querySelector('#transistor-bench a').click());
    check(!!doc().querySelector('#ion-based-transistors:target'), 'Return to transistor research failed');
    const routes = width === 390
      ? ['team.html', 'research.html', 'research-facility.html', 'projects.html', 'news.html',
          'apply.html', 'study/index.html', 'study/handbook.html', 'study/composites.html', 'study/devices.html']
      : ['team.html', 'research-facility.html', 'projects.html', 'study/handbook.html'];
    for (const route of routes) {
      await navigate(() => { frame.src = '/' + route + '?width=' + width; });
      const page = doc();
      const title = page.querySelector('.interior-mask > span');
      check(title && title.textContent.trim(), 'Missing page masthead: ' + route);
      check(page.documentElement.scrollWidth <= frame.contentWindow.innerWidth, 'Horizontal overflow: ' + route + ' at ' + width);
      check(page.querySelectorAll('.interior-jumps a').length === 3, 'Missing page shortcuts: ' + route);
      if (route === 'team.html') {
        const badge = page.querySelector('.member-name:has(.member-duty)');
        check(badge?.querySelector('h4').textContent === 'Jihyeon Yoo' &&
          badge.querySelector('.member-duty').textContent === 'Lab Manager', 'Incorrect manager label');
      }
      if (width === 390 && ['research-facility.html', 'projects.html'].includes(route)) {
        const field = page.querySelector('.archive-search input');
        const status = page.querySelector('[data-search-status]');
        check(!field.form.hidden, 'Search missing: ' + route);
        const update = value => {
          field.value = value;
          field.dispatchEvent(new Event('input', { bubbles: true }));
        };
        const group = page.querySelector('.pub-year-group');
        if (group) group.open = false;
        update(group ? '10.1002/adma.202501341' : 'oscilloscope');
        check(/^[1-9]/.test(status.textContent), 'Expected search result: ' + route);
        if (group) check(page.querySelector('.pub-year-group:not([hidden])[open]'), 'Search did not open a matching year');
        update('term-with-no-matches-427');
        check(status.textContent === 'No matches', 'Missing empty search result: ' + route);
        update('');
        check(status.textContent === (group ? '42 records' : '40 instruments'), 'Did not restore archive: ' + route);
        if (group) check(!group.open, 'Search did not restore the open years');
      }
    }
  }
}

test('page layouts, discovery links and archive search work on desktop and phone', { skip: !chrome, timeout: 60000 }, async t => {
  const profile = await mkdtemp(path.join(tmpdir(), 'emdp-home-'));
  t.after(() => rm(profile, { recursive: true, force: true }));
  const harness = '<!doctype html><iframe></iframe><output></output><script>(' + exerciseSite.toString() +
    ')().then(()=>document.querySelector("output").textContent="passed", e=>document.querySelector("output").textContent=e.message)</script>';
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp':'image/webp', '.jpg':'image/jpeg', '.woff2':'font/woff2' };
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (pathname === '/test') { response.setHeader('Content-Type','text/html'); return response.end(harness); }
      const file = path.resolve(root, '.' + pathname);
      if (!file.startsWith(root)) { response.writeHead(404); return response.end(); }
      const data = await readFile(file);
      response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
      response.end(data);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const { stdout } = await promisify(execFile)(chrome, [
    '--headless', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--disable-background-networking', '--no-first-run', '--user-data-dir=' + profile,
    '--window-size=1450,950', '--virtual-time-budget=20000', '--dump-dom',
    'http://127.0.0.1:' + server.address().port + '/test'
  ], { timeout: 50000, maxBuffer: 1024 * 1024 });
  assert.equal(stdout.match(/<output>([^<]*)<\/output>/)?.[1], 'passed');
});
