$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'family-design/render-mark.ps1')
# A point on an asymmetric path must rotate about the SVG center, not the origin.
[xml]$fixture = '<svg><g transform="rotate(-90 12 12)"><path d="M2 12 L12 12 L12 14"/></g></svg>'
$base = @{ fill = '#04070d'; stroke = 'none'; 'stroke-width' = '1'; opacity = 1.0 }
$shapes = @(Get-MarkShapes $fixture.svg $base)
$points = $shapes[0].Path.PathPoints
if ([math]::Abs($points[0].X - 12) -gt 0.001 -or [math]::Abs($points[0].Y - 22) -gt 0.001) {
    throw 'Nested SVG rotation did not preserve the authored coordinates.'
}
$shapes[0].Path.Dispose()
if ((Get-MarkScale 16 0) -ne 0.74 -or (Get-MarkScale 24 0) -ne 0.74 -or (Get-MarkScale 32 0) -ne 0.64) {
    throw 'Family icon scales regressed.'
}
foreach ($size in 16,24,32,128,256) {
    $bitmap = New-MarkBitmap -App xpace -Size $size
    if ($bitmap.Width -ne $size -or $bitmap.Height -ne $size -or $bitmap.GetPixel(0,0).A -ne 0) {
        throw "Invalid ${size}px icon dimensions or transparent corners."
    }
    $bitmap.Dispose()
}
Write-Host 'PASS: nested rotation, family scales and five rendered icon sizes.'
