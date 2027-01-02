import { world, system } from "@minecraft/server";

const moth="enormousbedrock:lantern_moth",whale="enormousbedrock:cloud_whale";
const kept="eb:sky_kept",expires="eb:sky_expiry",lifespan=18000,delay=3600;
const wild=new Map(),sites=new Map();
export function protectedAnimal(e){
    return !!(e.nameTag || e.getDynamicProperty(kept) || e.getDynamicProperty("enormousbedrock:moth_feeder") ||
        e.getProperty("enormousbedrock:bound") || e.getComponent("minecraft:leashable")?.isLeashed ||
        e.getComponent("minecraft:rideable")?.getRiders().length);
}
function inspect(e,now){
    if(!e.isValid){wild.delete(e.id);return;}
    if(protectedAnimal(e)){
        e.setDynamicProperty(kept,true);
        wild.delete(e.id);return;
    }
    const until=e.getDynamicProperty(expires);
    if(typeof until!=="number") e.setDynamicProperty(expires,now+lifespan);
    else if(now>=until){
        wild.delete(e.id);
        e.remove();return;
    }
    wild.set(e.id,e);
}
function track({entity:e}){
    if(e.isValid && (e.typeId===moth || e.typeId===whale))
        system.run(()=>{if(e.isValid) inspect(e,world.getAbsoluteTime());});
}
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entitySpawn.subscribe(track);
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>wild.delete(e.id));
export function registerGarden(x,z,level=192){
    sites.set(x+","+z,{x,y:level+4,z});
}
world.afterEvents.worldLoad.subscribe(()=>{
    for(const k of world.getDynamicPropertyIds()){
        const match=/^eb:sky_(-?\d+)_(-?\d+)$/.exec(k);
        if(match && world.getDynamicProperty(k)===true) registerGarden(+match[1],+match[2],Number(world.getDynamicProperty(k+"_level")??192));
    }
});
export function populate(d,site,now,first=false){
    const {x,z}=site,level=site.y-4,id="eb:repopulate_"+x+"_"+z;
    if(!first && (!world.gameRules.doMobSpawning || Number(world.getDynamicProperty(id)??0)>now)) return;
    if(!d.isChunkLoaded(site)) return;
    const native=world.getDynamicProperty("eb:sky_"+x+"_"+z+"_level")===level;
    if(native && d.getBlock({x,y:level-2,z})?.typeId!=="minecraft:lodestone") return;
    if(!native && !first && !d.getBlock({x,y:level,z})?.typeId.match(/^minecraft:(grass_block|water|flowing_water|smooth_quartz|quartz_bricks|sea_lantern)$/)) return;
    const nearby=d.getEntities({location:site,maxDistance:64});
    const castle=world.getDynamicProperty("eb:sky_"+x+"_"+z+"_shape")===4;
    let retry=false;
    for(const [type,slots] of [[whale,[castle?0:17]],[moth,[-6,-1,6]]]){
        let count=nearby.filter(e=>e.typeId===type).length;
        for(const dx of slots){
            if(count>=slots.length) break;
            const slot=id+"_"+dx;
            if(Number(world.getDynamicProperty(slot)??0)>now) continue;
            const at={x:x+dx+.5,y:level+(type===whale?7:5),z:z+(castle?13.5:2.5)};
            if(type===moth && !castle) at.y=level+9;
            if(!d.isChunkLoaded(at)){retry=true;continue;}
            let clear=true;
            const radius=type===whale?2:0;
            for(let i=-radius;i<=radius;i++) for(let j=-radius;j<=radius;j++) for(let h=0;h<=(radius?3:0);h++){
                const v={x:at.x+i,y:at.y+h,z:at.z+j};
                if(!d.isChunkLoaded(v) || !d.getBlock(v)?.isAir) clear=false;
            }
            if(!clear){retry=true;continue;}
            if(nearby.some(e=>e.typeId===type && Math.hypot(e.location.x-at.x,e.location.z-at.z)<2)) continue;
            d.spawnEntity(type,at);count++;
            world.setDynamicProperty(slot,now+lifespan);
        }
    }
    world.setDynamicProperty(id,now+(retry?100:delay));
}
system.runInterval(()=>{
    const now=world.getAbsoluteTime();
    for(const e of wild.values()) inspect(e,now);
    const d=world.getDimension("overworld"),players=d.getPlayers();
    for(const site of sites.values()){
        if(players.some(p=>Math.hypot(p.location.x-site.x,p.location.z-site.z)<52))
            populate(d,site,now);
    }
},100);
