<#
.SYNOPSIS
  Renders an app's family mark (marks/<app>.svg) to PNG and ICO files, so apps never redraw marks by hand.

.DESCRIPTION
  Dot-source this file from an app's make-icon.ps1, then call Save-MarkPng / Save-MarkIco.
  The SVG's <rect> is the tile; everything inside the transformed <g> is the glyph, drawn on a
  24-unit grid. The outer group supplies the authored desktop placement. Small icons enlarge it
  by the family 74:64 ratio. An explicit -Scale replaces the glyph scale while keeping its relative
  offset (0.80 home-screen icons, 0.78 with -Bleed on icons the OS masks).
  Supports rect, circle, path (M L H V C S Q T Z, absolute and relative) and inherited
  fill, stroke, stroke-width, stroke-linejoin and stroke-linecap. Needs only Windows PowerShell.

.EXAMPLE
  . "$HOME\Dev\skaleclub-apps\design\skale-css\render-mark.ps1"
  Save-MarkPng -App xnote -Size 128 -Path src\logo.png
  Save-MarkIco -App xnote -Sizes 16,24,32,48,64,256 -Path src-tauri\icons\icon.ico
#>

Add-Type -AssemblyName System.Drawing
$script:MarksDir = Join-Path $PSScriptRoot 'marks'

function Get-MarkScale([int]$Size, [double]$Scale) {
    if ($Scale -gt 0) { return $Scale }
    if ($Size -le 24) { return 0.74 }
    0.64
}

function ConvertTo-MarkColor([string]$value) {
    if (-not $value -or $value -eq 'none') { return $null }
    [System.Drawing.ColorTranslator]::FromHtml($value)
}

# SVG elliptical arc (endpoint form, SVG spec F.6) as cubic Bezier segments of at most 90 degrees.
function Add-MarkArc($path, [double]$x1, [double]$y1, [double]$rx, [double]$ry, [double]$deg, [bool]$large, [bool]$sweep, [double]$x2, [double]$y2) {
    if ($rx -eq 0 -or $ry -eq 0) { $path.AddLine([single]$x1, [single]$y1, [single]$x2, [single]$y2); return }
    $rx = [math]::Abs($rx); $ry = [math]::Abs($ry)
    $phi = $deg * [math]::PI / 180; $cos = [math]::Cos($phi); $sin = [math]::Sin($phi)
    $dx = ($x1 - $x2) / 2; $dy = ($y1 - $y2) / 2
    $x1p = $cos * $dx + $sin * $dy; $y1p = -$sin * $dx + $cos * $dy
    $lambda = ($x1p * $x1p) / ($rx * $rx) + ($y1p * $y1p) / ($ry * $ry)
    if ($lambda -gt 1) { $rx *= [math]::Sqrt($lambda); $ry *= [math]::Sqrt($lambda) }
    $num = $rx * $rx * $ry * $ry - $rx * $rx * $y1p * $y1p - $ry * $ry * $x1p * $x1p
    $den = $rx * $rx * $y1p * $y1p + $ry * $ry * $x1p * $x1p
    $coef = [math]::Sqrt([math]::Max(0, $num / $den)); if ($large -eq $sweep) { $coef = -$coef }
    $cxp = $coef * $rx * $y1p / $ry; $cyp = -$coef * $ry * $x1p / $rx
    $cx = $cos * $cxp - $sin * $cyp + ($x1 + $x2) / 2; $cy = $sin * $cxp + $cos * $cyp + ($y1 + $y2) / 2
    $angle = { param($ux, $uy, $vx, $vy) $a = [math]::Atan2($ux * $vy - $uy * $vx, $ux * $vx + $uy * $vy); $a }
    $t1 = & $angle 1 0 (($x1p - $cxp) / $rx) (($y1p - $cyp) / $ry)
    $dt = & $angle (($x1p - $cxp) / $rx) (($y1p - $cyp) / $ry) ((-$x1p - $cxp) / $rx) ((-$y1p - $cyp) / $ry)
    if (-not $sweep -and $dt -gt 0) { $dt -= 2 * [math]::PI } elseif ($sweep -and $dt -lt 0) { $dt += 2 * [math]::PI }
    $n = [math]::Max(1, [math]::Ceiling([math]::Abs($dt) / ([math]::PI / 2))); $step = $dt / $n
    $k = 4 / 3 * [math]::Tan($step / 4)
    $pt = { param($t) @(($cx + $rx * [math]::Cos($t) * $cos - $ry * [math]::Sin($t) * $sin), ($cy + $rx * [math]::Cos($t) * $sin + $ry * [math]::Sin($t) * $cos)) }
    $dv = { param($t) @((-$rx * [math]::Sin($t) * $cos - $ry * [math]::Cos($t) * $sin), (-$rx * [math]::Sin($t) * $sin + $ry * [math]::Cos($t) * $cos)) }
    for ($j = 0; $j -lt $n; $j++) {
        $ta = $t1 + $j * $step; $tb = $ta + $step
        $a = & $pt $ta; $b = & $pt $tb; $da = & $dv $ta; $db = & $dv $tb
        $path.AddBezier([single]$a[0], [single]$a[1], [single]($a[0] + $k * $da[0]), [single]($a[1] + $k * $da[1]),
            [single]($b[0] - $k * $db[0]), [single]($b[1] - $k * $db[1]), [single]$b[0], [single]$b[1])
    }
}

