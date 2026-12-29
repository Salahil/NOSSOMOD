$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
public static class ForgeTiles {
    static Color RGB(int r,int g,int b) {
        return Color.FromArgb(Math.Max(0,Math.Min(255,r)),Math.Max(0,Math.Min(255,g)),Math.Max(0,Math.Min(255,b)));
    }
    static Color Fire(double v) {
        return RGB((int)(120+200*v),(int)(14+208*v),(int)(8+210*Math.Max(0,v-.66)));
    }
    static Color Stone(int x,int y) {
        int d=Math.Min(Math.Min(x,63-x),Math.Min(y,63-y));
        int l=87+(x/2*17+y/2*31)%15;
        if(d==0||d==7||x==y||x+y==63)l=38;
        else if(d==1||d==6)l=145;
        else if(d==2||d==5)l=107;
        if((x%16==0 && y%16==0))l=54;
        int a=Math.Min(x,63-x)-4,b=Math.Min(y,63-y)-4;
        if(a*a+b*b<6)return a+b<0?RGB(187,134,91):RGB(83,45,37);
        return RGB(l+5,l,l-6);
    }
    static Color Sample(Bitmap src,int i,int x,int y) {
        int r=0,g=0,b=0;
        for(int j=0;j<4;j++)for(int k=0;k<4;k++){
            Color c=src.GetPixel(i*1152+120+(x*8+2*k+1)*912/512,120+(y*8+2*j+1)*912/512);
            r+=c.R; g+=c.G; b+=c.B;
        }
        return RGB(r/16,g/16,b/16);
    }
    public static void Build(string path,string dir){
        using(var src=new Bitmap(path)){
            if(src.Width!=3456||src.Height!=1152)throw new InvalidDataException(path);
            string[] faces={"front","side","bottom","pit","rim"};
            for(int i=0;i<5;i++){
                string stem=Path.Combine(dir,"forge_"+faces[i]);
                using(var off=new Bitmap(64,64))
                using(var strip=new Bitmap(64,64*16)){
                    for(int y=0;y<64;y++)for(int x=0;x<64;x++){
                        Color c=i<3?Sample(src,i,x,y):Stone(x,y);
                        int u=x/2,v=y/2;
                        bool pit=i==3;
                        bool fire=(i<2 && c.R>c.B+42 && c.R>82);
                        if(i==0 && (x<17||x>46||y<20||y>44))fire=false;
                        if(i==1 && (x<10||x>53||y<14||y>49))fire=false;
                        if(i==0 && x>=18 && x<=45 && y>=22 && y<=43 &&
                            (x==25||x==26||x==31||x==32||x==37||x==38||y==30||y==31||y==37||y==38)){
                            fire=false;
                            int m=(x==25||x==31||x==37||y==30||y==37)?88:46;
                            c=RGB(m+9,m,m-3);
                        }
                        int coal=26+((u*71+v*37+u*v*7)%29);
                        if(pit||fire)c=RGB(coal,coal-4,coal-6);
                        off.SetPixel(x,y,c);
                        if(i==2||i==4)continue;
                        for(int k=0;k<16;k++){
                            double t=k*Math.PI/8;
                            double wave=Math.Sin(u*.69+Math.Sin(v*.6+t)+t)+Math.Cos(.74*v+t*2+u*.32)+Math.Sin(u*1.3+v*.97+t);
                            double heat=.52+wave*.17;
                            if(i==0)heat+=(v-18)*.065;
                            if(pit)heat+=.13*Math.Cos(u*2.1+v*.61-t);
                            Color lit=fire||pit?Fire(heat):c;
                            strip.SetPixel(x,y+k*64,lit);
                        }
                    }
                    off.Save(stem+".png",ImageFormat.Png);
                    if(i!=2&&i!=4){
                        strip.Save(stem+"_fire.png",ImageFormat.Png);
                        using(var first=strip.Clone(new Rectangle(0,0,64,64),PixelFormat.Format32bppArgb))
                            first.Save(stem+"_lit.png",ImageFormat.Png);
                    }
                }
            }
        }
    }
}
"@
[ForgeTiles]::Build((Resolve-Path "$PSScriptRoot/../../material - imagens base/forge exemples.png").Path,
                    (Resolve-Path "$PSScriptRoot/../EB_resource_pack/textures/blocks").Path)

