# Xpace branding

Xpace uses the approved Skale Club family v2 mark: a ringed planet with one fine
highlight, in dark ink `#04070d` on a three-stop system-blue tile with 22% corners.
The gradient follows the Xtudio tile with `#6f8cff` at its midpoint.
Green is reserved for healthy status. The Skale Club organization mark stays separate.

The official source is `skaleclub-apps/design/skale-css/marks/xpace.svg`.
The exact SVG and the shared exporter are vendored in `scripts/family-design/`.
The exporter honors the nested SVG rotations required by the planet's tilted ring.

Run `powershell -NoProfile -File ./make-icon.ps1` on Windows after `npm ci`.
It regenerates every existing Tauri PNG, the multi-frame ICO, `src/logo.png`,
the 512px `icon-source.png` preview and the optional ICNS. The exporter uses the
optical placement in the SVG and enlarges it at 24 px and below. Rounded tile corners remain transparent.
The PNG is an export, not the artwork master. The build script tracks the ICO/PNG
inputs and `npm run build` checks the icon embedded in the Windows executable.

`src/skale.css` is an unmodified copy of the same upstream v2 stylesheet.
The root `data-app="xpace"` selects the signal. App-specific overrides belong in
`style.css` or the page stylesheet, using family variables. Primary controls use
dark ink; section labels use `.silk`, numerical readouts use `.readout`/Cascadia Mono.
The family specifies an Unbounded wordmark with a Segoe UI Display fallback;
Unbounded is not bundled by the shared design system.

Plan: https://app.notion.com/p/41bb7a68612181888bedeb82dafdf2c5
