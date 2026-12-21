# Changelog

## 0.4.1 — 2026-11-27

- Resize every column in Folders, Largest files and File types by dragging its
  header divider or using the arrow keys. Keep independent widths per view across
  folder expansion, navigation and app restarts, with horizontal scrolling as needed.

## 0.4.0 — 2026-11-27

- Replace the heuristic health score with prioritized evidence, explicit impact,
  next steps and visible alert criteria. Startup count, uptime, power choice and
  cleanup opportunities no longer imply a PC fault.
- Distinguish pending, unavailable and partially covered readings from no alert.
  Windows storage health failures/unknown values never become an all-clear.
- Show independent read-only checks progressively; allow retry after failures,
  refresh driver inventory and storage health, and retain expanded items and focus.
- Add English, Portuguese and Spanish explanations and tests for thresholds,
  uncertainty, progressive reads, user actions and localization.

## 0.3.0 — 2026-11-27

- Distribute a per-user Windows installer with Start Menu/Desktop shortcuts and
  standard Windows uninstallation. Store data under `%LOCALAPPDATA%/club.skale.xpace`,
  import legacy portable settings/backups without overwriting newer files, and keep
  the Windows installed-app version in sync after automatic updates.
- Adopt the Skale Club family v2 design with Xpace's system blue signal, dark ink
  on primary controls, mono section labels and numerical readouts.
- Replace the earlier folder icon with the approved ringed-planet family mark;
  regenerate Windows icons, in-app marks and the optional macOS icon from its SVG.
- Align hardware graphs, disk views, selections and dialogs with the app signal,
  simplify the sidebar footer and preserve visible keyboard focus.

## 0.2.1 — 2026-11-04

- Startup: Remove button per entry, with confirmation, backup and refresh after removal.
- Keep installed programs and other startup entries; preserve changed entries and
  protect linked files. All-user removal requires administrator access.
- English, Portuguese and Spanish text, with native and frontend removal tests.

## 0.2.0 — 2026-11-04

- Internal signed downloads and updates through a stable per-app manifest endpoint.
- Missing feeds report an error; staged packages are verified again before replacement.
- Release automation publishes the executable, signature and latest.json together.

- Duplicate finder: recursive folder search by size, sampled content and full SHA-256;
  grouped copies with paths, recoverable size, filtering and explicit selection. Recycle
  selected copies only after confirmation and native identity/content checks, keeping at
  least one verified copy per group. Includes cancellation and English/Portuguese/Spanish UI.

- Xpace is now the one Skale app for looking after a PC: it includes Xcare (overview with health
  score, cleaner, startup programs, apps, optimize, Force Delete) and Xpecs (hardware information
  with a tab per part, live sensors, benchmarks, HTML report), next to Disk space. The menu groups
  the pages under PC care, Hardware and Tools. Settings stay in `Data\xpace.json`.
- Drivers page: devices with problems, driver updates from Windows Update installed as
  administrator after a restore point, the graphics driver with a link to its maker's app, every
  installed driver, and a backup of all manufacturer drivers. Drivers never come from other sites.
- `Xpace.exe --mcp` covers everything read-only: PC status, junk, startup items, apps, power plans,
  disk space, drivers, Windows Update driver updates, system information, sensors and benchmarks.
- Finding a folder to scan is easier: a search box that completes typed paths and finds folders by
  name on every local drive, your own folders (Desktop, Documents, Downloads...), recent scans,
  Windows' modern folder picker instead of the old tree dialog, and drag and drop from Explorer.
- Delete from Folders and Largest files: select rows, move them to the Recycle Bin, or delete them
  permanently after a review that lists the apps holding the files and can close them or delete at
  restart (Xcare's force-delete engine). Protected locations are refused; totals update without a
  rescan and the header shows the space freed.
- Startup page: sort the list by name, by programs that are on first, or by where each one is set
  (this user, startup folder, all users). Windows itself starts them in no set order. The list is
  read again each time the page opens, and a Refresh button reads it on demand, so programs
  uninstalled while Xpace is open drop out.

## 0.1.0 — 2026-10-27

- Transparent product symbols without navy background tiles or decorative outer rims.
- Build inputs track the ICO/PNG artwork, and every npm build checks embedded Windows icons.
- English documentation now lists the complete five-app Skale Club family.
- Initial disk analyzer: folder tree/treemap, largest files, file-type totals, cancellation and CSV exports.
