'use strict';

// PC care pages (once Xcare): health overview, cleaner, startup programs,
// installed apps and the optimize page. Everything that changes the system
// goes through a Rust command and, when it deletes or uninstalls, a
// confirmation first.

const TOOLS = ['repair', 'restore', 'defrag', 'visual', 'gamemode', 'storage', 'update', 'taskmgr', 'cleanmgr', 'devmgmt'];
const ADMIN_TOOLS = ['repair', 'restore'];
const POWER_SAVER = 'a1841308-3541-4fab-bc81-f71556f20b4a';
const ULTIMATE_NAME = /ultimate|m[aá]xim|definitiv/i;

let status = null;
let junk = null;          // categories from the last scan
let startup = null;
let apps = null;
let plans = null;
let checkedAt = null;
let busy = null;          // 'check', 'scan' or 'clean'
let lastClean = null;
let selected = null;      // Set of category ids, filled from defaults after the first scan
let appsQuery = '';
let appsSort = 'size';
let startupSort = 'name';
let startupBusy = false;
let lastStartupRemoval = null;
let checkStates = { status: 'pending', junk: 'pending', startup: 'pending', plans: 'pending' };
let latestDriveHealth = null;
const overviewExpanded = new Map();
let progress = null;      // last "scan-progress" / "clean-progress" event, with its kind

function since(seconds) {
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60);
  return d ? `${d}${t('d')} ${h}${t('h')}` : `${h}${t('h')} ${m}${t('mins')}`;
}

const cleanable = () => (junk || []).filter((c) => !c.locked && selected?.has(c.id)).reduce((s, c) => s + c.bytes, 0);
const defaultJunk = () => (junk || []).filter((c) => c.default && !c.locked).reduce((s, c) => s + c.bytes, 0);
const lockedJunk = () => (junk || []).filter((c) => c.locked).reduce((s, c) => s + c.bytes, 0);

function planName(p) {
  const known = I18N.en.plans[p.guid];
  if (known) return pair('plans', p.guid)[0];
  if (ULTIMATE_NAME.test(p.name)) return pair('plans', 'ultimate')[0];
  return p.name;
}

function planDescription(p) {
  if (I18N.en.plans[p.guid]) return pair('plans', p.guid)[1];
  return pair('plans', ULTIMATE_NAME.test(p.name) ? 'ultimate' : 'custom')[1];
}

// ---------- data ----------

// Real icons of startup programs, installed programs and cleaner categories,
// by id; they arrive after the lists so those show at once.
const icons = { startup: {}, apps: {}, cleaner: {} };

function loadIcons(kind, repaint) {
  invoke('list_icons', { kind }).then((map) => { icons[kind] = map; repaint(); }, () => {});
}

/** The item's own icon, or its first letter on a tile when it has none. */
function itemIcon(kind, id, name) {
  const url = icons[kind][id];
  if (url) return `<img class="app-icon" src="${esc(url)}" alt="" draggable="false">`;
  const letter = [...String(name || '?').trim()][0] || '?';
  return `<span class="app-icon none">${esc(letter.toUpperCase())}</span>`;
}

const repaintPage = (page) => () => { if (current === page && !busy) render(); };

async function refreshStatus(refreshHealth = false) {
  if (refreshHealth) latestDriveHealth = null;
  status = await invoke('get_status', { refreshHealth });
  if (latestDriveHealth) { status.diskHealth = latestDriveHealth; status.unhealthyDisks = latestDriveHealth.problems; }
  admin = status.admin;
  paintAdmin();
}

async function scanJunk() {
  progress = null;
  junk = await invoke('scan_junk');
  progress = null;
  if (!selected) selected = new Set(junk.filter((c) => c.default && !c.locked).map((c) => c.id));
}

async function checkAll() {
  if (busy) return;
  busy = 'check';
  status = junk = startup = plans = null;
  checkStates = { status: 'pending', junk: 'pending', startup: 'pending', plans: 'pending' };
  render();
  const read = async (key, work) => {
    try { await work(); checkStates[key] = 'ready'; }
    catch (_) { checkStates[key] = 'unavailable'; }
    if (current === 'overview') render();
  };
  try {
    await Promise.all([
      read('status', () => refreshStatus(true)),
      read('junk', scanJunk),
      read('startup', reloadStartup),
      read('drivers', () => window.XpaceDrivers?.refresh?.()),
      read('plans', async () => { plans = await invoke('list_power_plans'); }),
    ]);
    checkedAt = new Date();
  } finally {
    busy = null;
    render();
  }
}

