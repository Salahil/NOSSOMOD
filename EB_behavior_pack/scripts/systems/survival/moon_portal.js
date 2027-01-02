import { world, system } from "@minecraft/server";
import { loaded, landing, realm } from "./moon_land.js";
import { beast } from "./moon_hunt.js";

const CURSE="eb:wendigo_free", TAG="eb_storm_hunter";
const air=id=>["minecraft:air","minecraft:fire","minecraft:portal"].includes(id);

// A moldura pode dispensar os cantos, como no portal vanilla.
export function frame(dim,pos){
    if(dim.id!==realm) return false;
    for(const axis of ["x","z"]){
        const block=(i,j)=>{
            const at={...pos,y:pos.y+j,[axis]:pos[axis]+i};
            if(at.y<=32 || at.y>=160 || !dim.isChunkLoaded(at)) return "";
            return dim.getBlock(at)?.typeId;
        };
        const obs=(i,j)=>block(i,j)==="minecraft:obsidian";
        let base=0,left=0,right=0;
        while(base>-21 && air(block(0,base-1))) base--;
        while(left>-21 && air(block(left-1,base))) left--;
        while(right<21 && air(block(right+1,base))) right++;
        if(right-left<1 || right-left>=21) continue;
        const row=(y,check)=>{
            for(let i=left;i<=right;i++) if(!check(i,y)) return false;
            return true;
        };
        if(!row(base-1,obs)) continue;
        for(let y=base;y<=base+21;y++){
            if(y>0 && y-base>=3 && row(y,obs)) return true;
            if(!obs(left-1,y)||!obs(right+1,y)||!row(y,(i,j)=>air(block(i,j)))) break;
        }
    }
    return false;
}
// Avançar o relógio preserva a contagem dos dias e o sorteio de cada nova noite.
export function eternalNight(){
    if(!world.getDynamicProperty(CURSE) || world.getDynamicProperty("eb:forgotten")) return;
    const t=world.getTimeOfDay();
    if(t>=13000 && t<23000) return;
    world.getDimension("overworld").runCommand("time add "+(t>=23000?37000-t:13000-t));
}
system.runInterval(eternalNight,20);
const warning="§4<A Consciência> §cAlgo profano antes preso, agora, está liberto no mundo desperto! O sol não voltará a nascer.";
export function release(){
    world.setDynamicProperty(CURSE,true);
    system.runTimeout(()=>world.sendMessage(warning),60);
}
world.afterEvents.playerSpawn.subscribe(({player,initialSpawn})=>{
    if(!initialSpawn || !world.getDynamicProperty(CURSE)) return;
    system.runTimeout(()=>{if(player.isValid) player.sendMessage(warning);},60);
});
export async function escapePoint(home,id){
    const dim=world.getDimension("nether"),scale=home.dim==="minecraft:nether"?1:8;
    const x=Math.floor(home.x*scale),z=Math.floor(home.z*scale);
    return loaded(dim,{x:x-7,y:64,z:z-7},{x:x+7,y:64,z:z+7},"eb_escape_"+id,async()=>{
        for(const y of [68,82,54,96,40,110]){
            const dest=landing(dim,{x,y,z});
            if(dest) return {...dest,dim:dim.id};
        }
        return home;
    });
}
const visitors=new Map();
world.afterEvents.weatherChange.subscribe(({dimension,newWeather})=>{
    if(!["minecraft:overworld","overworld"].includes(dimension)) return;
    if(newWeather!=="Thunder"){
        for(const {e} of visitors.values()) if(e.isValid) e.remove();
        visitors.clear();
        return;
    }
    if(!world.getDynamicProperty(CURSE) || visitors.size || Math.random()>=.2) return;
    const players=world.getPlayers().filter(p=>p.dimension.id!==realm && ["Survival","Adventure"].includes(p.getGameMode()));
    const p=players[Math.floor(Math.random()*players.length)];
    if(!p) return;
    const d=p.dimension;
    for(let i=0;i<6;i++){
        const a=Math.random()*Math.PI*2;
        const at={x:p.location.x+12*Math.cos(a),y:p.location.y,z:p.location.z+12*Math.sin(a)};
        if(!d.isChunkLoaded(at)) continue;
        const pos=landing(d,at);
        if(!pos || ![2,3,4].every(n=>pos.y+n<d.heightRange.max && d.getBlock({...pos,y:pos.y+n})?.isAir)) continue;
        const e=d.spawnEntity(beast,pos);
        e.addTag(TAG);
        visitors.set(e.id,{e,p});
        d.playSound("mob.warden.roar",pos,{volume:4,pitch:.66});
        break;
    }
});
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
    if(e.isValid && e.typeId===beast && e.hasTag(TAG) && !visitors.has(e.id)) e.remove();
});
system.runInterval(()=>{
    for(const [id,{e,p}] of visitors){
        if(!e.isValid || !p.isValid || p.dimension.id!==e.dimension.id){
            if(e.isValid) e.remove();
            visitors.delete(id);continue;
        }
        for(const player of e.dimension.getPlayers({location:e.location,maxDistance:40})){
            if(["Survival","Adventure"].includes(player.getGameMode()))
                player.addEffect("blindness",55,{showParticles:false});
        }
    }
},20);