function ConvertTo-MarkPath([string]$d) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath ([System.Drawing.Drawing2D.FillMode]::Winding)
    $tokens = [regex]::Matches($d, '[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?') | ForEach-Object { $_.Value }
    $i = 0; $cmd = ''; $x = 0.0; $y = 0.0; $sx = 0.0; $sy = 0.0; $cx = $null; $cy = $null; $qx = $null; $qy = $null; $prev = ''
    while ($i -lt $tokens.Count) {
        if ($tokens[$i] -match '^[A-Za-z]$') { $cmd = $tokens[$i]; $i++ }
        $rel = $cmd -cmatch '^[a-z]$'
        $ox = if ($rel) { $x } else { 0 }; $oy = if ($rel) { $y } else { 0 }
        switch -CaseSensitive ($cmd.ToUpper()) {
            'M' {
                $x = $ox + [double]$tokens[$i]; $y = $oy + [double]$tokens[$i + 1]; $i += 2
                $path.StartFigure(); $sx = $x; $sy = $y
                $cmd = if ($rel) { 'l' } else { 'L' }
            }
            'L' { $nx = $ox + [double]$tokens[$i]; $ny = $oy + [double]$tokens[$i + 1]; $i += 2; $path.AddLine([single]$x, [single]$y, [single]$nx, [single]$ny); $x = $nx; $y = $ny }
            'H' { $nx = $ox + [double]$tokens[$i]; $i++; $path.AddLine([single]$x, [single]$y, [single]$nx, [single]$y); $x = $nx }
            'V' { $ny = $oy + [double]$tokens[$i]; $i++; $path.AddLine([single]$x, [single]$y, [single]$x, [single]$ny); $y = $ny }
            'C' {
                $p = 0..5 | ForEach-Object { [double]$tokens[$i + $_] }; $i += 6
                $x1 = $ox + $p[0]; $y1 = $oy + $p[1]; $x2 = $ox + $p[2]; $y2 = $oy + $p[3]; $nx = $ox + $p[4]; $ny = $oy + $p[5]
                $path.AddBezier([single]$x, [single]$y, [single]$x1, [single]$y1, [single]$x2, [single]$y2, [single]$nx, [single]$ny)
                $cx = $x2; $cy = $y2; $x = $nx; $y = $ny
            }
            'S' {
                $p = 0..3 | ForEach-Object { [double]$tokens[$i + $_] }; $i += 4
                if ($prev -in 'C', 'S') { $x1 = 2 * $x - $cx; $y1 = 2 * $y - $cy } else { $x1 = $x; $y1 = $y }
                $x2 = $ox + $p[0]; $y2 = $oy + $p[1]; $nx = $ox + $p[2]; $ny = $oy + $p[3]
                $path.AddBezier([single]$x, [single]$y, [single]$x1, [single]$y1, [single]$x2, [single]$y2, [single]$nx, [single]$ny)
                $cx = $x2; $cy = $y2; $x = $nx; $y = $ny
            }
            { $_ -in 'Q', 'T' } {
                if ($_ -eq 'Q') { $p = 0..3 | ForEach-Object { [double]$tokens[$i + $_] }; $i += 4; $qx = $ox + $p[0]; $qy = $oy + $p[1]; $nx = $ox + $p[2]; $ny = $oy + $p[3] }
                else {
                    $p = 0..1 | ForEach-Object { [double]$tokens[$i + $_] }; $i += 2
                    if ($prev -in 'Q', 'T') { $qx = 2 * $x - $qx; $qy = 2 * $y - $qy } else { $qx = $x; $qy = $y }
                    $nx = $ox + $p[0]; $ny = $oy + $p[1]
                }
                $path.AddBezier([single]$x, [single]$y, [single]($x + 2 / 3 * ($qx - $x)), [single]($y + 2 / 3 * ($qy - $y)),
                    [single]($nx + 2 / 3 * ($qx - $nx)), [single]($ny + 2 / 3 * ($qy - $ny)), [single]$nx, [single]$ny)
                $x = $nx; $y = $ny
            }
            'A' {
                $p = 0..6 | ForEach-Object { [double]$tokens[$i + $_] }; $i += 7
                $nx = $ox + $p[5]; $ny = $oy + $p[6]
                Add-MarkArc $path $x $y $p[0] $p[1] $p[2] ($p[3] -ne 0) ($p[4] -ne 0) $nx $ny
                $x = $nx; $y = $ny
            }
            'Z' { $path.CloseFigure(); $x = $sx; $y = $sy }
            default { throw "render-mark: unsupported path command '$cmd' in: $d" }
        }
        $prev = $cmd.ToUpper()
    }
    $path
}