listen('drive-health', ({ payload }) => {
  latestDriveHealth = payload;
  if (status) { status.diskHealth = payload; status.unhealthyDisks = payload.problems; }
  if (current === 'overview') render();
});

// ---------- overview ----------

function findings() {
  return window.XpaceDiagnosis.build({ status, junk, startup, plans,
    drivers: window.XpaceDrivers?.diagnosis?.(), checks: checkStates });
}

function diagnosisText(key, params = {}) {
  const vars = Object.fromEntries(Object.entries(params).map(([name, value]) => [name,
    value && typeof value === 'object'
      ? 'bytes' in value ? bytes(value.bytes) : 'duration' in value ? since(value.duration) : num(value.number)
      : value,
  ]));
  return params.n?.number === 1 && I18N.en.ui[key + 'One'] ? t(key + 'One', vars) : t(key, vars);
}

pageEl.addEventListener('click', (event) => {
  const summary = event.target.closest('details[data-finding] > summary');
  if (summary) overviewExpanded.set(summary.parentElement.dataset.finding, !summary.parentElement.open);
});

// ---------- progress ----------

function progressInner() {
  const p = progress;
  const name = p.category ? pair('cats', p.category)[0] : '';
  let fraction, detail;
  if (p.kind === 'clean') {
    fraction = p.bytesTotal ? p.bytesDone / p.bytesTotal : p.total ? p.done / p.total : 1;
    detail = t('progressFiles', { done: num(p.done), total: num(p.total), freed: bytes(p.bytesDone), size: bytes(p.bytesTotal) });
  } else {
    fraction = p.total ? p.done / p.total : 0;
    detail = t('progressCats', { done: Math.min(p.done + 1, p.total), total: p.total });
  }
  const percent = Math.round(Math.min(1, fraction) * 100);
  return `<div class="row-between"><b>${esc(t(p.kind === 'clean' ? 'progressClean' : 'progressScan', { name }))}</b>` +
    `<span class="readout pct">${percent}%</span></div><div class="pbar"><i style="width:${percent}%"></i></div>` +
    `<div class="note">${esc(detail)}</div>`;
}

const progressCard = () => (busy && progress ? `<div class="card progress" id="progress">${progressInner()}</div>` : '');

/** Updates the bar in place, so a fast stream of events doesn't rebuild the page. */
function paintProgress() {
  const el = $('progress');
  if (el) el.innerHTML = progressInner();
  else if (busy && current !== 'overview') render();
}

listen('scan-progress', ({ payload }) => { progress = { kind: 'scan', ...payload }; paintProgress(); });
listen('clean-progress', ({ payload }) => { progress = { kind: 'clean', ...payload }; paintProgress(); });

