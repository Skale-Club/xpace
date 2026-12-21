'use strict';

// Read-only, deterministic interpretation of evidence. No score or system actions.
((root) => {
  const GB = 1024 ** 3, MB = 1024 ** 2;
  const LIMITS = Object.freeze({ diskCritical: 10 * GB, diskWarning: 30 * GB, diskRatio: .10, memory: 90, cleanup: 100 * MB });
  const finite = (value) => typeof value === 'number' && Number.isFinite(value);
  const quantity = (number) => ({ number });
  const size = (bytes) => ({ bytes });
  function build({ status, junk, startup, plans, drivers, checks = {} } = {}) {
    const findings = [];
    const add = (id, level, evidence, params, impact, next, action = null, rule = null) =>
      findings.push({ id, level, title: `dx_${id}`, evidence: `dx_${evidence}`, params, impact: `dx_${impact}`, next: `dx_${next}`, action, rule: rule && `dx_${rule}` });
    const unknown = (id, state, page = null) => add(id, 'unknown', state === 'pending' ? 'pending' : 'unavailable', {}, 'unknownImpact', 'retryNext', page);
    const page = (id, label = 'review') => ({ page: id, label: `dx_${label}` });
    const tool = (id, label) => ({ tool: id, label: `dx_${label}` });
    const statusState = checks.status || (status ? 'ready' : 'unavailable');
    if (!status || !finite(status.total) || status.total <= 0 || !finite(status.free) || status.free < 0 || status.free > status.total) {
      unknown('space', statusState);
    } else {
      const level = status.free < LIMITS.diskCritical ? 'bad'
        : status.free < LIMITS.diskWarning && status.free / status.total < LIMITS.diskRatio ? 'warn' : 'ok';
      add('space', level, 'spaceEvidence', { free: size(status.free), total: size(status.total), percent: quantity(Math.round(status.free / status.total * 100)) },
        level === 'ok' ? 'spaceFineImpact' : 'spaceImpact', level === 'ok' ? 'spaceFineNext' : 'spaceNext', page('space', 'openSpace'), 'spaceRule');
    }

    const health = status?.diskHealth;
    if (health?.problems?.length) {
      add('disks', health.critical ? 'bad' : 'warn', 'disksEvidence', { names: health.problems.join(', ') }, 'disksImpact', 'disksNext', page('storage', 'openDisks'));
      if (health.state === 'partial') findings.at(-1).coverage = { n: quantity(health.checked), missing: quantity(health.unknown) };
    } else if (health?.state === 'ready' && health.checked > 0 && health.unknown === 0) {
      add('disks', 'ok', 'disksFineEvidence', { n: quantity(health.checked) }, 'disksFineImpact', 'disksFineNext', page('storage', 'openDisks'));
    } else {
      unknown('disks', health?.state === 'pending' ? 'pending' : statusState === 'pending' ? 'pending' : 'unavailable', page('storage', 'openDisks'));
      if (health?.state === 'partial') {
        const item = findings.at(-1);
        item.evidence = 'dx_disksPartial'; item.params = { n: quantity(health.checked), missing: quantity(health.unknown) };
      }
    }

    const memory = status?.memoryLoad;
    if (!finite(memory) || memory < 0 || memory > 100) unknown('memory', statusState);
    else add('memory', memory >= LIMITS.memory ? 'warn' : 'ok', 'memoryEvidence', { n: quantity(memory) },
      memory >= LIMITS.memory ? 'memoryImpact' : 'memoryFineImpact', 'memoryNext', tool('taskmgr', 'openTaskManager'), 'memoryRule');

    if (drivers?.state !== 'ready' || !Array.isArray(drivers.problems)) unknown('drivers', drivers?.state, page('drivers', 'openDrivers'));
    else {
      const problems = drivers.problems.filter(p => finite(p.code) && p.code > 0 && p.code !== 22 && p.code !== 45);
      add('drivers', problems.length ? 'warn' : 'ok', problems.length ? 'driversEvidence' : 'driversFineEvidence', { n: quantity(problems.length) },
        problems.length ? 'driversImpact' : 'driversFineImpact', problems.length ? 'driversNext' : 'driversFineNext', page('drivers', 'openDrivers'));
    }

    if (!Array.isArray(junk)) unknown('cleanup', checks.junk);
    else {
      const eligible = junk.filter(c => c.default && !c.locked && finite(c.bytes) && c.bytes >= 0).reduce((sum, c) => sum + c.bytes, 0);
      add('cleanup', eligible >= LIMITS.cleanup ? 'info' : 'ok', 'cleanupEvidence', { size: size(eligible) }, 'cleanupImpact', 'cleanupNext', page('cleaner', 'reviewCleanup'));
    }

    if (!Array.isArray(startup)) unknown('startup', checks.startup);
    else {
      const on = startup.filter(s => s.enabled).length;
      add('startup', 'info', 'startupEvidence', { n: quantity(on) }, 'startupImpact', 'startupNext', page('startup', 'openStartup'));
    }

    if (!status || !finite(status.uptime) || status.uptime < 0) unknown('uptime', statusState);
    else add('uptime', 'info', 'uptimeEvidence', { time: { duration: status.uptime } }, 'uptimeImpact', 'uptimeNext');

    const active = Array.isArray(plans) && plans.find(p => p.active);
    if (!active) unknown('power', checks.plans);
    else add('power', 'info', 'powerEvidence', { name: String(active.name || active.guid || '') },
      active.guid === 'a1841308-3541-4fab-bc81-f71556f20b4a' ? 'powerSaverImpact' : 'powerImpact', 'powerNext', page('optimize', 'openPower'));

    const order = { bad: 0, warn: 1, unknown: 2, info: 3, ok: 4 };
    findings.sort((a, b) => order[a.level] - order[b.level]);
    return {
      findings,
      alerts: findings.filter(f => f.level === 'bad' || f.level === 'warn').length,
      unknown: findings.filter(f => f.level === 'unknown' || f.coverage).length,
      opportunities: findings.filter(f => f.level === 'info' && f.id === 'cleanup').length,
      checked: findings.filter(f => f.level !== 'unknown' && !f.coverage).length,
    };
  }
  const api = Object.freeze({ build, LIMITS });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XpaceDiagnosis = api;
})(typeof window === 'undefined' ? globalThis : window);
