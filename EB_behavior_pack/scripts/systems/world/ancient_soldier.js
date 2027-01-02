import { system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
const TYPE="enormousbedrock:ancient_copper_soldier";
const absent=7*24000, chance=.005;
const watched=new Map();
export function eligible(previous,now){
    return previous!==undefined && now-previous>=absent;
}
// Registra a presença por região de 16×16 chunks, com uma escrita por região.
function attempt(dim,x,z){
    const mid={x:x*16+8,y:64,z:z*16+8};
    if(dim.getEntities({type:TYPE,location:mid,maxDistance:128}).length) return;
    for(let i=0;i<6;i++){
        const a=x*16+2+Math.floor(Math.random()*12),b=z*16+2+Math.floor(Math.random()*12);
        // No Nether o teto de rocha matriz nunca é uma superfície válida.
        const surface=dim.id==="minecraft:nether"
            ? dim.getBlockFromRay({x:a+.5,y:35+Math.floor(Math.random()*82),z:b+.5},
                {x:0,y:-1,z:0},{maxDistance:32,includeLiquidBlocks:true})?.block
            : dim.getTopmostBlock({x:a,z:b});
        if(!surface || surface.isLiquid || surface.isAir || surface.location.y+5>=dim.heightRange.max) continue;
        const y=surface.location.y+1,p={x:a+.5,y,z:b+.5};
        if(dim.getPlayers({location:p,maxDistance:24}).length) continue;
        let clear=true;
        for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){
            const base=safeGetBlock(dim,a+dx,y-1,b+dz);
            if(!base || base.isLiquid || base.isAir) clear=false;
            for(let h=0;h<5;h++) if(!safeGetBlock(dim,a+dx,y+h,b+dz)?.isAir) clear=false;
        }
        if(clear){dim.spawnEntity(TYPE,p);return;}
    }
}

function survey(name,now){
    const dim=world.getDimension(name);
    if(!watched.has(name)) watched.set(name,new Map());
    const nearby=watched.get(name);
    const regions=new Map();
    for(const p of dim.getPlayers()){
        const cx=Math.floor(p.location.x/16),cz=Math.floor(p.location.z/16);
        for(let x=cx-4;x<=cx+4;x++) for(let z=cz-4;z<=cz+4;z++){
            if(dim.isChunkLoaded({x:x*16,y:64,z:z*16})) nearby.set(x+","+z,{x,z});
        }
    }
    for(const [id,{x,z}] of nearby){
        const loaded=dim.isChunkLoaded({x:x*16,y:64,z:z*16});
        const key="eb:visits_"+name+"_"+Math.floor(x/16)+"_"+Math.floor(z/16);
        if(!regions.has(key)) regions.set(key,JSON.parse(String(world.getDynamicProperty(key)??"{}")));
        const region=regions.get(key),index=(x&15)+16*(z&15),last=region[index];
        region[index]=now;
        if(!loaded){nearby.delete(id);continue;}
        if(eligible(last,now) && world.gameRules.doMobSpawning && world.getDifficulty()!=="Peaceful" &&
            Math.random()<chance) attempt(dim,x,z);
    }
    for(const [key,region] of regions) world.setDynamicProperty(key,JSON.stringify(region));
}
system.runInterval(()=>{
    const now=world.getAbsoluteTime();
    for(const name of ["overworld","nether","the_end"]) survey(name,now);
},200);
