# Windows installation — 0.3.0

Portable distribution was discontinued at the owner's explicit request on 2026-11-27.
`npm run build` now creates an NSIS per-user installer. New installations use the setup
package; the single executable is retained only as the signed automatic-update payload.

## Installation and storage

- Package: `src-tauri/target/release/bundle/nsis/Xpace_0.3.0_x64-setup.exe`.
- Windows registration: HKCU `Software/Microsoft/Windows/CurrentVersion/Uninstall/Xpace`.
- This PC: `%LOCALAPPDATA%/Programs/Xpace`, including `uninstall.exe`.
- Desktop and Start Menu shortcuts are managed by the installer.
- Data: `%LOCALAPPDATA%/club.skale.xpace`, including settings, reports, exports,
  driver backups, startup backups and any custom update feed.
- `storage.rs` imports recognized legacy `Data` contents once without overwriting newer
  destination files. Linked trees are rejected; files are published atomically. Originals
  are retained. For this PC's conversion, the old program and legacy data were archived
  in the task workspace after migration was verified, leaving no `Data` beside the program.
- Normal Windows uninstall preserves user data; the uninstaller offers an explicit data
  deletion option. No auto-start entry or elevated installation is required.

The installer uses Tauri's default template, with no custom hooks. See the official
[Windows installer guide](https://v2.tauri.app/distribute/windows-installer/) and
[NSIS configuration](https://v2.tauri.app/reference/config/#nsisconfig).

## Updates

The existing signature verification and six-hour checks remain. The signed internal
update replaces the one installed binary in its writable per-user directory, keeping
the uninstaller and user data. On startup, only the existing current-user Xpace uninstall
record with the matching publisher and canonical program location is updated to the new
compiled version. It does not create a Windows installation record for standalone copies.
The release workflow publishes the setup package plus the compatible internal update
payload, signature and manifest. No release/tag was published during this task.

## Evidence from this PC

- Cargo check passed; 83 release Rust tests passed, 2 real-Recycle-Bin tests ignored.
- 10 startup/driver frontend tests passed; release workflow YAML and changed scripts parse.
- NSIS build succeeded; embedded icon verification passed at seven sizes.
- A fresh installation under the task's `work/` registered version 0.3.0 and an uninstaller.
  Silent uninstall removed that program and registration while preserving a sentinel in
  user app data. The successful install/uninstall test was then repeated as one full check.
- The installed executable matches the build byte-for-byte except Tauri's expected
  three-byte `UNK` → `NSS` bundle marker. No other bytes differ.
- Final installation registered Xpace 0.3.0 at the correct local program location; both
  shortcuts point there. The local GUI process is open and responding.
- Native MCP `app_info` returned version 0.3.0 and the separate user data path. Migrated
  `xpace.json` matches its original SHA256. A deliberately stale installed-app version
  was refreshed to 0.3.0 by the app's normal initialization.
- Setup SHA256: `0A53EB78F3ADA9818720FF66210EEB45F2C7EFB2C261146213517A4573A043E6`.
- Installed executable SHA256: `D2656796077EA4CD578E891AF6DE058F103ED6EAAC8FB2DB8B754470672CA181`.

This validates local setup, normal uninstallation, migration, registration refresh and
startup. A production signed update download was not published/exercised; signature and
replacement behavior remain covered by the existing updater tests. Native pixel/DPI
acceptance from the design rollout remains separate.
