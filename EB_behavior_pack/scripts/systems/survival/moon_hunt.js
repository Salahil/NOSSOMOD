import { system, world, EntityDamageCause } from "@minecraft/server";
import { defineStatus } from "../../lib/status_effects.js";
import { inside, floorY, solid } from "./moon_land.js";

const ns="enormousbedrock:", owner="eb:night_owner";
export const beast=ns+"wendigo", shade=ns+"shadow_figure", moth=ns+"lantern_moth", clot=ns+"clot";
export const fear=defineStatus(ns+"fear","eb.moon.fear",{actionBar:false});
export const miasma=defineStatus(ns+"miasma","eb.moon.miasma",{actionBar:false});
const actors=new Map(),hunters=new Map();
const SPEED="eb:fear_speed";
function slow(p){
    const attr=p.getComponent("minecraft:movement");
    if(!attr || p.getDynamicProperty(SPEED)!==undefined) return;
    const initial=attr.currentValue;
    if(attr.setCurrentValue(initial*.8)) p.setDynamicProperty(SPEED,initial);
}
export function normalSpeed(p){
    const original=p.getDynamicProperty(SPEED);
    if(typeof original!=="number") return;
    const attr=p.getComponent("minecraft:movement");
    if(attr && Math.abs(attr.currentValue-original*.8)<.0001) attr.setCurrentValue(original);
    p.setDynamicProperty(SPEED,undefined);
}
const range=(a,b)=>a+Math.floor(Math.random()*(b-a));
const plus=(v,x,y,z)=>({x:v.x+x,y:v.y+y,z:v.z+z});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const animate=(e,name)=>e.playAnimation("animation.eb_"+e.typeId.split(":")[1]+"."+name);
const face=(e,p)=>e.setRotation({x:0,y:Math.atan2(e.location.x-p.location.x,p.location.z-e.location.z)*180/Math.PI});
export const ownerOf=e=>e.getDynamicProperty(owner);

