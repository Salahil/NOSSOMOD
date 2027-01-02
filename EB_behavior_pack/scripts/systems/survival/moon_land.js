import { ItemStack, world, system, BlockVolume, LiquidType } from "@minecraft/server";

export const realm="enormousbedrock:blood_moon", floorY=32;
const point=(x,y,z)=>({x,y,z});
const next=()=>new Promise(resolve=>system.run(()=>resolve(true)));
export const inside=(a,v,pad=0)=>v.y>floorY && v.y<160-pad;
const lock=new Set();
export async function loaded(dim,from,to,id,action){
    const manager=world.tickingAreaManager,opts={dimension:dim,from,to};
    if(lock.has(id)) throw Error("Área ocupada");
    lock.add(id);
    try{
        if(!manager.hasTickingArea(id)){
            if(!manager.hasCapacity(opts)) throw Error("Limite de chunks ativos");
            const creation=manager.createTickingArea(id,opts);
            let done=false;
            try{
                await Promise.race([creation,new Promise((_,reject)=>system.runTimeout(()=>{
                    if(!done) reject(Error("Tempo esgotado ao carregar "+id));
                },300))]);
            }finally{done=true;}
        }
        return await action();
    }finally{
        try{if(manager.hasTickingArea(id)) manager.removeTickingArea(id);}
        finally{lock.delete(id);}
    }
}
/** @param {import("@minecraft/server").Block | undefined} block */
export function solid(block){
    return !!block && !block.isAir && !block.isLiquid && block.isLiquidBlocking(LiquidType.Water);
}
const risky=/lava|fire|magma|cactus|portal|powder_snow|campfire|berry|wither_rose|dripstone|leaves/;
function safe(dim,x,y,z){
    if(y<=dim.heightRange.min || y+1>=dim.heightRange.max) return false;
    const below=dim.getBlock(point(x,y-1,z));
    return solid(below) && !risky.test(below.typeId) && dim.getBlock(point(x,y,z))?.isAir &&
        dim.getBlock(point(x,y+1,z))?.isAir;
}
export function landing(dim,v){
    const at=point(Math.floor(v.x),Math.floor(v.y),Math.floor(v.z));
    let best,score=Infinity;
    for(let r=0;r<=6;r++){
        if(r*r>score) break;
        for(let dx=-r;dx<=r;dx++) for(let dz=-r;dz<=r;dz++){
            if(Math.max(Math.abs(dx),Math.abs(dz))!==r) continue;
            for(let dy=-6;dy<=6;dy++){
                const d=dx*dx+dy*dy+dz*dz;
                if(d>=score) continue;
                const x=at.x+dx,y=at.y+dy,z=at.z+dz;
                if(safe(dim,x,y,z)){best=point(x+.5,y,z+.5);score=d;}
            }
        }
    }
    return best;
}
export async function sendHome(p,state){
    const pos=state.home,dim=world.getDimension(pos.dim);
    const bound=n=>point(Math.floor(pos.x)+n,64,Math.floor(pos.z)+n);
    return loaded(dim,bound(-7),bound(7),"eb_home_"+p.id,async()=>{
        if(!p.isValid) return false;
        const clear=[0,1].every(n=>{
            const b=dim.getBlock(point(pos.x,pos.y+n,pos.z));
            return b && (b.isAir || b.typeId==="minecraft:water");
        });
        const dest=clear?point(pos.x,pos.y,pos.z):landing(dim,pos);
        if(!dest) {
            const surface=dim.getTopmostBlock({x:Math.floor(pos.x),z:Math.floor(pos.z)});
            if(!surface || !safe(dim,Math.floor(pos.x),surface.y+1,Math.floor(pos.z))) return false;
            p.teleport(point(pos.x,surface.y+1,pos.z),{dimension:dim,rotation:state.rotation});
            return true;
        }
        p.teleport(dest,{dimension:dim,rotation:state.rotation});
        if(clear && !solid(dim.getBlock(point(pos.x,pos.y-1,pos.z)))) p.addEffect("slow_falling",200,{showParticles:false});
        return true;
    });
}