function renderOverview() {
  const active = typeof document === 'undefined' ? null : document.activeElement;
  const focusedFinding = active?.closest?.('details[data-finding]')?.dataset.finding;
  const focusedAction = active?.dataset?.action;
  const focusedTool = active?.dataset?.tool;
  const diagnosis = findings();
  const scroll = pageEl.scrollTop;
  const { alerts, unknown, checked, opportunities } = diagnosis;
  const level = diagnosis.findings.some(f => f.level === 'bad') ? 'bad' : alerts ? 'warn' : unknown ? 'unknown' : 'ok';
  const heading = alerts ? 'dx_attention' : unknown ? 'dx_incomplete' : 'dx_complete';
  const items = diagnosis.findings.map(f => {
    const open = overviewExpanded.has(f.id) ? overviewExpanded.get(f.id) : ['bad', 'warn', 'unknown'].includes(f.level);
    const icon = f.level === 'ok' ? 'ok' : f.level === 'bad' ? 'bad' : 'warn';
    const action = f.action ? `<button class="btn small" ${f.action.page ? `data-action="go:${f.action.page}"` : `data-tool="${f.action.tool}"`}>${esc(t(f.action.label))}</button>` : '';
    return `<details class="diagnosis-item ${f.level}" data-finding="${f.id}"${open ? ' open' : ''}>` +
      `<summary><span class="diagnosis-dot" aria-hidden="true">${svg(ICONS[icon])}</span><span class="diagnosis-label">` +
      `<span class="diagnosis-level">${esc(t('dx_' + f.level))}</span><b>${esc(t(f.title))}</b>` +
      `<span class="diagnosis-evidence">${esc(diagnosisText(f.evidence, f.params))}</span></span><span class="diagnosis-chevron" aria-hidden="true">⌄</span></summary>` +
      `<div class="diagnosis-body">` +
      (f.coverage ? `<p class="note">${esc(diagnosisText('dx_disksPartial', f.coverage))}</p>` : '') +
      `<dl><dt>${esc(t('dx_impact'))}</dt><dd>${esc(t(f.impact))}</dd>` +
      `<dt>${esc(t('dx_next'))}</dt><dd>${esc(t(f.next))}</dd></dl>` +
      (f.rule ? `<p class="note diagnosis-rule"><b>${esc(t('dx_rule'))}:</b> ${esc(t(f.rule))}</p>` : '') + action + '</div></details>';
  }).join('');
  const last = checkedAt ? t('lastScan', { time: checkedAt.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) }) : t('checking');
  const on = Array.isArray(startup) ? startup.filter(s => s.enabled).length : null;
  const tiles = [
    [t('tileJunk'), Array.isArray(junk) ? bytes(defaultJunk()) : '—'],
    [t('tileStartup'), on === null ? '—' : num(on)],
    [t('tileFree', { drive: status?.drive || '' }), status?.total > 0 ? bytes(status.free) : '—'],
    [t('tileUptime'), Number.isFinite(status?.uptime) ? since(status.uptime) : '—'],
    [t('tileMemory'), Number.isFinite(status?.memoryLoad) ? `${num(status.memoryLoad)}%` : '—'],
  ].map(([label, value]) => `<div class="tile"><div class="lbl">${esc(label)}</div><div class="readout val">${esc(value)}</div></div>`).join('');
  pageEl.innerHTML = `<div class="overview"><section class="card diagnosis-summary ${level}" aria-label="${esc(t('dx_heading'))}">` +
    `<div class="silk">${esc(t('dx_heading'))}</div><div class="diagnosis-number readout">${checked ? alerts : '—'}</div>` +
    `<div class="diagnosis-caption">${esc(t(alerts ? 'dx_alerts' : 'dx_none'))}</div><h2>${esc(t(heading))}</h2>` +
    `<p class="note">${esc(t('dx_scope'))}</p><p class="diagnosis-counts">${esc(t('dx_counts', { checked, unknown, opportunities }))}</p>` +
    `<p class="note">${esc(last)}</p><button class="btn primary" data-action="check"${busy ? ' disabled' : ''}>${esc(t(busy === 'check' ? 'checking' : 'scanNow'))}</button></section>` +
    `<section class="diagnosis-results" aria-label="${esc(t('dx_found'))}" aria-busy="${busy === 'check'}"><h2 class="silk">${esc(t('dx_found'))}</h2>${items}</section></div>` +
    `<div class="care-tiles">${tiles}</div>`;
  pageEl.scrollTop = scroll;
  if (focusedFinding) {
    const detail = pageEl.querySelector(`[data-finding="${focusedFinding}"]`);
    const button = detail?.open && [...detail.querySelectorAll('button')].find(el =>
      focusedAction ? el.dataset.action === focusedAction : focusedTool && el.dataset.tool === focusedTool);
    (button || detail?.querySelector('summary'))?.focus({ preventScroll: true });
  }
}

// ---------- cleaner ----------

function renderCleaner() {
  if (!junk) { pageEl.innerHTML = progressCard() || `<p class="loading">${esc(t('scanning'))}</p>`; return; }
  const total = cleanable();
  const locked = junk.some((c) => c.locked);
  const groups = ['windows', 'browsers', 'optional'].map((g) => {
    const rows = junk
      .filter((c) => c.group === g && (g !== 'browsers' || c.files > 0))
      .map((c) => {
        const [name, desc] = pair('cats', c.id);
        const checked = selected.has(c.id) && !c.locked ? ' checked' : '';
        const disabled = c.locked || busy ? ' disabled' : '';
        const tag = c.admin ? `<span class="tag">${esc(t('needsAdmin'))}</span>` : '';
        const count = c.id === 'recycle' ? '' : esc(t('files', { n: num(c.files) }));
        return `<label class="cat${c.locked ? ' locked' : ''}"><input type="checkbox" data-cat="${c.id}"${checked}${disabled}>` +
          `${itemIcon('cleaner', c.id, name)}<div><b>${esc(name)}</b>${tag}<div class="desc">${esc(desc)}</div></div>` +
          `<span class="readout count">${count}</span><span class="readout size">${esc(bytes(c.bytes))}</span></label>`;
      }).join('');
    return rows ? `<div class="card"><h3 class="silk">${esc(t(`group_${g}`))}</h3>${rows}</div>` : '';
  }).join('');

  const result = lastClean
    ? `<div class="card result"><b>${esc(t('freed', { size: bytes(lastClean.freed) }))}</b>` +
      `<div class="note">${esc(t('freedText', { deleted: num(lastClean.deleted), skipped: num(lastClean.skipped) }))}</div></div>`
    : '';
  const banner = locked ? adminBanner(t('adminBanner')) : '';
  const cleanLabel = busy === 'clean' ? t('cleaning') : t('cleanSelected', { size: bytes(total) });

  pageEl.innerHTML =
    `<div class="toolbar"><button class="btn" data-action="scan"${busy ? ' disabled' : ''}>${esc(busy === 'scan' ? t('scanning') : t('scan'))}</button>` +
    `<span class="grow note">${esc(t('closeBrowsers'))}</span>` +
    `<button class="btn primary" data-action="clean"${busy || total === 0 ? ' disabled' : ''}>${esc(cleanLabel)}</button></div>` +
    progressCard() + banner + result + groups;
}