export function visible(p,target){
    const from=p.getHeadLocation(),to=plus(target.location,0,1.5,0);
    const d=distance(from,to);
    if(d>36 || d<.05 || p.dimension.id!==target.dimension.id) return false;
    const v=p.getViewDirection(),ray={x:(to.x-from.x)/d,y:(to.y-from.y)/d,z:(to.z-from.z)/d};
    if(v.x*ray.x+v.y*ray.y+v.z*ray.z<.68) return false;
    return !p.dimension.getBlockFromRay(from,ray,{maxDistance:Math.max(.01,d-.2)});
}
let watcher;
export function shadows(p,start){
    if(watcher) return;
    const dim=p.dimension,base=p.location;
    for(let i=0;i<16;i++){
        const a=Math.random()*6.283,r=range(8,23);
        const x=Math.floor(base.x+Math.sin(a)*r)+.5,z=Math.floor(base.z+Math.cos(a)*r)+.5;
        for(let dy=3;dy>=-4;dy--){
            const y=Math.floor(base.y)+dy,pos={x,y,z};
            if(y<dim.heightRange.min+1 || y>=dim.heightRange.max-3 || !dim.isChunkLoaded(pos)) continue;
            if(!solid(dim.getBlock({x,y:y-1,z})) || ![0,1,2].every(n=>dim.getBlock({x,y:y+n,z})?.isAir)) continue;
            if(dim.getLightLevel(pos)>0) continue;
            const e=dim.spawnEntity(shade,pos);
            e.addTag("eb_natural_shadow");
            face(e,p);animate(e,"encarar");
            watcher={e,since:system.currentTick,start};
            return;
        }
    }
}
const gaze=new Map();
export function watch(e,start){
    const now=system.currentTick;
    let s=gaze.get(e.id);
    if(!s){s={since:now,smile:0,point:0,e};gaze.set(e.id,s);}
    const players=e.dimension.getPlayers({location:e.location,maxDistance:36}).filter(p=>p.getGameMode()!=="Spectator");
    if(!s.point && players.length){
        const eyes=players.filter(p=>visible(p,e));
        const p=eyes.at(-1)??players.sort((a,b)=>distance(a.location,e.location)-distance(b.location,e.location))[0];
        face(e,p);
        if(s.smile && now-s.smile>56) s.smile=0;
        if(eyes.length && !s.smile){s.smile=now;animate(e,"sorrir");}
        else if(eyes.length && now-s.smile>=16){
            s.point=now;animate(e,"apontar");
            for(const listener of players){
                listener.playSound("mob.witch.celebrate",{volume:2.8,pitch:.62});
                system.runTimeout(()=>{
                    if(listener.isValid) listener.playSound("mob.evocation_illager.celebrate",{volume:2.4,pitch:.48});
                },11);
            }
            system.runTimeout(()=>{if(e.isValid) animate(e,"sumir");start();},52);
        }
    }
    if((s.point && now-s.point>=185)||(!s.point && now-s.since>2400)){
        if(watcher?.e.id===e.id) watcher=undefined;
        gaze.delete(e.id);e.remove();
    }
}
export function observe(start,allowed,canSummon=allowed){
    const dim=world.getDimension("overworld");
    if(watcher && !watcher.e.isValid) watcher=undefined;
    for(const [id,s] of gaze) if(!s.e.isValid) gaze.delete(id);
    for(const e of dim.getEntities({type:shade})){
        if(allowed || gaze.get(e.id)?.point || (canSummon && !e.hasTag("eb_natural_shadow"))) watch(e,start);
        else e.remove();
    }
}
function actor(p,type,pos){
    const e=p.dimension.spawnEntity(type,pos);
    e.addTag("eb_night_actor");e.setDynamicProperty(owner,p.id);
    return e;
}
const warning=ns+"moth_glow";
function clearLight(s){
    if(!s.light) return;
    const dim=world.getDimension(s.light.dim);
    if(dim.isChunkLoaded(s.light)){
        const b=dim.getBlock(s.light);
        if(b?.typeId===(s.light.type??"minecraft:light_block_13")) b.setType("minecraft:air");
        if(s.light.key){
            world.setDynamicProperty(s.light.key,undefined);
            orphanLights.delete(s.light.key);
        }
    }else if(s.light.key) orphanLights.set(s.light.key,s.light);
    s.light=undefined;
}
export function dismiss(id){
    const s=actors.get(id);
    if(!s) return;
    if(s.boss?.isValid) s.boss.remove();
    actors.delete(id);
}
function lantern(p,s,alert,now){
    const l=s.lamp,v=l.location,dim=l.dimension;
    if(!s.goal || now>=s.change || distance(s.goal,p.location)>6 || distance(v,s.goal)<.45){
        const angle=Math.random()*2*Math.PI,r=1.5+Math.random()*3;
        s.goal=plus(p.location,r*Math.cos(angle),1+Math.random()*2.6,r*Math.sin(angle));
        s.change=now+(alert?range(8,20):range(30,85));
    }
    if(s.beg){
        const eye=p.getHeadLocation(),view=p.getViewDirection();
        s.goal=plus(eye,view.x*1.55,-.35,view.z*1.55);
    }
    const d=distance(v,s.goal),speed=alert?1.15:d>7?1.45:.55;
    const f=Math.min(1,speed/Math.max(.01,d));
    const goal=s.goal;
    const open=t=>t.y>=dim.heightRange.min && t.y<dim.heightRange.max-1 && dim.isChunkLoaded(t) &&
        [t,plus(t,0,.8,0)].every(at=>{
            const b=dim.getBlock(at);
            return b?.isAir || b?.typeId==="minecraft:light_block_13" || b?.typeId===warning;
        });
    const target=plus(v,(goal.x-v.x)*f,(goal.y-v.y)*f,(goal.z-v.z)*f);
    const leashed=l.getComponent?.("minecraft:leashable")?.isLeashed;
    if(!leashed) l.clearVelocity();
    const loc=leashed?v:open(target)?target:open(plus(v,0,.5,0))?plus(v,0,.5,0):v;
    if(loc!==target) s.change=0;
    if(loc!==v && d>.04) l.teleport(loc,{facingLocation:plus(goal,(goal.x-v.x)*.2,0,(goal.z-v.z)*.2)});
    if(l.getProperty(ns+"alert")!==alert){
        clearLight(s);l.setProperty(ns+"alert",alert);
        if(alert){
            animate(l,"avisar");
            dim.playSound(nsSound+"moth_startle",loc);
        }
    }
    if(!s.voice) s.voice=now+range(70,180);
    if(now>=s.voice){
        dim.playSound(nsSound+(alert?"moth_fear":"moth_idle"),loc,{volume:.7,pitch:.93+Math.random()*.15});
        s.voice=now+(alert?range(65,140):range(150,330));
    }
    if(s.light && now<s.nextLight) return;
    s.nextLight=now+8;
    const b=p.dimension.getBlock(loc);
    if(b?.isAir){
        clearLight(s);
        const type=alert?warning:"minecraft:light_block_13";
        b.setType(type);
        s.light={...b.location,dim:dim.id,type};
        {
            const key="eb:moth_light_"+dim.id+"_"+b.x+"_"+b.y+"_"+b.z;
            s.light.key=key;orphanLights.delete(key);
            world.setDynamicProperty(key,JSON.stringify(s.light));
        }
    }
}
function spawnPoint(p,a,r){
    for(let i=0;i<9;i++){
        const d=Math.random()*6.283;
        const loc=plus(p.location,r*Math.cos(d),0,r*Math.sin(d));
        if(!inside(a,loc,3) || !p.dimension.isChunkLoaded(loc)) continue;
        for(let y=Math.min(155,Math.floor(loc.y)+7);y>Math.max(floorY,loc.y-9);y--){
            const v={x:loc.x,y,z:loc.z};
            if(solid(p.dimension.getBlock(plus(v,0,-1,0))) && p.dimension.getBlock(v)?.isAir) return v;
        }
    }
}
function cut(e,a,loc){
    const dim=e.dimension;
    for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) for(let dy=0;dy<5;dy++){
        const v=plus(loc,dx,dy,dz);
        if(!inside(a,v,1)||!dim.isChunkLoaded(v)) continue;
        const b=dim.getBlock(v);
        if(solid(b) && b.typeId!=="minecraft:bedrock" && !b.getComponent("minecraft:inventory")) b.setType("minecraft:air");
    }
}
const glob=ns+"blood_glob";
function spit(e,p){
    animate(e,"cuspir_longe");
    system.runTimeout(()=>{
        if(!e.isValid || !p.isValid || p.dimension.id!==e.dimension.id) return;
        const v=plus(e.location,0,.8,0),t=plus(p.location,0,1.1,0);
        const d=Math.max(1,distance(v,t)),f=.56/d;
        e.dimension.playSound("enormousbedrock.clot_spit",v);
        const shot=e.dimension.spawnEntity(glob,v).getComponent("minecraft:projectile");
        shot.owner=e;
        shot.shoot({x:(t.x-v.x)*f,y:(t.y-v.y)*f+.005*d,z:(t.z-v.z)*f});
    },17);
}
world.afterEvents.projectileHitEntity.subscribe(ev=>{
    if(ev.projectile.typeId!==glob) return;
    const p=ev.getEntityHit()?.entity;
    if(p?.typeId!=="minecraft:player" || !vulnerable(p)) return;
    p.addEffect("hunger",120,{amplifier:1,showParticles:false});
    if(ev.source?.typeId==="enormousbedrock:colossal_clot") p.addEffect("poison",100,{amplifier:0});
    fear.apply(p,"moon",120);slow(p);
});
const vulnerable=p=>["Survival","Adventure"].includes(p.getGameMode());
function flyClot(e,p,s,a,now){
    const v=e.location,t=p.location,d=distance(v,t),dim=e.dimension;
    face(e,p);e.clearVelocity();
    const f=(d<7?-.64:d>11?.8:0)/Math.max(1,d);
    const next=plus(v,(t.x-v.x)*f+.14*Math.cos(now/26),
        Math.max(-.42,Math.min(.42,t.y+2+Math.sin(now/19)-v.y)),(t.z-v.z)*f+.14*Math.sin(now/26));
    const open=loc=>(!a || inside(a,loc,1)) && loc.y>dim.heightRange.min && loc.y<dim.heightRange.max-1 &&
        dim.isChunkLoaded(loc) && dim.getBlock(loc)?.isAir;
    if(open(next)) e.teleport(next);
    else if(v.y<t.y+4 && open(plus(v,0,.5,0))) e.teleport(plus(v,0,.5,0));
    if(now>=s.shot && d<19 && vulnerable(p)){
        spit(e,p);s.shot=now+range(100,180);
    }
}
function roar(e,s,now){
    e.dimension.playSound("mob.warden.roar",e.location,{volume:4,pitch:.57+Math.random()*.3});
    s.voice=now+range(90,161);
}
world.afterEvents.entityHurt.subscribe(({hurtEntity:e,damage,damageSource})=>{
    if(!e.isValid || e.typeId!==beast || damage<=0 || !damageSource.damagingEntity) return;
    const s=actors.get(ownerOf(e)),now=system.currentTick;
    if(s?.boss?.id!==e.id){
        const hunter=hunters.get(e.id);
        if(hunter){
            const attacker=damageSource.damagingEntity;
            if(attacker.isValid && attacker.typeId!==beast){
                hunter.target=attacker;hunter.focus=now+100;
                if(hunter.mode==="watch") hunter.until=now;
            }
            if(!(hunter.voice>now)) roar(e,hunter,now);
        }
        return;
    }
    if(!(s.hit>now)){roar(e,s,now);animate(e,"bramido");s.hit=now+16;}
    s.prey=undefined;s.pause=0;
    retreat(s,now);
});
function retreat(s,now){
    s.mode="retreat";s.until=now+40;
}
export function hunt(p,state,now){
    const a=state.stage;
    if(!actors.has(p.id)){
        const s={next:now+range(60,120)};
        for(const e of p.dimension.getEntities({location:p.location,maxDistance:110,tags:["eb_night_actor"]}))
            if(ownerOf(e)===p.id) e.remove();
        actors.set(p.id,s);
    }
    const s=actors.get(p.id);
    if(state.won || now<s.next) return;
    if(!s.boss?.isValid){
        const pos=spawnPoint(p,a,range(16,26));
        if(!pos){s.next=now+60;return;}
        const e=s.boss=actor(p,beast,pos);
        if(state.life) e.getComponent("minecraft:health").setCurrentValue(state.life);
        animate(e,"levantar");
        roar(e,s,now);s.mode="watch";s.until=now+range(70,140);s.prey=undefined;
    }
    const e=s.boss,v=e.location;
    state.life=e.getComponent("minecraft:health").currentValue;
    if(distance(v,p.location)>42 || (s.mode==="retreat" && now>=s.until)){
        e.remove();s.next=now+range(65,135);return;
    }
    encounter(e,p,s,state,now,true);
}
function encounter(e,p,s,state,now,dream){
    const v=e.location,h=e.getComponent("minecraft:health"),a=state.stage;
    const gap=distance(v,p.location),player=p.typeId==="minecraft:player";
    face(e,p);
    if(dream && now>=(s.footfall??0)){
        if(s.lastFoot && distance(v,s.lastFoot)>.65){
            e.dimension.playSound("enormousbedrock.dream_step",v,{pitch:.58+Math.random()*.15,volume:1.7});
        }
        s.lastFoot={...v};s.footfall=now+12;
    }
    if(now>=s.voice) roar(e,s,now);
    if(s.mode==="retreat" && !dream && now>=s.until){
        s.mode="watch";s.until=now+range(35,75);
    }
    if(s.mode!=="retreat" && gap<=7){
        s.prey=undefined;
        if(s.mode==="watch" || s.mode==="windup"){
            s.mode="approach";s.until=now+90;
        }
    }
    if(s.mode!=="retreat" && player && gap<2.65 && !(state.blast>now)){
        state.blast=now+400;
        animate(e,"bramido");
        e.dimension.playSound("enormousbedrock.wendigo_scream",v,{volume:2});
        e.dimension.playSound("enormousbedrock.dream_shriek",v,{volume:3,pitch:.92+Math.random()*.15});
        const dx=p.location.x-v.x,dz=p.location.z-v.z,d=Math.hypot(dx,dz);
        p.applyKnockback({x:d?dx*4/d:4,z:d?dz*4/d:0},.78);
        retreat(s,now);s.pause=now+22;return;
    }
    if(s.mode==="watch"){
        if(now<s.until) return;
        const roll=Math.random();
        if(roll<.12){
            animate(e,"bramido");
            roar(e,s,now);
            retreat(s,now);s.pause=now+24;return;
        }
        s.prey=dream && roll<.32?e.dimension.getEntities({location:v,maxDistance:16})
            .find(other=>other.typeId!==beast && other.typeId!=="minecraft:player" && other.getComponent("minecraft:health")):undefined;
        if(roll<.78){
            animate(e,"investida");s.mode="windup";s.until=now+24;return;
        }
        s.mode="approach";s.until=now+180;
    }
    if(s.mode==="windup"){
        if(now<s.until) return;
        s.mode="charge";s.until=now+44;
    }
    if(now<s.pause) return;
    if(s.mode!=="retreat" && (now>=s.until || (s.prey && !s.prey.isValid))) retreat(s,now);
    const target=s.mode!=="retreat" && s.prey?.isValid?s.prey:p;
    const t=target.location,d=distance(v,t);
    if(s.mode!=="retreat" && d<3.6){
        if(s.claw>now) return;
        const len=Math.max(.01,d),from=plus(v,0,1.25,0),dir={x:(t.x-v.x)/len,y:(t.y-v.y)/len,z:(t.z-v.z)/len};
        if(!dream && d>.6 && e.dimension.getBlockFromRay(from,dir,{maxDistance:d-.45})) return;
        s.claw=now+26;
        animate(e,"garrada");
        const amount=target.typeId==="minecraft:player"?
            (dream?5+Math.floor(3*(1-h.currentValue/h.effectiveMax)):e.hasTag("eb_storm_hunter")?10:9):12;
        target.applyDamage(amount,{cause:EntityDamageCause.entityAttack,damagingEntity:e});
        if(target.typeId==="minecraft:player"){
            s.pause=now+12;retreat(s,now);
        }else s.until=now+100;
        return;
    }
    const speed=s.mode==="charge"?2.15:s.mode==="retreat"?-1.25:.84;
    const f=speed/Math.max(d,1);
    const next=plus(v,(t.x-v.x)*f,Math.max(-.8,Math.min(.8,t.y-v.y)),(t.z-v.z)*f);
    if(!p.dimension.isChunkLoaded(next)) return;
    if(dream){
        if(!inside(a,next,2)) return;
        if(s.mode!=="retreat") cut(e,a,next);
        e.teleport(next,{facingLocation:t});
    }else{
        // A caçada acordada respeita obstáculos e o limite de altura da dimensão.
        if(next.y<=e.dimension.heightRange.min || next.y+5>=e.dimension.heightRange.max) return;
        if(!e.tryTeleport(next,{checkForBlocks:true,facingLocation:t}))
            e.tryTeleport(plus(next,0,1,0),{checkForBlocks:true,facingLocation:t});
    }
}
const preyTypes=new Set(["minecraft:warden","minecraft:iron_golem",ns+"ancient_copper_soldier"]);
function validTarget(e,t){
    if(!t?.isValid || t.dimension.id!==e.dimension.id || t.typeId===beast || distance(e.location,t.location)>40) return false;
    if(t.typeId==="minecraft:player") return vulnerable(t);
    return !!t.getComponent("minecraft:health")?.currentValue;
}
function outside(s,now){
    const e=s.e;
    if(!validTarget(e,s.target)) s.target=undefined;
    if(!(s.scan>now) && !(s.target && s.focus>now)){
        s.scan=now+12;
        const foes=e.dimension.getEntities({location:e.location,maxDistance:36})
            .filter(t=>validTarget(e,t) && (t.typeId==="minecraft:player" || preyTypes.has(t.typeId) ||
                t.getComponent("minecraft:type_family")?.hasTypeFamily("monster")));
        const nearest=foes.sort((a,b)=>distance(e.location,a.location)-distance(e.location,b.location))[0];
        if(nearest && (!s.target || distance(e.location,nearest.location)+1<distance(e.location,s.target.location))) s.target=nearest;
    }
    if(s.target) encounter(e,s.target,s,s,now,false);

}
system.runInterval(()=>{
    for(const effect of [fear,miasma]) for(const s of effect.states.values()){
        if(effect.expire(s) && effect===fear && s.entity.isValid) normalSpeed(s.entity);
    }
},5);
world.beforeEvents.entityHurt.subscribe(ev=>{
    const attacker=ev.damageSource.damagingEntity;
    if(attacker && fear.states.has(attacker.id)) ev.damage*=.75;
});

