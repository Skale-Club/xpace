# Export the official Xpace family SVG at the family glyph scales.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'scripts/family-design/render-mark.ps1')
$icons = Join-Path $PSScriptRoot 'src-tauri/icons'
foreach ($file in Get-ChildItem -LiteralPath $icons -Filter '*.png') {
    # Existing Tauri/Windows export sizes; preserve their filenames.
    $image = [System.Drawing.Image]::FromFile($file.FullName)
    $size = $image.Width
    $image.Dispose()
    Save-MarkPng -App xpace -Size $size -Path $file.FullName
}
Save-MarkIco -App xpace -Sizes 16,24,32,48,64,128,256 -Path (Join-Path $icons 'icon.ico')
Save-MarkPng -App xpace -Size 128 -Path (Join-Path $PSScriptRoot 'src/logo.png')
Save-MarkPng -App xpace -Size 512 -Path (Join-Path $PSScriptRoot 'icon-source.png')
# Keep Tauri's optional macOS asset consistent with the same SVG-derived artwork.
$node = (Get-Command node -ErrorAction Stop).Source
& $node (Join-Path $PSScriptRoot 'node_modules/@tauri-apps/cli/tauri.js') icon (Join-Path $PSScriptRoot 'icon-source.png') --output (Join-Path $icons 'generated')
if ($LASTEXITCODE -ne 0) { throw 'Tauri icon export failed.' }
Copy-Item -LiteralPath (Join-Path $icons 'generated/icon.icns') -Destination (Join-Path $icons 'icon.icns') -Force
$generated = [System.IO.Path]::GetFullPath((Join-Path $icons 'generated'))
if ($generated -ne [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'src-tauri/icons/generated'))) { throw 'Unexpected output path.' }
Remove-Item -LiteralPath $generated -Recurse -Force
Write-Host 'Xpace family icons regenerated from the official SVG.'
