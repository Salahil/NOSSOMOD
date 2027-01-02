import { BlockVolume, EntityDamageCause, LiquidType, system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { BELL, LIMIT, approach, home, rally } from "./scrap_golem.js";

const allies=new Set(["minecraft:iron_golem","minecraft:copper_golem","minecraft:snow_golem",
    "minecraft:player","enormousbedrock:scrap_golem","enormousbedrock:clockmaker_golem",BELL]);
const villager=e=>e.typeId==="minecraft:villager_v2" || e.typeId==="minecraft:villager";
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const radius=(e,maxDistance)=>({location:e.location,maxDistance});
const brains=new Map();
const play=(e,action)=>e.playAnimation("animation.eb_bell_golem."+action);
const hostile=e=>e.isValid && !allies.has(e.typeId) && !villager(e) &&
    e.getComponent("minecraft:health")?.currentValue>0;

function boost(e,id,ticks){
    const prior=e.getEffect(id);
    if(!prior || (!prior.amplifier && prior.duration<ticks))
        e.addEffect(id,ticks,{amplifier:0,showParticles:true});
}

export function strike(e){
    e.dimension.playSound("block.bell.hit",e.location,{volume:1.25});
    for(const mob of e.dimension.getEntities({...radius(e,7),families:["monster"]})){
        if(hostile(mob)) mob.applyDamage(1,{cause:EntityDamageCause.sonicBoom,damagingEntity:e});
    }
    for(const friend of e.dimension.getEntities(radius(e,10))){
        if(!friend.isValid) continue;
        if(villager(friend)){
            boost(friend,"regeneration",120);
            boost(friend,"invisibility",120);
            boost(friend,"speed",120);
        } else if(allies.has(friend.typeId)) boost(friend,"strength",120);
    }
}

function ring(e,s,now){
    play(e,"tocar");
    s.busy=now+60;
    s.ready=now+90;
    // O martelo alcança o sino em 0,55, 1,15 e 1,75 s do clipe original.
    for(const tick of [11,23,35]) system.runTimeout(()=>{
        if(e.isValid && brains.get(e.id)===s && e.getComponent("minecraft:health")?.currentValue>0)
            strike(e);
    },tick);
}

function focus(e,s,active){
    if(active===s.focused) return;
    e.triggerEvent(active?"eb:busy":"eb:free");
    s.focused=active;
}

function patrol(e,now){
    let s=brains.get(e.id);
    if(!s){
        s={busy:0,ready:0,greet:now+100,focused:false,alerted:false};
        brains.set(e.id,s);
    }
    if(now<s.busy) return;
    const origin=home(e);
    const target=distance(origin,e.location)<=LIMIT ?
        e.dimension.getEntities({...radius(e,16),families:["monster"],closest:8})
            .find(m=>hostile(m) && distance(origin,m.location)<=LIMIT) : undefined;
    if(!target){
        s.alerted=false;
        if(s.friend?.isValid && now<s.waveEnd && s.friend.dimension.id===e.dimension.id &&
            distance(e.location,s.friend.location)<9){
            e.lookAt(s.friend.getHeadLocation());
            return;
        }
        s.friend=undefined;
        focus(e,s,false);
        if(now<s.greet) return;
        s.greet=now+100;
        const friend=e.dimension.getEntities(radius(e,6)).find(m=>villager(m) || m.typeId==="minecraft:player");
        if(friend){
            focus(e,s,true);
            s.friend=friend;
            s.waveEnd=now+44;
            e.lookAt(friend.getHeadLocation());
            play(e,"saudar");
            s.greet=now+400+Math.floor(Math.random()*400);
        }
        return;
    }
    focus(e,s,true);
    if(!s.alerted){
        s.alerted=true;
        s.busy=now+48;
        e.lookAt(target.getHeadLocation());
        play(e,"alerta");
        for(let i=0;i<8;i++) system.runTimeout(()=>{
            if(e.isValid && brains.get(e.id)===s && e.getComponent("minecraft:health")?.currentValue>0)
                e.dimension.playSound("block.bell.hit",e.location,{volume:1.15,pitch:i%2?1.25:1.55});
        },3+i*5);
        rally(e,target,20);
        return;
    }
    if(approach(e,target.location,6,.35) && now>=s.ready){
        rally(e,target,20);
        ring(e,s,now);
    }
}

world.afterEvents.entityLoad.subscribe(({entity})=>{
    if(entity.typeId!==BELL) return;
    brains.delete(entity.id);
    entity.triggerEvent("eb:free");
});
system.runInterval(()=>{
    const seen=new Set();
    for(const name of ["overworld","nether","the_end"]){
        for(const e of world.getDimension(name).getEntities({type:BELL})){
            seen.add(e.id);
            patrol(e,system.currentTick);
        }
    }
    for(const id of brains.keys()) if(!seen.has(id)) brains.delete(id);
},5);

function clearing(dim,center){
    const {x,y,z}=center;
    for(let r=2;r<=5;r++) for(let dx=-r;dx<=r;dx++) for(let dz=-r;dz<=r;dz++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==r) continue;
        for(const dy of [0,-1,1,-2]){
            const a=x+dx,b=y+dy,c=z+dz;
            const floor=safeGetBlock(dim,a,b-1,c);
            if(!floor || floor.isAir || floor.isLiquid || floor.isWaterlogged ||
                !floor.isLiquidBlocking(LiquidType.Water) || /magma|cactus|campfire|leaves|fence|wall/.test(floor.typeId)) continue;
            if([0,1,2].every(h=>safeGetBlock(dim,a,b+h,c)?.isAir))
                return {x:a+.5,y:b,z:c+.5};
        }
    }
}

// Uma visita por vez, apenas em áreas carregadas e com aldeões.
export function visitVillage(dim,location){
    const residents=dim.getEntities({location,maxDistance:48,families:["villager"]}).filter(villager);
    if(residents.length<2) return;
    const anchor=residents[Math.floor(Math.random()*residents.length)].location;
    if(anchor.y< -59 || anchor.y>314) return;
    const corner=n=>({x:Math.floor(anchor.x)+n*16,y:Math.floor(anchor.y)+n*5,z:Math.floor(anchor.z)+n*16});
    const blocks=dim.getBlocks(new BlockVolume(corner(-1),corner(1)),{includeTypes:["minecraft:bell","minecraft:bed"]},true);
    let beds=false;
    const bells=[];
    for(const p of blocks.getBlockLocationIterator()){
        const id=dim.getBlock(p)?.typeId;
        if(id==="minecraft:bed") beds=true;
        if(id==="minecraft:bell") bells.push(p);
    }
    if(!beds) return;
    for(const point of bells){
        if(residents.filter(v=>distance(point,v.location)<=24).length<2) continue;
        const key="eb:bell_village_"+[point.x,point.y,point.z].join("_");
        if(world.getDynamicProperty(key)!==undefined) continue;
        if(dim.getEntities({type:BELL,location:point,maxDistance:48}).length) continue;
        const site=clearing(dim,point);
        if(!site) continue;
        const spawn=Math.random()<.25;
        if(spawn) dim.spawnEntity(BELL,site);
        world.setDynamicProperty(key,spawn);
        return;
    }
}

let cursor=0;
system.runInterval(()=>{
    if(!world.gameRules.doMobSpawning) return;
    const dim=world.getDimension("overworld"), players=dim.getPlayers();
    if(players.length) visitVillage(dim,players[cursor++%players.length].location);
},600);

world.afterEvents.entityHurt.subscribe(({hurtEntity:e})=>{
    if(e.isValid && e.typeId===BELL) e.dimension.playSound("block.bell.hit",e.location);
});