// Ovos e /summon não dependem da lista de participantes da Lua.
const free=new Map(), orphanLights=new Map();
const nsSound="enormousbedrock.";
const feeder=ns+"moth_feeder";
world.beforeEvents.playerInteractWithEntity.subscribe(ev=>{
    const e=ev.target,p=ev.player;
    if(e.typeId!==moth || ev.itemStack?.typeId!=="minecraft:bone_meal") return;
    ev.cancel=true;
    system.run(()=>{
        if(!p.isValid || !e.isValid) return;
        const bag=p.getComponent("minecraft:inventory").container,i=p.selectedSlotIndex,it=bag.getItem(i);
        if(it?.typeId!=="minecraft:bone_meal") return;
        if(p.getGameMode()!=="Creative"){
            if(it.amount>1){it.amount--;bag.setItem(i,it);}else bag.setItem(i);
        }
        e.setDynamicProperty("eb:sky_kept",true);
        e.setDynamicProperty(feeder,p.id);
        const hp=e.getComponent("minecraft:health");
        hp.setCurrentValue(Math.min(hp.effectiveMax,hp.currentValue+4));
        e.dimension.spawnParticle("enormousbedrock:moth_hearts",plus(e.location,0,1,0));
    });
});
function track({entity:e}){
    if(!e.isValid || ![beast,moth,clot].includes(e.typeId) || free.has(e.id)) return;
    // O evento de nascimento pode chegar antes de actor() marcar o dono.
    system.run(()=>{
        if(!e.isValid || free.has(e.id)) return;
        if(e.hasTag("eb_night_actor")){
            if(actors.get(ownerOf(e))?.boss?.id!==e.id) e.remove();
            return;
        }
        if(e.typeId===beast){
            hunters.set(e.id,{e,mode:"watch",until:system.currentTick+range(50,110),voice:system.currentTick});
            if(!e.hasTag("eb_free_hunter")){
                e.triggerEvent(ns+"free_hunter");
                e.addTag("eb_free_hunter");
                if(e.hasTag("eb_storm_hunter")) e.triggerEvent(ns+"storm");
            }
            return;
        }
        free.set(e.id,{e,expires:e.hasTag("eb_brood")?e.getDynamicProperty("eb:expires"):undefined,lamp:e.typeId===moth?e:undefined,shot:system.currentTick+30});
    });
}
world.afterEvents.entitySpawn.subscribe(track);
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>{
    const s=free.get(e.id);
    if(s){clearLight(s);free.delete(e.id);}
});
world.afterEvents.worldLoad.subscribe(()=>{
    for(const key of world.getDynamicPropertyIds()){
        if(key.startsWith("eb:moth_light_")) orphanLights.set(key,JSON.parse(String(world.getDynamicProperty(key))));
    }
});
let cleanupAt=0;
system.runInterval(()=>{
    const now=system.currentTick;
    if(now>=cleanupAt){
        cleanupAt=now+80;
        for(const [key,light] of orphanLights){
            if(!world.getDimension(light.dim).isChunkLoaded(light)) continue;
            clearLight({light});
        }
    }
    for(const [id,s] of hunters){
        if(!s.e.isValid){hunters.delete(id);continue;}
        try{
            if(s.e.dimension.isChunkLoaded(s.e.location)) outside(s,now);
        }catch(error){
            if(error.name!=="LocationInUnloadedChunkError") throw error;
        }
    }
    const danger=new Map();
    for(const [id,s] of free){
        const e=s.e;
        if(!e.isValid){clearLight(s);free.delete(id);continue;}
        if(s.expires && world.getAbsoluteTime()>=s.expires){
            free.delete(id);e.remove();continue;
        }
        const dim=e.dimension,v=e.location;
        const players=dim.getPlayers({location:v,maxDistance:40})
            .filter(p=>s.lamp?p.getGameMode()!=="Spectator":vulnerable(p));
        players.sort((a,b)=>distance(a.location,v)-distance(b.location,v));
        const guide=s.lamp && e.getDynamicProperty?.(feeder);
        const food=s.lamp && players.find(p=>distance(p.location,v)<12 &&
            p.getComponent("minecraft:inventory")?.container.getItem(p.selectedSlotIndex)?.typeId==="minecraft:bone_meal");
        s.beg=!!food;
        const p=s.lamp?(food || players.find(p=>p.id===guide)):players[0];
        if(!p && !s.lamp){e.clearVelocity();continue;}
        if(s.lamp){
            if(!danger.has(dim.id)) danger.set(dim.id,dim.getEntities({type:beast}).length>0);
            const alert=danger.get(dim.id);
            if(!s.home || p || now>=s.roam){
                s.home=plus(v,range(-4,5),range(-2,2),range(-4,5));s.roam=now+100;
            }
            if(!dim.isChunkLoaded(v)) continue;
            try{lantern(p??{dimension:dim,location:s.home},s,alert,now);}
            catch(error){
                if(error.name==="LocationInUnloadedChunkError") continue;
                throw error;
            }
            if(!(s.flash>now)){
                s.flash=now+20;
                const targets=dim.getEntities({type:"minecraft:creeper",location:v,maxDistance:9});
                if(targets.length){
                    if(!(s.lit>now)){
                        if(!alert) animate(e,"iluminar");
                        dim.playSound(nsSound+"moth_radiance",v,{volume:1.35});
                        s.lit=now+48;
                    }
                    for(const c of targets){
                        const d=Math.max(.1,distance(v,c.location));
                        c.applyKnockback({x:1.55*(c.location.x-v.x)/d,z:1.55*(c.location.z-v.z)/d},.18);
                    }
                }
            }
        }else flyClot(e,p,s,undefined,now);
    }
},4);