async function runClean() {
  const ids = junk.filter((c) => selected.has(c.id) && !c.locked && c.bytes > 0).map((c) => c.id);
  const total = cleanable();
  if (!ids.length) return;
  const text = t('confirmCleanText') + (ids.includes('recycle') ? `\n${t('recycleWarn')}` : '');
  if (!(await confirmBox(t('confirmClean', { size: bytes(total) }), text, t('clean'), true))) return;
  busy = 'clean';
  progress = null;
  render();
  lastClean = await attempt(() => invoke('clean_junk', { ids }));
  progress = null;
  busy = 'scan';
  render();
  await scanJunk();
  await refreshStatus();
  busy = null;
  render();
}

// ---------- startup ----------

/** Reads the list again, so programs added or removed since show up. */
async function reloadStartup() {
  startup = await invoke('list_startup');
  repaintPage('startup')();
  loadIcons('startup', repaintPage('startup'));
}

function renderStartup() {
  if (!startup) { pageEl.innerHTML = `<p class="loading">…</p>`; return; }
  const on = startup.filter((s) => s.enabled).length;
  const LOCATIONS = ['user', 'folder', 'machine', 'machine32', 'folderAll'];
  // Windows launches them in no order of its own; this only orders the list.
  const byName = (a, b) => a.name.localeCompare(b.name, locale());
  const list = [...startup].sort((a, b) =>
    startupSort === 'status' ? (b.enabled - a.enabled) || byName(a, b)
      : startupSort === 'location' ? (LOCATIONS.indexOf(a.location) - LOCATIONS.indexOf(b.location)) || byName(a, b)
        : byName(a, b));
  const rows = list.map((s) => {
    const blocked = (s.admin && !admin) || startupBusy;
    return `<div class="item with-icon">${itemIcon('startup', s.id, s.name)}<div><div class="name">${esc(s.name)}</div><div class="cmd" title="${esc(s.command)}">${esc(s.command)}</div></div>` +
      `<span class="tag">${esc(t(`loc_${s.location}`))}</span>` +
      `<div class="startup-actions"><button class="switch${s.enabled ? ' on' : ''}" role="switch" aria-checked="${s.enabled}" aria-label="${esc(t('startupToggle', { name: s.name }))}" data-toggle="${esc(s.id)}"${blocked ? ' disabled' : ''}></button>` +
      `<button class="btn small startup-remove" data-startup-remove="${esc(s.id)}" aria-label="${esc(t('startupRemoveLabel', { name: s.name }))}"${blocked ? ` disabled${s.admin && !admin ? ` title="${esc(t('needsAdmin'))}"` : ''}` : ''}>${esc(t('startupRemove'))}</button></div></div>`;
  }).join('');
  const banner = startup.some((s) => s.admin) ? adminBanner(t('adminStartup')) : '';
  pageEl.innerHTML =
    `<div class="toolbar"><b class="grow">${esc(t('startupSummary', { on, total: startup.length }))}</b>` +
    `<select id="startup-sort" class="sel">` +
    ['name', 'status', 'location'].map((s) => `<option value="${s}"${s === startupSort ? ' selected' : ''}>${esc(t(`sort${s[0].toUpperCase()}${s.slice(1)}`))}</option>`).join('') +
    `</select><button class="btn" data-action="refresh-startup"${startupBusy ? ' disabled' : ''}>${esc(t('refresh'))}</button></div>` +
    banner + (lastStartupRemoval ? `<div class="card result" role="status"><b>${esc(t('startupRemoved', { name: lastStartupRemoval.name }))}</b>` +
      `<p class="note startup-backup">${esc(t('startupBackup', { path: lastStartupRemoval.backup }))}</p>` +
      (lastStartupRemoval.warning ? `<p class="note">${esc(t('startupApprovalWarning'))}</p>` : '') + '</div>' : '') +
    `<div class="card">${rows || `<p class="note">${esc(t('startupNone'))}</p>`}</div><p class="note">${esc(t('startupNote'))}</p>`;
  $('startup-sort').addEventListener('change', (e) => { startupSort = e.target.value; render(); });
}