# Forge menu, steel plates with copper rivets and a bed of coals.
$panel=[Drawing.Bitmap]::new(252,196)
$canvas=[Drawing.Graphics]::FromImage($panel)
function Paint-ForgePanel($x,$y,$w,$h,$hex) {
    $brush=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml("#$hex"))
    $canvas.FillRectangle($brush,$x,$y,$w,$h)
    $brush.Dispose()
}
Paint-ForgePanel 0 0 252 196 '181315'
Paint-ForgePanel 2 2 248 192 '8f8982'
Paint-ForgePanel 2 5 248 189 '443d3d'
Paint-ForgePanel 4 5 244 186 '5d5756'
Paint-ForgePanel 7 22 238 152 '282125'
Paint-ForgePanel 9 24 234 148 'ac603b'
Paint-ForgePanel 10 25 232 146 '241b1c'
Paint-ForgePanel 51 4 150 18 '3c3030'
Paint-ForgePanel 52 4 148 1 'ab8167'
foreach ($x in 4,230) {
    foreach ($y in 4,174) {
        Paint-ForgePanel $x $y 18 18 '352727'
        Paint-ForgePanel ($x+1) ($y+1) 16 16 '91654c'
        Paint-ForgePanel ($x+2) ($y+2) 13 13 '654434'
        Paint-ForgePanel ($x+6) ($y+6) 6 6 '2c2021'
        Paint-ForgePanel ($x+6) ($y+6) 5 4 'd99f66'
    }
}
foreach ($x in 4,244) {
    foreach ($y in 35,81,127) {
        Paint-ForgePanel $x $y 4 32 '301c19'
        Paint-ForgePanel ($x+1) ($y+2) 2 28 'ed6520'
        Paint-ForgePanel ($x+1) ($y+8) 1 17 'ffcf57'
    }
}
foreach ($x in 26..225) {
    $n=($x*17+$x*$x)%13
    Paint-ForgePanel $x 176 1 12 '302025'
    Paint-ForgePanel $x (179+$n%5) 1 (9-$n%5) 'a23919'
    Paint-ForgePanel $x (183+$n%4) 1 (5-$n%4) 'f37a23'
}
foreach ($x in 27..225 | Where-Object { $_%9 -eq 0 }) {
    Paint-ForgePanel $x 176 3 12 '453433'
}
$canvas.Dispose()
$panel.Save("$PSScriptRoot/../EB_resource_pack/textures/ui/forge.png",[Drawing.Imaging.ImageFormat]::Png)
$panel.Dispose()

foreach ($state in 'forge_nav','forge_nav_hover') {
    $panel=[Drawing.Bitmap]::new(28,20)
    $canvas=[Drawing.Graphics]::FromImage($panel)
    Paint-ForgePanel 0 0 28 20 '161317'
    Paint-ForgePanel 1 1 26 18 'd89453'
    Paint-ForgePanel 1 3 26 16 '783e29'
    Paint-ForgePanel 3 3 22 14 '473433'
    if ($state -eq 'forge_nav_hover') { Paint-ForgePanel 3 3 22 14 'b45521' }
    $canvas.Dispose()
    $panel.Save("$PSScriptRoot/../EB_resource_pack/textures/ui/$state.png",[Drawing.Imaging.ImageFormat]::Png)
    $panel.Dispose()
}

$panel=[Drawing.Bitmap]::new(16,16)
$canvas=[Drawing.Graphics]::FromImage($panel)
foreach ($y in 1..14) {
    $inset=[Math]::Max(0,$y-10)
    Paint-ForgePanel (2+$inset) $y (12-2*$inset) 1 '403833'
    Paint-ForgePanel (3+$inset) $y (10-2*$inset) 1 'b7b1a8'
    if ($y -gt 2 -and $y -lt 13) {Paint-ForgePanel (4+$inset) $y (8-2*$inset) 1 '785536'}
}
Paint-ForgePanel 7 3 2 9 'c59151'
$canvas.Dispose()
$panel.Save("$PSScriptRoot/../EB_resource_pack/textures/ui/forge_shield.png",[Drawing.Imaging.ImageFormat]::Png)
$panel.Dispose()