// Um único Vulto por vez. A reserva é síncrona mesmo quando dois jogadores clicam juntos.
let door,again=0;
function hideShade(e){
    if(!e?.isValid) return;
    animate(e,"ocultar");
    system.runTimeout(()=>{if(e.isValid) e.remove();},96);
}
export function claim(e,p){
    if(!door || door.taken || door.e.id!==e.id) return false;
    const current=door;
    current.taken=true;
    system.run(()=>{
        if(p.isValid) p.playSound("mob.witch.celebrate",{volume:3,pitch:.54});
        if(e.isValid) animate(e,"sorrir");
    });
    system.runTimeout(()=>{
        if(door===current){hideShade(e);door=undefined;again=system.currentTick+range(220,480);}
    },30);
    return true;
}
export function wander(players){
    const now=system.currentTick;
    if(door){
        if(door.taken) return;
        if(!door.e.isValid || now>=door.end || !players.length){
            hideShade(door.e);door=undefined;again=now+range(180,480);return;
        }
        const e=door.e;
        const p=players.reduce((a,b)=>distance(a.location,e.location)<distance(b.location,e.location)?a:b);
        face(e,p);return;
    }
    if(!players.length){again=0;return;}
    if(!again){again=now+range(700,1400);return;}
    if(now<again) return;
    const p=players[range(0,players.length)],dim=p.dimension;
    const angle=Math.random()*6.283,r=range(3,14);
    const x=Math.floor(p.location.x+r*Math.sin(angle)),z=Math.floor(p.location.z+r*Math.cos(angle));
    if(!dim.isChunkLoaded({x,y:50,z})) return;
    const b=dim.getTopmostBlock({x,z},158);
    if(!b || b.y>155) return;
    const e=dim.spawnEntity(shade,{x:x+.5,y:b.y+1,z:z+.5});
    e.addTag("eb_exit_shade");
    face(e,p);animate(e,"surgir");
    door={e,end:now+range(360,640),taken:false};
}
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
    if(e.isValid && e.typeId===shade && e.hasTag("eb_exit_shade") && e.id!==door?.e.id) e.remove();
});