// Relevo contínuo entre chunks, independente da ordem de exploração.
export function seedHash(seed){
    let h=2166136261;
    for(const c of String(seed)) h=Math.imul(h^c.charCodeAt(0),16777619);
    return h;
}
function noise(seed,x,z){
    let n=seed^Math.imul(x,374761393)^Math.imul(z,668265263);
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967296;
}
export function elevation(seed,x,z){
    const wave=(x,z)=>Math.sin(x/19+seed%97)+Math.cos(z/23+seed%131)+Math.sin((x-z)/33);
    return 51+Math.round(3*wave(x,z)+1.4*Math.cos(x/9+z/13+seed%53));
}
function fill(dim,x,y,z,w,h,d,id){
    dim.fillBlocks(new BlockVolume(point(x,y,z),point(x+w-1,y+h-1,z+d-1)),"minecraft:"+id);
}
let seed;
export function generate(dim,i,j){
    if(dim.id!==realm) throw Error("Terreno fora do pesadelo");
    const key="eb:nightland_"+i+"_"+j;
    if(world.getDynamicProperty(key)) return false;
    seed??=seedHash(world.seed);
    const x=i*16,z=j*16;
    fill(dim,x,160,z,16,1,16,"bedrock");
    fill(dim,x,floorY,z,16,1,16,"bedrock");
    fill(dim,x,33,z,16,6,16,"deepslate");
    for(let u=x;u<x+16;u+=4) for(let v=z;v<z+16;v+=4){
        const y=elevation(seed,u,v),n=noise(seed,u,v);
        fill(dim,u,39,v,4,y-39,4,"stone");
        fill(dim,u,y,v,4,1,4,n<.12?"coarse_dirt":n<.3?"podzol":"dirt");
        if(n>.8 && (u!==x+8 || v!==z+8)){
            // Árvores secas bifurcadas e agulhas de ardósia.
            const h=4+Math.floor(noise(seed,v,u)*8);
            if(n>.94) fill(dim,u+1,y+1,v+1,2,h,2,"deepslate_tiles");
            else {
                fill(dim,u+1,y+1,v+1,1,h,1,"dark_oak_log");
                fill(dim,u,y+h-2,v+1,3,1,1,"dark_oak_log");
                fill(dim,u+2,y+h-1,v+1,1,2,1,"dark_oak_log");
            }
        }
    }
    if(noise(seed^155,i,j)<.12){
        const at=point(x+5,elevation(seed,x+4,z+4)+1,z+5);
        const b=dim.getBlock(at);
        if(b?.isAir){
            b.setType("minecraft:chest");
            const treasure=new ItemStack("enormousbedrock:wailing_heart");
            treasure.keepOnDeath=true;
            b.getComponent("minecraft:inventory")?.container.setItem(13,treasure);
        }
    }
    world.setDynamicProperty(key,true);
    return true;
}
// No máximo um chunk inédito por tick, compartilhado pelos exploradores.
const frontier=new Map();
export function explore(pos){
    const x=Math.floor(pos.x/16),z=Math.floor(pos.z/16);
    for(let r=0;r<=2;r++) for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++){
        if(Math.max(Math.abs(i),Math.abs(j))!==r) continue;
        frontier.set([x+i,z+j].join(","),[x+i,z+j]);
    }
}
system.runInterval(()=>{
    if(!frontier.size) return;
    const dim=world.getDimension(realm);
    for(const [key,[i,j]] of frontier){
        frontier.delete(key);
        if(dim.isChunkLoaded(point(i*16,50,j*16)) && generate(dim,i,j)) break;
    }
},1);
export function randomSite(p){
    const spawn=p.getSpawnPoint()??world.getDefaultSpawnLocation();
    const ang=Math.random()*Math.PI*2,r=500+Math.random()*2450;
    return {x:spawn.x+r*Math.cos(ang),z:spawn.z+r*Math.sin(ang)};
}
export async function build(site,join){
    const dim=world.getDimension(realm),i=Math.floor(site.x/16),j=Math.floor(site.z/16);
    const x=i*16+8,z=j*16+8;
    await loaded(dim,point(x-24,50,z-24),point(x+23,50,z+23),"eb_dream_entry",async()=>{
        for(let u=i-1;u<=i+1;u++) for(let v=j-1;v<=j+1;v++){
            if(generate(dim,u,v)) await next();
        }
        const surface=dim.getTopmostBlock({x,z},158);
        if(!surface) throw Error("Terreno sem pouso");
        const pos=landing(dim,point(x,surface.y+1,z));
        if(!pos) throw Error("Pouso obstruído");
        explore(pos);
        join({terrain:1},dim,pos);
    });
}