function Get-MarkShapes([System.Xml.XmlElement]$node, [hashtable]$style) {
    foreach ($child in $node.ChildNodes) {
        if ($child -isnot [System.Xml.XmlElement]) { continue }
        $s = $style.Clone()
        foreach ($attr in 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap') {
            if ($child.HasAttribute($attr)) { $s[$attr] = $child.GetAttribute($attr) }
        }
        if ($child.HasAttribute('opacity')) { $s['opacity'] = [double]$s['opacity'] * [double]$child.GetAttribute('opacity') }
        switch ($child.LocalName) {
            'g' {
                foreach ($shape in Get-MarkShapes $child $s) {
                    if ($child.HasAttribute('transform')) {
                        $transform = $child.GetAttribute('transform')
                        if ($transform -notmatch '^rotate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)$') {
                            throw "render-mark: unsupported nested transform '$transform'"
                        }
                        $matrix = New-Object System.Drawing.Drawing2D.Matrix
                        $point = New-Object System.Drawing.PointF ([single]$Matches[2]), ([single]$Matches[3])
                        $matrix.RotateAt([single]$Matches[1], $point)
                        $shape.Path.Transform($matrix)
                        $matrix.Dispose()
                    }
                    $shape
                }
            }
            'path' { @{ Path = ConvertTo-MarkPath $child.GetAttribute('d'); Style = $s } }
            'circle' {
                $p = New-Object System.Drawing.Drawing2D.GraphicsPath
                $r = [double]$child.GetAttribute('r')
                $p.AddEllipse([single]([double]$child.GetAttribute('cx') - $r), [single]([double]$child.GetAttribute('cy') - $r), [single](2 * $r), [single](2 * $r))
                @{ Path = $p; Style = $s }
            }
            default { throw "render-mark: unsupported glyph element <$($child.LocalName)>" }
        }
    }
}

# The tile fill: a flat color, or url(#id) pointing at a <linearGradient> in <defs> whose x1/y1/x2/y2 are
# fractions of the tile (objectBoundingBox) and whose <stop>s give offset and stop-color.
function New-MarkTileBrush([xml]$svg, [string]$fill, [double]$big) {
    if ($fill -notmatch '^url\(#([A-Za-z][\w-]*)\)$') { return New-Object System.Drawing.SolidBrush (ConvertTo-MarkColor $fill) }
    $id = $Matches[1]
    $grad = $svg.svg.defs.linearGradient | Where-Object { $_.id -eq $id } | Select-Object -First 1
    if (-not $grad) { throw "render-mark: gradient #$id not found" }
    $num = { param($v, $d) if ($v) { [double]$v } else { $d } }
    $p1 = New-Object System.Drawing.PointF ([single]((& $num $grad.x1 0) * $big)), ([single]((& $num $grad.y1 0) * $big))
    $p2 = New-Object System.Drawing.PointF ([single]((& $num $grad.x2 1) * $big)), ([single]((& $num $grad.y2 0) * $big))
    $stops = @($grad.stop)
    if ($stops.Count -lt 2) { throw "render-mark: gradient #$id needs at least two stops" }
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $p1, $p2, (ConvertTo-MarkColor $stops[0].'stop-color'), (ConvertTo-MarkColor $stops[-1].'stop-color')
    $blend = New-Object System.Drawing.Drawing2D.ColorBlend $stops.Count
    $blend.Colors = [System.Drawing.Color[]]($stops | ForEach-Object { ConvertTo-MarkColor $_.'stop-color' })
    $blend.Positions = [single[]]($stops | ForEach-Object { [single][double]$_.offset })
    $brush.InterpolationColors = $blend
    $brush
}

