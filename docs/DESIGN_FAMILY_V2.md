# Xpace family v2 rollout

Implemented on 2026-11-27 from the approved Recipe A in
[Design family rollout recipe](https://app.notion.com/p/41bb7a68612181888bedeb82dafdf2c5).

## Scope

The shared stylesheet is byte-for-byte v2 from `Skale-Club/skaleclub-apps` commit
`3ad6daaa1eeb48bb7d83131caf453973dfe6d362`. The HTML root opts into `xpace`:
system blue `#6f8cff`, dark ink on signal fills, navy surfaces, common controls,
minimal sidebar footer, `.silk` labels and `.readout` numerical typography.
Page styles and graph colors now derive their brand accents from these tokens.
The approved ringed-planet SVG supplies every product icon; see [branding](BRANDING.md).
The SVG exporter retains nested ring rotations and the family small-icon scales.

Xpace has no tray icon. The proposal's later Xnote-specific themes/square-component
addendum and the undecided Xvert merger are outside this rollout. Xpace remains
dark-only, as specified by its shared v2 shell. Unbounded is not bundled upstream;
the wordmark uses the documented Segoe UI Display fallback.

## Verification

- `cargo check --manifest-path src-tauri/Cargo.toml --locked`: passed.
- `cargo test --manifest-path src-tauri/Cargo.toml --release --locked`: 79 passed,
  2 explicitly ignored real-Recycle-Bin tests.
- `node --test scripts/startup.test.cjs scripts/drivers.test.cjs`: 10 passed.
- `powershell -NoProfile -File scripts/test-family-mark.ps1`: nested rotation,
  16/24px versus desktop glyph scales, transparent corners and five export sizes passed.
- All frontend JavaScript files parse; `git diff --check` passed.
- Headless Chromium with a fake Tauri bridge: 22 registered views × 3 languages
  (EN/PT/ES) × 2 window sizes (1240×800 and the 980×640 minimum) = 132 checks.
  No horizontal shell/page overflow or JavaScript errors. Primary text resolved
  to RGB(4,7,13), numerical readouts to Cascadia Mono, and the language selector
  retained its 2px keyboard focus outline. Synthetic sensor samples exercised
  canvas color/fade rendering.

These browser checks use fixture data; they do not exercise native Windows actions.
Screenshots from that run are explicitly previews with test data. Native build
and desktop review evidence is recorded in the task's Journal entry. This visual
rollout does not change the native cleaning, deletion, drivers or startup engines.

## Distribution

The owner subsequently requested discontinuing portable distribution. Version 0.3.0 now
uses a per-user NSIS installer, Windows uninstall registration and separate user-scoped
data. It is installed on this PC with the same family v2 visuals; see
[installation and verification evidence](WINDOWS_INSTALLATION.md). No tag, remote merge
or public release has been published. Follow [the release process](DEVELOPMENT.md#publish-a-release)
when publishing a new version.
