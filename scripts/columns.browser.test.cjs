// Run with a locally installed Playwright: PLAYWRIGHT_MODULE may point to its module directory.
// Without Playwright (as in the release workflow) the test is skipped, not failed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
let chromium = null;
try { ({ chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')); }
catch (error) { if (process.env.PLAYWRIGHT_MODULE || error.code !== 'MODULE_NOT_FOUND') throw error; }
const root = path.resolve(__dirname, '../src');

test('disk table columns resize independently and survive rerenders, navigation and reload', { skip: chromium ? false : 'Playwright is not installed' }, async () => {
  const fixture = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    .replace(/  <script src="[^"]+"><\/script>\r?\n/g, '')
    .replace('</body>', `<script>
      window.calls = [];
      const folder = { id: 0, name: 'Fixture', size: 1000, files: 1, folders: 1, modified: 1795747200 };
      window.__TAURI__ = { core: { invoke: async (cmd, args) => {
        calls.push(cmd);
        if (cmd === 'get_settings') return { language: 'en', recent: [] };
        if (cmd === 'known_folders' || cmd === 'list_drives') return [];
        if (cmd === 'start_scan') return { path: 'C:\\\\Fixture', size: 1000, files: 1, folders: 1, elapsedMs: 1 };
        if (cmd === 'open_folder') return { folder: args.id ? { ...folder, id: 1, name: 'Child', folders: 0 } : folder,
          path: args.id ? 'C:\\\\Fixture\\\\Child' : 'C:\\\\Fixture', trail: [folder],
          folders: args.id ? [] : [{ ...folder, id: 1, name: 'Child', folders: 0 }], files: [] };
        if (cmd === 'largest_files') return [{ path: 'C:\\\\Fixture\\\\example.bin', size: 1000, modified: 1795747200 }];
        if (cmd === 'file_types') return [{ ext: 'bin', size: 1000, files: 1 }];
        throw Error('Unexpected command: ' + cmd);
      } }, event: { listen: async () => () => {} } };
      </script>
      <script src="i18n.js"></script><script src="space-i18n.js"></script><script src="common.js"></script>
      <script src="table-columns.js"></script><script src="space.js"></script>
      <script>
      function render() { pageEl.className = 'space'; PAGES[current].render(); }
      function go(id) { current = id; render(); }
      document.addEventListener('click', e => { const item = e.target.closest('[data-go]'); if (item) go(item.dataset.go); });
      go('space');
      const scan = document.createElement('button'); scan.dataset.scan = 'C:\\\\Fixture'; scan.id = 'fixture-scan';
      document.body.append(scan); scan.click(); scan.remove();
      </script></body>`);
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '') || 'index.html';
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    res.end(name === 'index.html' ? fixture : fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 800 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.waitForSelector('.column-resize');
    const widths = async () => {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      return page.locator('thead th').evaluateAll(cells => cells.map(c => Math.round(c.getBoundingClientRect().width)));
    };
    const drag = async (index, delta) => {
      const handle = page.locator('.column-resize').nth(index);
      await handle.scrollIntoViewIfNeeded();
      const box = await handle.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + delta, box.y + box.height / 2, { steps: 5 });
      await page.mouse.up();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    assert.equal(await page.locator('.column-resize').count(), 7);
    for (let i = 0; i < 7; i++) {
      const before = await widths();
      await drag(i, 40);
      const after = await widths();
      assert.equal(after[i], before[i] + 40, `column ${i} grows: ${JSON.stringify({ before, after, stored: await page.evaluate(() => localStorage.getItem('xpace.columns.v1.folders')) })}`);
      assert.deepEqual(after.filter((_, j) => j !== i), before.filter((_, j) => j !== i));
    }
    const saved = await widths();
    await page.locator('[data-tw="1"]').click();
    await page.waitForFunction(saved => JSON.stringify([...document.querySelectorAll('thead th')].map(c => Math.round(c.getBoundingClientRect().width))) === JSON.stringify(saved), saved);
    assert.deepEqual(await widths(), saved, 'expansion keeps widths');
    await page.locator('input[data-pick]').first().check();
    assert.equal(await page.locator('input[data-pick]:checked').count(), 1);
    await page.evaluate(() => go('spaceFiles'));
    assert.equal(await page.locator('.column-resize').count(), 4);
    await drag(2, 55);
    const fileWidths = await widths();
    await page.evaluate(() => go('spaceTypes'));
    assert.equal(await page.locator('.column-resize').count(), 5);
    await drag(4, 30);
    await page.evaluate(() => go('spaceFiles'));
    assert.deepEqual(await widths(), fileWidths);
    await page.evaluate(() => go('spaceFolders'));
    assert.deepEqual(await widths(), saved);
    const first = page.locator('.column-resize').first();
    await first.focus();
    await first.press('ArrowRight');
    assert.equal((await widths())[0], saved[0] + 10);
    await first.press('Home');
    assert.equal((await widths())[0], 160);
    await page.reload();
    await page.waitForSelector('.column-resize');
    assert.equal((await widths())[0], 160, 'reload restores widths');
    for (const lang of ['en', 'pt', 'es']) {
      await page.evaluate(lang => { setLanguage(lang); render(); }, lang);
      const label = await page.locator('.column-resize').first().getAttribute('aria-label');
      assert(!label.includes('sp_') && !label.includes('{column}'), label);
    }
    await page.setViewportSize({ width: 980, height: 640 });
    await drag(0, 600);
    await page.locator('.column-resize').last().scrollIntoViewIfNeeded();
    assert(await page.locator('.column-resize').last().isVisible(), 'last column reachable by scrolling');
    assert.equal(await page.evaluate(() => document.body.classList.contains('resizing-columns')), false);
    assert.deepEqual(errors, []);
    const calls = await page.evaluate(() => window.calls);
    assert(!calls.some(cmd => /recycle|delete|reveal/.test(cmd)), 'resizing causes no native mutation or reveal');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
