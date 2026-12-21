# Xpace work journal

Earlier work is preserved in CHANGELOG.md and the Skale Club Apps Notion Journal.

## 2026-11-27 — Resize every disk table column

- Request: make every column in the disk-space lists manually resizable.
- Changed: shared table-columns.js controller and localized header separators
  in Folders, Largest files and File types. Each view saves its own widths in
  WebView LocalStorage. Expanding a folder, selecting rows, switching views and
  reopening the app preserve widths. Wider tables use the page's horizontal
  scrollbar. Arrow keys resize by 10 px, Shift by 50 px; Home uses the minimum.
- Tests: 21 frontend tests passed. The Edge browser fixture uses actual page
  rendering, verifies all seven folder dividers independently, and covers the
  other two tables, tree expansion, selection, navigation, reload, localization,
  keyboard limits and 980 px window scrolling. No native deletion/reveal command
  is called by resizing. Syntax and git whitespace checks passed.
- Delivery: local 0.4.1 build and NSIS installation passed. Windows registration
  and native MCP app_info report 0.4.1; the installed app is open and responding.
  Settings SHA256 is unchanged. The installed executable matches the build except
  the expected three-byte NSIS bundle marker. Existing
  uncommitted work was preserved; no public release, tag, push or merge requested.
- Decision: ordinary UI implementation; no new architectural ADR.
- Evidence: scripts/columns.browser.test.cjs; npm run build; seven-size embedded
  icon verification; native MCP app_info; HKCU uninstall registration. Setup SHA256:
  C66666241328CC85D64B00B655638EEF0290D07C4F993CF86D71A01D2E852881.
  Previous executable/settings backup:
  C:/Users/Vanildo/.codex/tmp/xpace-columns-20261127-636d70a2.
- Not run: manual drag acceptance inside the native WebView; Rust tests were not
  rerun because no Rust behavior changed. Real Edge interactions passed on the
  actual frontend with fixture native responses.
- Workspace check: Skale Games tools/validate.ps1 was run and stopped after ten
  minutes without a final report. No pass/fail verdict is claimed for that
  separate monorepo; Xpace-specific checks passed.
- Notion: synchronized and read back in the existing Skale Club Apps Journal,
  https://app.notion.com/p/425b7a68612181f19bd5f2bda829b31e; Current State updated
  to installed Xpace 0.4.1. This is a local installation, not a public release.
- Next: owner use of the installed resizable disk tables. Public release remains pending.
