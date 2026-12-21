# Xpace roadmap

## 2026-11-27 — Disk table columns

- Implemented: independent resizing of every column in Folders, Largest files
  and File types, including the size bar and final column.
- Implemented: per-view saved widths, pointer capture, keyboard adjustment,
  minimum widths, localized controls and horizontal scrolling.
- Tested: 21 frontend tests passed, including real Edge pointer/keyboard
  interactions, folder expansion, selection, navigation, reload persistence,
  English/Portuguese/Spanish labels and narrow-window scrolling.
- Delivery: 0.4.1 built and installed locally; installer, Windows registration,
  native MCP version, process response and unchanged settings verified. No public release.

## Existing delivery work

- Preserve the family v2 design, explained diagnosis and per-user installer
  already implemented in the existing working tree.
- The public release goes out with the v0.4.1 tag; broad native pixel/DPI acceptance remains pending.
- The separate Skale Games workspace validation ran but did not complete within
  ten minutes; a full result remains pending. Xpace-specific checks passed.
