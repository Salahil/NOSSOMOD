# Draw the motor tiles and compile the supplied wood cutter sheet.
$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;

public static class MachineTiles {
    static Color Solid(Color c) {
        return c.A < 128 ? Color.FromArgb(43,38,34) : Color.FromArgb(c.R,c.G,c.B);
    }
    static void Face(Bitmap src,string file,int x,int y,int w,int h,int size,bool half=false) {
        using (var tile=new Bitmap(size,size)) {
            int rows=half ? size/2 : size;
            for(int v=0;v<rows;v++) for(int u=0;u<size;u++){
                int sx=x+(2*u+1)*w/(2*size), sy=y+(2*v+1)*h/(2*rows);
                Color color=Solid(src.GetPixel(sx,sy));
                tile.SetPixel(u,v,color);
                if(half) tile.SetPixel(u,v+rows,color);
            }
            tile.Save(file+".png",ImageFormat.Png);
        }
    }
    static void Blade(Bitmap src,string dir) {
        // Read every frame from the original half disc, rotating around its axle.
        const int n=64, frames=32;
        using(var strip=new Bitmap(n,n*frames))
        using(var first=new Bitmap(n,n)){
            for(int f=0;f<frames;f++){
                double a=f*Math.PI/frames, co=Math.Cos(a), si=Math.Sin(a);
                for(int y=0;y<n;y++) for(int x=0;x<n;x++){
                    double dx=(x+.5-n/2)*848/n,dy=(y+.5-n/2)*848/n;
                    double u=co*dx+si*dy,v=co*dy-si*dx;
                    if(v>0){u=-u;v=-v;}
                    if(u*u+v*v>424*424)continue;
                    Color p=src.GetPixel(2880+(int)Math.Floor(u),789+(int)Math.Floor(v));
                    if(p.A<160)continue;
                    strip.SetPixel(x,f*n+y,Solid(p));
                    if(f==0) first.SetPixel(x,y,Solid(p));
                }
            }
            first.Save(Path.Combine(dir,"wood_cutter_saw.png"),ImageFormat.Png);
            strip.Save(Path.Combine(dir,"wood_cutter_spin.png"),ImageFormat.Png);
        }
    }
    // Native 32 px tiles. Keep the contact, cooling fins and side lamps distinct.
    static Bitmap tile;
    static void Rect(int x,int y,int w,int h,int rgb) {
        for(int j=y;j<y+h;j++) for(int i=x;i<x+w;i++)
            tile.SetPixel(i,j,Color.FromArgb(255,Color.FromArgb(rgb)));
    }
    static void Bevel(int x,int y,int w,int h,int top,int fill,int bottom) {
        Rect(x,y,w,h,bottom);Rect(x,y,w-1,h-1,top);Rect(x+1,y+1,w-2,h-2,fill);
    }
    static void Disc(int r,int rgb) {
        for(int y=0;y<32;y++)for(int x=0;x<32;x++){
            int u=Math.Abs(2*x-31),v=Math.Abs(2*y-31);
            if(Math.Max(u,v)<2*r && (u+v)<=3*r)Rect(x,y,1,1,rgb);
        }
    }
    static void Motor(string dir,string face) {
        using(tile=new Bitmap(32,32)) {
            Bevel(0,0,32,32,0x899094,0x4a505b,0x272734);
            Bevel(1,1,30,30,0xf6f1dc,0xbcbeb9,0x727883);
            var rand=new Random(141);
            int[] patina={0xb2b6b4,0xcaccbf,0xc3c4b9};
            for(int i=0;i<90;i++)Rect(rand.Next(2,28),rand.Next(2,30),rand.Next(1,4),1,patina[rand.Next(3)]);
            Rect(2,28,28,2,0x9fa5a7);
            Rect(2,2,28,1,0xdad9c9);
            foreach(int x in new[]{2,26})foreach(int y in new[]{2,26}){
                Bevel(x,y,4,4,0x76747b,0x46424d,0xe9e5cc);
                Rect(x+1,y+1,2,1,0xe4dac1);Rect(x+1,y+2,2,1,0x8c9093);
            }
            if(face=="back"){
                Bevel(6,5,20,22,0x63626a,0x292833,0xede8cf);
                Bevel(5,6,22,20,0x626570,0x292833,0xf5eed6);
                for(int y=8;y<24;y+=4) {
                    Rect(7,y,18,2,0x151722);
                    Rect(8,y+1,16,1,0x533339);
                    Rect(7,y+2,18,1,0x969997);
                    Rect(7,y+3,18,1,0x4e5663);
                }
                foreach(int x in new[]{10,20}){
                    Rect(x-1,7,4,18,0x24232b);
                    Rect(x,7,2,18,0xa25132);
                    Rect(x,7,1,17,0xe98b4e);
                    Rect(x,7,2,1,0xffc488);
                }
            } else if(face=="front"){
                Disc(12,0xf4eed5);Disc(11,0x5d6069);Disc(10,0x22202b);
                for(int i=0;i<4;i++){
                    Bevel(13,4,6,7,0x79372c,0xca6e3a,0xffbb68);
                    Rect(14,6,4,1,0xffcc81);
                    tile.RotateFlip(RotateFlipType.Rotate90FlipNone);
                }
                Disc(9,0x3c2130);Disc(8,0xf5ae61);Disc(7,0xb3572c);Disc(6,0x4a1422);
                Disc(5,0xa5121a);Disc(4,0xed241c);
                Rect(13,13,6,2,0xff5e30);Rect(13,14,2,3,0xff6138);
                Rect(14,13,3,1,0xffb073);Rect(13,14,2,1,0xffd0a1);
                Rect(15,18,4,1,0xc7151d);
            } else {
                bool on=face=="on";
                Bevel(2,9,28,14,0x777783,0x24212c,0xe2e0cc);
                for(int i=0;i<2;i++){
                    Rect(3,12,7,8,0x151822);
                    for(int x=4;x<10;x+=3){
                        Rect(x,11,2,10,0x944127);Rect(x,12,1,8,0xe5823c);
                        Rect(x,13,1,2,0xffc780);Rect(x,18,1,2,0xc15d32);
                    }
                    Rect(3,15,7,2,0x45232b);
                    Rect(3,15,7,1,on?0xff5131:0x9e2425);
                    tile.RotateFlip(RotateFlipType.Rotate180FlipNone);
                }
                Bevel(9,7,14,18,0x524750,0x343443,0xe7e2c9);
                Bevel(10,8,12,16,0x989290,0x5c6167,0x282433);
                Bevel(11,10,10,12,0x24212a,0x3c1520,0xaca699);
                Bevel(12,11,8,10,on?0xffd08c:0x8b3c3c,on?0xff3321:0x591c28,on?0xb51d26:0x351521);
                Rect(13,12,6,2,on?0xffad50:0x7a2c33);Rect(13,12,3,1,on?0xfffcd6:0xc0664c);
                Rect(13,14,1,3,on?0xff7931:0x742332);
                if(on)Rect(14,14,4,4,0xffe6a3);
            }
            tile.Save(Path.Combine(dir,"redstone_engine_"+face+".png"),ImageFormat.Png);
        }
    }
    public static void Build(string src,string dir) {
        foreach(string face in new[]{"front","off","on","back"})Motor(dir,face);
        using(var wood=new Bitmap(Path.Combine(src,"wood cutter exemples.png"))){
            if(wood.Width!=3456 || wood.Height!=1152)throw new InvalidDataException("wood");
            Face(wood,Path.Combine(dir,"wood_cutter_top"),129,129,895,895,64);
            Face(wood,Path.Combine(dir,"wood_cutter_side"),1280,336,896,479,64,true);
            Blade(wood,dir);
        }
    }
}
"@
[MachineTiles]::Build((Resolve-Path "$PSScriptRoot/../../material - imagens base").Path,
                      (Resolve-Path "$PSScriptRoot/../EB_resource_pack/textures/blocks").Path)