function New-MarkBitmap {
    param([Parameter(Mandatory)][string]$App, [Parameter(Mandatory)][int]$Size, [double]$Scale = 0, [switch]$Bleed)
    $file = Join-Path $script:MarksDir "$App.svg"
    if (-not (Test-Path $file)) { throw "render-mark: no mark at $file" }
    [xml]$svg = Get-Content -Raw -LiteralPath $file
    $rect = $svg.svg.rect
    $glyphGroup = $svg.svg.g
    $placement = $glyphGroup.GetAttribute('transform')
    $number = '-?(?:\d+(?:\.\d+)?|\.\d+)'
    if ($placement -notmatch "^translate\(($number) ($number)\) scale\(($number)\)$") {
        throw "render-mark: expected translate(x y) scale(s) for '$App'"
    }
    $svgX = [double]$Matches[1]
    $svgY = [double]$Matches[2]
    $svgScale = [double]$Matches[3]
    if ($svgScale -le 0) { throw "render-mark: glyph scale must be positive for '$App'" }
    $resize = if ($Scale -gt 0) { $Scale / $svgScale } else { (Get-MarkScale $Size 0) / 0.64 }

    $ss = 8; $big = $Size * $ss; $u = $big / 24.0
    $bmp = New-Object System.Drawing.Bitmap $big, $big, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([System.Drawing.Color]::Transparent)

    $tileBrush = New-MarkTileBrush $svg $rect.fill $big
    if ($Bleed) { $g.FillRectangle($tileBrush, 0, 0, $big, $big) }
    else {
        $d = [double]$rect.rx * $u * 2
        $tile = New-Object System.Drawing.Drawing2D.GraphicsPath
        $tile.AddArc(0, 0, $d, $d, 180, 90); $tile.AddArc($big - $d, 0, $d, $d, 270, 90)
        $tile.AddArc($big - $d, $big - $d, $d, $d, 0, 90); $tile.AddArc(0, $big - $d, $d, $d, 90, 90)
        $tile.CloseFigure(); $g.FillPath($tileBrush, $tile)
    }

    $k = $svgScale * $resize * $u
    $x = (12 + ($svgX - 12) * $resize) * $u
    $y = (12 + ($svgY - 12) * $resize) * $u
    $matrix = New-Object System.Drawing.Drawing2D.Matrix ([single]$k), 0, 0, ([single]$k), ([single]$x), ([single]$y)
    $base = @{ 'fill' = '#000000'; 'stroke' = 'none'; 'stroke-width' = '1'; 'stroke-linejoin' = 'miter'; 'stroke-linecap' = 'butt'; 'opacity' = 1.0 }
    foreach ($shape in Get-MarkShapes $glyphGroup $base) {
        $shape.Path.Transform($matrix)
        $alpha = [int][math]::Round(255 * [double]$shape.Style['opacity'])
        $fill = ConvertTo-MarkColor $shape.Style['fill']
        if ($fill) { $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb($alpha, $fill))), $shape.Path) }
        $stroke = ConvertTo-MarkColor $shape.Style['stroke']
        if ($stroke) { $stroke = [System.Drawing.Color]::FromArgb($alpha, $stroke) }
        if ($stroke) {
            $pen = New-Object System.Drawing.Pen $stroke, ([single]([double]$shape.Style['stroke-width'] * $k))
            $pen.LineJoin = @{ miter = 'Miter'; round = 'Round'; bevel = 'Bevel' }[$shape.Style['stroke-linejoin']]
            $cap = @{ butt = 'Flat'; round = 'Round'; square = 'Square' }[$shape.Style['stroke-linecap']]
            $pen.StartCap = $cap; $pen.EndCap = $cap
            $g.DrawPath($pen, $shape.Path)
        }
    }
    $g.Dispose()

    $out = New-Object System.Drawing.Bitmap $Size, $Size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $h = [System.Drawing.Graphics]::FromImage($out)
    $h.InterpolationMode = 'HighQualityBicubic'; $h.PixelOffsetMode = 'HighQuality'
    $h.DrawImage($bmp, 0, 0, $Size, $Size)
    $h.Dispose(); $bmp.Dispose()
    $out
}

function Save-MarkPng {
    param([Parameter(Mandatory)][string]$App, [Parameter(Mandatory)][int]$Size, [Parameter(Mandatory)][string]$Path, [double]$Scale = 0, [switch]$Bleed)
    $m = New-MarkBitmap -App $App -Size $Size -Scale $Scale -Bleed:$Bleed
    $m.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png); $m.Dispose()
}

function Save-MarkIco {
    param([Parameter(Mandatory)][string]$App, [Parameter(Mandatory)][int[]]$Sizes, [Parameter(Mandatory)][string]$Path)
    $frames = foreach ($s in $Sizes) {
        $m = New-MarkBitmap -App $App -Size $s; $ms = New-Object System.IO.MemoryStream
        $m.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $m.Dispose()
        , @($s, $ms.ToArray())
    }
    $fs = [System.IO.File]::Create($Path); $w = New-Object System.IO.BinaryWriter $fs
    $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$frames.Count)
    $offset = 6 + 16 * $frames.Count
    foreach ($f in $frames) {
        $dim = if ($f[0] -ge 256) { 0 } else { $f[0] }
        $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
        $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$f[1].Length); $w.Write([uint32]$offset)
        $offset += $f[1].Length
    }
    foreach ($f in $frames) { $w.Write($f[1]) }
    $w.Dispose()
}
