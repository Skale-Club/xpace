# Explained diagnosis — 0.4.0

Overview replaces the old heuristic 0–100 health score with priorities based on
explicit readings. It is a read-only entry point: each finding includes evidence,
impact, a next step and, where relevant, an action opening a review page or a named
Windows tool. Checking never cleans, installs drivers, changes startup entries,
changes a power plan or restarts the PC.

## Interpretation

`src/diagnosis.js` is a deterministic model, separate from the DOM and native commands.
It classifies eight areas as priority, attention, not verified, information or no alert.
The summary counts confirmed alerts and unavailable/partial checks, not overall health.
Unavailable evidence keeps the summary incomplete; an all-unknown check never turns green.

- System drive: priority below 10 binary GB. Attention below 30 GB when less than 10%
  is free. Low percentage alone does not flag a large drive with substantial free space.
  Capacity/available-size failures or invalid values remain unverified.
- Memory: attention from 90% in the current reading, explicitly qualified as a snapshot.
  It does not identify an app responsible or establish persistent slowness. Missing
  Windows memory readings are null, not zero.
- Drive health: `MSFT_PhysicalDisk.HealthStatus` 0/1/2 mean healthy/warning/unhealthy;
  5, missing/unsupported values, empty results and query failures do not mean healthy.
  Partial coverage is visible even if a confirmed problem is already a priority.
  See [Microsoft's provider documentation](https://learn.microsoft.com/en-us/windows-hardware/drivers/storage/msft-physicaldisk).
- Drivers: inventory reports of active-device problems produce attention. Disabled (22)
  and disconnected (45) devices do not. Pending/failed inventory is not zero problems;
  no reported problem does not claim every driver is current.
- Cleanup: default, accessible eligible categories from 100 MB are an opportunity.
  Optional/locked categories and invalid sizes are excluded. Cache size is not a health
  or performance measure; the action opens review and preserves the existing confirmation.
- Startup count, uptime and power choice are context. They do not generate invented
  performance penalties. Per-program startup impact is explicitly unmeasured.

These thresholds are Xpace review criteria, not universal Windows requirements.
Interpretation text is localized in `diagnosis-i18n.js` for EN/PT/ES.

## Read lifecycle and interaction

Overview shows independent results progressively. Failed reads finish with an unavailable
state rather than leaving the whole check stuck. Manual verification refreshes device
inventory and requests a fresh storage-provider reading. Driver inventory requests are
coalesced while one is in flight. Native drive queries run on a COM thread and emit pending
and final `drive-health` evidence; known provider failure is never converted to an empty
all-clear list. The compatibility `unhealthyDisks` field remains in MCP status, with added
`diskHealth` coverage/state and nullable `memoryLoad`.

Native details/summary controls expose keyboard interaction. Priority/attention/unverified
items start expanded, and informational/no-alert items start collapsed. User expansion,
keyboard focus and scroll survive harmless background updates. Small-height windows use
normal document flow instead of a sticky summary that could hide its controls.

## Validation

- 20 frontend tests passed, including 10 new diagnosis/locale/progressive/error-path tests.
- 86 release Rust tests passed; 2 real-Recycle-Bin tests remain explicitly ignored. New
  provider tests cover empty, unknown/missing, partial, warning and critical readings.
- 132 headless fixture layout checks passed: 22 registered routes × EN/PT/ES × 1240×800
  and the 980×640 minimum. No JS errors or shell/page horizontal overflow.
- Browser interaction checks passed for disclosure controls, review navigation, explicit
  Task Manager action, delayed unavailable/ready health events, partial coverage, retained
  focus and escaping reported names. Merely opening/checking Overview invoked no mutation.
- Existing primary-color, mono-readout and footer keyboard-focus checks passed.

Fixture screenshots are previews with test data. They do not substitute for native pixel,
DPI or provider coverage on every Windows device. Setup, upgrade and native MCP evidence
for this local delivery is recorded in the Journal entry. No public release was published.
