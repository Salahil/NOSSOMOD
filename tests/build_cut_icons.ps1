Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
public static class CutIcons {
 static Bitmap bmp;
 static Graphics g;
 static Color c;
 static Random rand;
 static Point P(int x,int y,int z){return new Point(16+x-y, 20+(x+y)/2-2*z);}
 static Color Tone(double k){return Color.FromArgb(Math.Min(255,(int)(k*c.R)),Math.Min(255,(int)(k*c.G)),Math.Min(255,(int)(k*c.B)));}
 static void Quad(double k,params Point[] pts){using(var b=new SolidBrush(Tone(k)))g.FillPolygon(b,pts);}
 static void Box(int a,int b,int d,int x,int y,int z,double k){
  Quad(k*.68,P(a,y,d),P(x,y,d),P(x,y,z),P(a,y,z));
  Quad(k*.49,P(x,b,d),P(x,y,d),P(x,y,z),P(x,b,z));
  Quad(k,P(a,b,z),P(x,b,z),P(x,y,z),P(a,y,z));
 }
 static void Boards(int n,int start,int back){
  for(int i=start;i<n;i++) Box(1,1,i*2,15,back,i*2+2,1-i%2*.1);
  for(int i=1;i<back;i+=4)Box(1,i,n*2,15,Math.Min(i+4,back),n*2,1-((i-1)/4)%2*.13);
 }
 static void Make(string path,string id,string part,int wood,int bark){
  c=Color.FromArgb(wood);rand=new Random(711);
  using(bmp=new Bitmap(32,32))using(g=Graphics.FromImage(bmp)){
   switch(part){
    case "log":case "stripped_log":case "wood":case "stripped_wood":
     if(!part.StartsWith("stripped"))c=Color.FromArgb(bark);
     Box(1,1,0,15,15,8,1);
     for(int i=1;i<15;i+=2){
      Box(i,14,0,i+2,15,8,.8+rand.NextDouble()*.45);
      Box(14,i,0,15,i+2,8,.8+rand.NextDouble()*.45);
     }
     if(part.EndsWith("log")){
      c=Color.FromArgb(wood);
      for(int i=3;i<8;i++)Box(i,i,8,16-i,16-i,8,i%2==0?.79:1);
     }
     break;
    case "planks":Boards(4,0,15);break;
    case "slab":Boards(2,0,15);break;
    case "stairs":Boards(2,0,15);Boards(4,2,8);break;
    case "mosaic":case "mosaic_slab":case "mosaic_stairs":
     int h=part=="mosaic"?8:4;
     for(int i=0;i<2;i++)for(int j=0;j<2;j++)Box(1+7*i,1+7*j,0,8+7*i,8+7*j,j==0&&part=="mosaic_stairs"?8:h,(i+j)%2==0?1:.8);
     break;
    case "fence":case "fence_gate":
     Box(1,6,0,5,10,8,1);Box(11,6,0,15,10,8,1);
     Box(1,7,2,15,10,3,1.25);Box(1,7,5,15,10,6,1.25);
     if(part=="fence_gate")Box(7,6,2,9,10,6,.9);
     break;
    case "button":Box(4,5,2,12,11,4,1);break;
    case "pressure_plate":Box(1,1,0,15,15,1,1);break;
    case "trapdoor":
     for(int j=1;j<15;j+=4)Box(1,j,0,15,j+2,2,1);
     Box(1,1,0,3,15,2,.8);Box(13,1,0,15,15,2,.8);break;
    case "boat": case "chest_boat":
     Box(2,3,1,14,13,2,.75);
     Box(1,2,2,15,4,5,.9); Box(1,2,2,3,14,5,1);
     if(part=="chest_boat"){
      Color hull=c;
      c=Color.FromArgb(0xb7762d); Box(4,4,2,12,12,8,1);
      Box(4,4,6,12,12,7,.35); Box(7,12,5,9,13,7,1.6); c=hull;
     }
     Box(1,12,2,15,14,5,1); Box(13,2,2,15,14,5,.9);
     Box(6,1,4,8,6,5,1.3); Box(8,10,4,10,16,5,1.3);break;
    case "shelf":Box(1,1,0,15,7,8,.6);Box(1,1,0,15,15,1,1);Box(1,1,7,15,15,8,1);break;
    case "door":case "sign":case "hanging_sign":
     using(var dark=new SolidBrush(Tone(.55)))using(var light=new SolidBrush(Tone(1)))using(var mid=new SolidBrush(Tone(.8))){
      if(part=="door"){
       g.FillRectangle(dark,8,1,16,30);g.FillRectangle(light,10,3,12,26);
       for(int i=0;i<2;i++)g.FillRectangle(mid,12,5+12*i,8,9);
       g.FillRectangle(dark,19,15,3,2);
      }else{
       if(part=="sign")g.FillRectangle(dark,14,14,4,16);
       else for(int j=5;j<28;j+=18)g.FillRectangle(Brushes.Gray,j,1,3,12);
       int t=part=="sign"?3:10;
       g.FillRectangle(dark,1,t,30,16);g.FillRectangle(light,2,t+1,28,13);
       g.FillRectangle(mid,2,t+5,28,1);g.FillRectangle(mid,2,t+10,28,1);
      }
     }break;
    default:throw new ArgumentException(part);
   }
   for(int x=0;x<32;x++)for(int y=0;y<32;y++){
    var pixel=bmp.GetPixel(x,y);if(pixel.A==0)continue;
    c=pixel;bmp.SetPixel(x,y,Tone(.91+.18*rand.NextDouble()));
   }
   bmp.Save(Path.Combine(path,id+".png"),ImageFormat.Png);
  }
 }
 public static void Build(string path){
  Directory.CreateDirectory(path);
  string[] names="oak spruce birch jungle acacia dark_oak mangrove cherry pale_oak crimson warped bamboo poplar".Split(' ');
  int[] wood={0xcfa263,0x936438,0xf6e5a6,0xd09066,0xdf7745,0x764828,0xb54b46,0xffc5be,0xfff8ef,0xab547c,0x43b3aa,0xf4d759,0xcd8c60};
  int[] bark={0x836135,0x67472d,0xe1dfce,0x806239,0x817c75,0x4d361e,0x633634,0x562e42,0x888481,0x91274a,0x227774,0x91a441,0x725c4a};
  for(int i=0;i<names.Length;i++){
   string parts="planks slab stairs fence fence_gate button pressure_plate sign hanging_sign door trapdoor shelf log stripped_log ";
   parts+=i==11?"mosaic mosaic_stairs mosaic_slab":"wood stripped_wood";
   if(names[i]=="poplar") parts+=" boat chest_boat";
   foreach(var part in parts.Split(' '))Make(path,names[i]+"_"+part,part,wood[i],bark[i]);
  }
 }
}
"@
[CutIcons]::Build((Join-Path $PSScriptRoot '../EB_resource_pack/textures/ui/cuts'))