async function toggleStartup(id) {
  if (startupBusy) return;
  const item = startup.find((s) => s.id === id);
  if (!item || (item.admin && !admin)) return;
  startupBusy = true; repaintPage('startup')();
  try {
    await invoke('set_startup', { id, enabled: !item.enabled });
    await reloadStartup();
  } catch (e) { toast(t('failed', { error: e })); }
  finally { startupBusy = false; repaintPage('startup')(); }
}

async function removeStartup(id) {
  if (startupBusy) return;
  const item = startup?.find((s) => s.id === id);
  if (!item || (item.admin && !admin)) return;
  startupBusy = true; repaintPage('startup')();
  try {
    const answer = confirmBox(t('startupConfirmRemove', { name: item.name }), t('startupConfirmRemoveText') + '\n\n' + item.command, t('startupRemove'), true);
    $('modal-cancel').focus();
    if (!await answer) return;
    const result = await invoke('remove_startup', { id, command: item.command });
    lastStartupRemoval = { name: item.name, ...result };
    await reloadStartup();
    await refreshStatus();
  } catch (e) {
    const key = `startupError_${e}`;
    const shared = `fdError_${e}`;
    toast(t('failed', { error: I18N.en.ui[key] ? t(key) : I18N.en.ui[shared] ? t(shared) : e }));
  } finally { startupBusy = false; repaintPage('startup')(); }
}

// ---------- apps ----------

function renderApps() {
  pageEl.innerHTML =
    `<div class="toolbar"><input id="app-search" class="search" type="search" placeholder="${esc(t('search'))}" value="${esc(appsQuery)}">` +
    `<select id="app-sort" class="sel">` +
    ['size', 'name', 'date'].map((s) => `<option value="${s}"${s === appsSort ? ' selected' : ''}>${esc(t(`sort${s[0].toUpperCase()}${s.slice(1)}`))}</option>`).join('') +
    `</select><button class="btn" data-action="refresh-apps">${esc(t('refresh'))}</button></div><div id="app-list"></div>`;
  $('app-search').addEventListener('input', (e) => { appsQuery = e.target.value; renderAppList(); });
  $('app-sort').addEventListener('change', (e) => { appsSort = e.target.value; renderAppList(); });
  renderAppList();
  if (!apps) invoke('list_apps').then((a) => { apps = a; renderAppList(); loadIcons('apps', renderAppList); });
}

function renderAppList() {
  const box = $('app-list');
  if (!box) return;
  if (!apps) { box.innerHTML = '<p class="loading">…</p>'; return; }
  const q = appsQuery.trim().toLowerCase();
  const list = apps
    .filter((a) => !q || a.name.toLowerCase().includes(q) || a.publisher.toLowerCase().includes(q))
    .sort((a, b) => appsSort === 'size' ? b.size - a.size
      : appsSort === 'date' ? b.date.localeCompare(a.date)
        : a.name.localeCompare(b.name, locale()));
  const total = list.reduce((s, a) => s + a.size, 0);
  const rows = list.map((a) =>
    `<div class="item with-icon">${itemIcon('apps', a.id, a.name)}<div><div class="name">${esc(a.name)}</div>` +
    `<div class="sub">${esc([a.publisher, a.version].filter(Boolean).join(' · '))}</div></div>` +
    `<span class="meta">${esc(a.size ? bytes(a.size) : '')}<br>${esc(a.date)}</span>` +
    `<button class="btn small" data-uninstall="${esc(a.id)}">${esc(t('uninstall'))}</button></div>`).join('');
  box.innerHTML = `<p class="note" style="margin:0 0 10px">${esc(t('appsSummary', { n: list.length, size: bytes(total) }))}</p>` +
    `<div class="card">${rows}</div>`;
}

