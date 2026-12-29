# Original 32px atlas for the shared copper hopper UVs.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$tile = [Drawing.Bitmap]::new(32,32)
$palette = '412330','693422','93501b','c87a17','eda81a','ffcc33','ffe472','fff5b0','166668','49d6b6' |
    ForEach-Object { [Drawing.ColorTranslator]::FromHtml("#$_") }
function Paint-GoldRect($x,$y,$w,$h,$tone) {
    for ($j=$y; $j -lt $y+$h; $j++) {
        for ($i=$x; $i -lt $x+$w; $i++) { $tile.SetPixel($i,$j,$palette[$tone]) }
    }
}
function Paint-GoldFrame($x,$y,$w,$h,$base) {
    Paint-GoldRect $x $y $w $h 1
    Paint-GoldRect $x $y ($w-1) ($h-1) 6
    Paint-GoldRect ($x+1) ($y+1) ($w-2) ($h-2) 3
    Paint-GoldRect ($x+1) ($y+1) ($w-3) ($h-3) $base
    Paint-GoldRect ($x+1) $y 3 1 7
}
Paint-GoldFrame 0 0 32 32 5
Paint-GoldFrame 3 3 26 26 2
Paint-GoldFrame 6 6 20 20 3
Paint-GoldFrame 8 8 16 12 4
Paint-GoldFrame 12 0 8 8 5
Paint-GoldRect 14 2 4 4 2
Paint-GoldRect 13 3 6 2 4
Paint-GoldRect 10 9 2 9 5
Paint-GoldRect 19 9 3 9 5
Paint-GoldFrame 12 12 8 8 1
Paint-GoldRect 14 14 4 4 0
Paint-GoldRect 0 20 32 2 2
Paint-GoldRect 1 20 30 1 4
Paint-GoldFrame 0 22 32 10 4
Paint-GoldRect 1 24 30 5 3
Paint-GoldRect 1 25 30 3 5
foreach ($x in 1,6,22,27) {
    Paint-GoldRect $x 23 3 7 2
    Paint-GoldRect $x 23 2 6 6
    Paint-GoldRect $x 24 1 2 7
    Paint-GoldRect $x 27 2 2 4
}
foreach ($y in 23..30) {
    $r = [Math]::Min($y-23,30-$y)
    Paint-GoldRect (14-$r) $y (4+2*$r) 1 1
    Paint-GoldRect (15-$r) $y (2+2*$r) 1 6
    if ($r -gt 0) { Paint-GoldRect (16-$r) $y (2*$r) 1 8 }
}
Paint-GoldRect 15 25 2 3 9
Paint-GoldRect 15 25 1 1 7
$tile.Save("$PSScriptRoot/../EB_resource_pack/textures/blocks/gold_hopper.png",[Drawing.Imaging.ImageFormat]::Png)
# Concentric tiers and a dark central throat, independent of the outer band.
foreach ($r in 0..14) {
    $tone = @(2,6,5,4,2,3,4,3,2,4,3,2,1,0,0)[$r]
    Paint-GoldRect $r $r (32-2*$r) (32-2*$r) $tone
}
$tile.Save("$PSScriptRoot/../EB_resource_pack/textures/blocks/gold_mouth.png",[Drawing.Imaging.ImageFormat]::Png)
$tile.Dispose()
