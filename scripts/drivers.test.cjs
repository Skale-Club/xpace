const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const id = 'd2090f44-1445-423f-b574-5fb25bee43e6';
const tick = () => new Promise(resolve => setImmediate(resolve));
async function fixture(admin = true, confirmation = true) {
  const handlers = {}, calls = [], nodes = new Map();
  const node = key => { if (!nodes.has(key)) nodes.set(key, { innerHTML: '', addEventListener() {} }); return nodes.get(key); };
  const pageEl = { innerHTML: '', addEventListener(type, callback) { handlers[type] = callback; } };
  const context = vm.createContext({ console, setTimeout, window: { render() {} }, current: 'drivers', admin, pageEl,
    $: node, addTexts() {}, t: key => key, tn: key => key, esc: String, svg: () => '', ICONS: { ok: '' }, bytes: String, PAGES: {},
    I18N: { en: { ui: {}, problems: {} } }, language: 'en', adminBanner: () => '', toast() {}, attempt: fn => fn(),
    listen: async () => () => {}, confirmBox: async () => confirmation,
    go() { context.PAGES.drivers.show?.(); },
    invoke: async (command, args) => {
      calls.push({ command, args });
      if (command === 'driver_inventory') return { drivers: [], problems: [] };
      if (command === 'search_driver_updates') return [{ id, title: 'Device driver', model: '', provider: '', date: '', size: 1 }];
      if (command === 'take_driver_update_request') return null;
      if (command === 'elevate_driver_update') return null;
      return { results: [{ id, title: 'Device driver', result: 'installed' }], restorePoint: 'created', reboot: false };
    },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/drivers.js'), 'utf8'), context);
  await tick();
  return { context, pageEl, calls, click(dataset) { handlers.click({ target: { closest: () => ({ dataset }) } }); } };
}
test('Update all runs the complete native pipeline without manual searching', async () => {
  const f = await fixture();
  f.click({ drv: 'update-all' }); await tick();
  assert.ok(f.calls.some(call => call.command === 'update_all_drivers'));
  assert.ok(!f.calls.some(call => call.command === 'install_driver_updates'));
});
test('Individual Update sends only the clicked driver', async () => {
  const f = await fixture();
  f.click({ drvOne: id }); await tick();
  const call = f.calls.find(call => call.command === 'install_driver_updates');
  assert.deepEqual(Array.from(call.args.ids), [id]);
});
test('Cancelling confirmation does not install or request elevation', async () => {
  const f = await fixture(false, false);
  f.click({ drv: 'update-all' }); await tick();
  assert.ok(!f.calls.some(call => ['update_all_drivers', 'install_driver_updates', 'elevate_driver_update'].includes(call.command)));
});
test('A standard-user update preserves the request across elevation', async () => {
  const f = await fixture(false);
  f.click({ drvOne: id }); await tick();
  const call = f.calls.find(call => call.command === 'elevate_driver_update');
  assert.equal(call.args.all, false);
  assert.deepEqual(Array.from(call.args.ids), [id]);
  assert.ok(!f.calls.some(call => call.command === 'install_driver_updates'));
});
test('Opening Drivers searches automatically and exposes individual update actions', async () => {
  const f = await fixture();
  f.context.PAGES.drivers.show(); await tick();
  assert.ok(f.calls.some(call => call.command === 'search_driver_updates'));
  assert.ok(f.pageEl.innerHTML.includes(`data-drv-one="${id}"`));
  assert.ok(f.pageEl.innerHTML.includes('data-drv="update-all"'));
});