async function uninstall(id) {
  const app = apps.find((a) => a.id === id);
  if (!app) return;
  if (!(await confirmBox(t('confirmUninstall', { name: app.name }), t('confirmUninstallText'), t('uninstall'), true))) return;
  const ok = await attempt(() => invoke('uninstall_app', { id }).then(() => true));
  if (ok) toast(t('uninstallStarted', { name: app.name }));
}

// ---------- optimize ----------

function renderOptimize() {
  const planRows = (plans || []).map((p) =>
    `<label class="plan"><input type="radio" name="plan" data-plan="${esc(p.guid)}"${p.active ? ' checked' : ''}>` +
    `<div><b>${esc(planName(p))}</b><span>${esc(planDescription(p))}</span></div></label>`).join('');
  const hasUltimate = (plans || []).some((p) => ULTIMATE_NAME.test(p.name));
  const tools = TOOLS.map((id) => {
    const [name, desc] = pair('tools', id);
    const label = ADMIN_TOOLS.includes(id) ? t('runAdmin') : t('open');
    return `<div class="tool"><div class="head"><span class="ico">${svg(ICONS[id === 'storage' ? 'storageSense' : id])}</span>${esc(name)}</div>` +
      `<p>${esc(desc)}</p><button class="btn small" data-tool="${id}">${esc(label)}</button></div>`;
  }).join('');
  pageEl.innerHTML =
    `<div class="card"><div class="row-between"><h3 class="silk">${esc(t('powerPlans'))}</h3>` +
    (hasUltimate ? '' : `<button class="btn small" data-action="ultimate">${esc(t('addUltimate'))}</button>`) +
    `</div>${planRows}</div>` +
    `<div class="card" style="background:transparent;border:0;padding:0"><h3 class="silk">${esc(t('tools'))}</h3><div class="tools">${tools}</div></div>` +
    `<div class="card"><h3 class="silk">${esc(t('honestTitle'))}</h3><p class="note" style="margin:0">${esc(t('honest'))}</p></div>`;
}

async function setPlan(guid) {
  const ok = await attempt(() => invoke('set_power_plan', { guid }).then(() => true));
  plans = await invoke('list_power_plans');
  if (ok) toast(t('planSet'));
  render();
}

// ---------- events ----------

pageEl.addEventListener('change', (e) => {
  const box = e.target.closest('[data-cat]');
  if (box) {
    box.checked ? selected.add(box.dataset.cat) : selected.delete(box.dataset.cat);
    render();
  }
  const plan = e.target.closest('[data-plan]');
  if (plan) setPlan(plan.dataset.plan);
});

pageEl.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action], [data-toggle], [data-startup-remove], [data-uninstall], [data-tool], [data-fd]');
  if (!el || el.disabled) return;
  if (el.dataset.fd) return window.XcareForceDelete.act(el.dataset.fd, Number(el.dataset.index));
  if (el.dataset.toggle) return toggleStartup(el.dataset.toggle);
  if (el.dataset.startupRemove) return removeStartup(el.dataset.startupRemove);
  if (el.dataset.uninstall) return uninstall(el.dataset.uninstall);
  if (el.dataset.tool) return attempt(() => invoke('run_tool', { tool: el.dataset.tool }));
  const action = el.dataset.action;
  if (action.startsWith('go:')) go(action.slice(3));
  else if (action === 'check') checkAll();
  else if (action === 'clean') runClean();
  else if (action === 'admin') attempt(() => invoke('restart_as_admin'));
  else if (action === 'refresh-startup') attempt(reloadStartup);
  else if (action === 'refresh-apps') {
    apps = null;
    renderAppList();
    apps = await invoke('list_apps');
    loadIcons('apps', renderAppList);
    renderAppList();
  } else if (action === 'ultimate') {
    await attempt(() => invoke('add_ultimate_plan'));
    plans = await invoke('list_power_plans');
    render();
  } else if (action === 'scan') {
    busy = 'scan';
    lastClean = null;
    render();
    await scanJunk();
    busy = null;
    render();
  }
});

Object.assign(PAGES, {
  overview: { render: renderOverview },
  cleaner: { render: renderCleaner },
  startup: { render: renderStartup, show: () => { if (startup) attempt(reloadStartup); } },
  apps: { render: renderApps },
  optimize: { render: renderOptimize },
  forceDelete: { render: () => window.XcareForceDelete.render(pageEl) },
});

/** First look at the PC when the window opens. */
function startCare() {
  loadIcons('cleaner', repaintPage('cleaner'));
  return checkAll();
}
