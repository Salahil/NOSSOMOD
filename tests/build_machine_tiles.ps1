# Compile the supplied motor atlas and MERS maps and compile the supplied wood cutter sheet.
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
    // The four 1024px cells have transparent margins. Sample inside their stone frames.
    static void Motor(Bitmap src,string dir,int index,string face) {
        const int n=128;
        string stem=Path.Combine(dir,"redstone_engine_"+face);
        using(var tile=new Bitmap(n,n))
        using(var tga=new BinaryWriter(File.Create(stem+"_mers.tga"))) {
            // Uncompressed BGRA, top-left origin, 8 alpha bits. A = subsurface.
            tga.Write(new byte[]{0,0,2,0,0,0,0,0,0,0,0,0,n,0,n,0,32,40});
            int left=index*1024+116, top=index==3?114:106;
            for(int y=0;y<n;y++) for(int x=0;x<n;x++) {
                int r=0,g=0,b=0;
                for(int j=0;j<4;j++) for(int i=0;i<4;i++) {
                    Color c=Solid(src.GetPixel(left+(8*x+2*i+1)*792/(8*n),
                        top+(8*y+2*j+1)*(1024-2*top)/(8*n)));
                    r+=c.R; g+=c.G; b+=c.B;
                }
                r/=16; g/=16; b/=16;
                tile.SetPixel(x,y,Color.FromArgb(r,g,b));
                // Include hot orange cores, leave brown stone and the dormant jewel dark.
                int glow=face!="off" && r>g+38 && r>b+48 ? Math.Min(255,Math.Max(0,(r-70)*2)) : 0;
                tga.Write(new byte[]{185,(byte)glow,0,0});
            }
            tile.Save(stem+".png",ImageFormat.Png);
        }
    }
    public static void Build(string src,string dir) {
        using(var engine=new Bitmap(Path.Combine(src,"redstone engine new exemples.png"))) {
            if(engine.Width!=4096 || engine.Height!=1024)throw new InvalidDataException("motor");
            int index=0;
            foreach(string face in new[]{"front","off","on","back"})Motor(engine,dir,index++,face);
        }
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
