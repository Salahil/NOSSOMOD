import {dark} from "./night_light.js";
import {world,system,EntityDamageCause} from "@minecraft/server";

const ns="enormousbedrock:",boss=ns+"colossal_clot",brute=ns+"clotted_brute";
const actors=new Map();
const sound=(e,key,pitch=1)=>e.dimension.playSound("enormousbedrock.clot_"+key,e.location,{volume:2.4,pitch});
const duration={bocarra:60,soltar_crias:68,cuspir_triplo:52,chicotada:40,urro:52,porrada:40,estocada:32,trombada:44};
const vulnerable=p=>p.isValid && ["Survival","Adventure"].includes(p.getGameMode());
function track({entity:e}){
    if(!e.isValid || (e.typeId!==boss && e.typeId!==brute) || actors.has(e.id)) return;
    if(e.typeId===brute) e.triggerEvent(ns+"pursue");
    actors.set(e.id,{e,large:e.typeId===boss,next:0,roar:0,spawn:0,spit:0,charge:0});
}
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entitySpawn.subscribe(track);
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>actors.delete(e.id));

world.afterEvents.entityHurt.subscribe(({hurtEntity:e})=>{
    if(!e.isValid) return;
    const base=e.typeId===boss?.64:e.typeId===brute?.89:e.typeId===ns+"clot"?1.27:0;
    if(base) sound(e,"hurt",base*(.92+Math.random()*.16));
});

function direction(a,b){
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d=Math.max(.01,Math.hypot(x,y,z));
    return {x:x/d,y:y/d,z:z/d,d};
}
function visible(e,p){
    const start={...e.location,y:e.location.y+(e.typeId===boss?2.9:1.8)};
    const {x,y,z,d}=direction(start,p.getHeadLocation());
    return d<.2 || !e.dimension.getBlockFromRay(start,{x,y,z},{maxDistance:d-.1});
}
function face(e,p){
    const {x,z}=direction(e.location,p.location);
    const yaw=Math.atan2(-x,z);
    e.setRotation({x:0,y:yaw*180/Math.PI});
    return {x:-Math.sin(yaw),z:Math.cos(yaw)};
}
export function volley(e,p,index){
    const a=face(e,p),side=[-.19,1.18,-1.25][index],v=e.location;
    const from={x:v.x+a.x*1.45+a.z*side,y:v.y+[3.56,2.81,3][index],z:v.z+a.z*1.45-a.x*side};
    if(!e.dimension.isChunkLoaded(from) || !e.dimension.getBlock(from)?.isAir) return;
    const {x,y,z,d}=direction(from,p.getHeadLocation());
    const projectile=e.dimension.spawnEntity(ns+"blood_glob",from).getComponent("minecraft:projectile");
    projectile.owner=e;
    projectile.shoot({x:x*.65,y:y*.65+.0038*d,z:z*.65});
    sound(e,"spit",.78+index*.1);
}
function brood(e){
    const d=e.dimension,v=e.location,type=ns+"clot";
    let count=d.getEntities({location:v,maxDistance:36,type}).length;
    for(const sign of [-1,1]){
        const at={x:Math.floor(v.x+sign*2.6)+.5,y:Math.floor(v.y)+2,z:Math.floor(v.z)+.5};
        if(count>=4 || !d.isChunkLoaded(at) || !d.getBlock(at)?.isAir) continue;
        if(e.hasTag?.("eb_red_night") && !dark(d,at)) continue;
        const child=d.spawnEntity(type,at);
        child.addTag("eb_brood");
        if(e.hasTag?.("eb_red_night")){
            child.addTag("eb_red_night");
            child.setDynamicProperty("eb:blood_rain",world.getDay());
        }
        child.setDynamicProperty("eb:expires",world.getAbsoluteTime()+1800);
        count++;
    }
    sound(e,"spit",.55);
}
function hit(e,p,damage){
    return p.applyDamage(damage,{damagingEntity:e,cause:EntityDamageCause.entityAttack});
}
export function impact(s,t){
    const {e,p,action,aim}=s;
    if(action==="cuspir_triplo"){
        const index=[12,20,28].indexOf(t);
        if(index>=0) volley(e,p,index);
    }else if(action==="soltar_crias" && t===40) brood(e);
    else if(action==="trombada" && t>=10 && t<=32 && !s.hit){
        const speed=e.getVelocity();
        e.applyImpulse({x:aim.x*.88-speed.x,y:0,z:aim.z*.88-speed.z});
        for(const victim of e.dimension.getPlayers({location:e.location,maxDistance:2.65})){
            if(!vulnerable(victim) || !visible(e,victim)) continue;
            s.hit=true;
            if(hit(e,victim,8)){
                victim.addEffect("mining_fatigue",160,{amplifier:1});
                victim.applyKnockback({x:aim.x*1.6,z:aim.z*1.6},.35);
            }
            sound(e,"brute");break;
        }
    }else if(action==="porrada" && t===20){
        for(const victim of e.dimension.getPlayers({location:e.location,maxDistance:4.5}))
            if(vulnerable(victim) && visible(e,victim)) hit(e,victim,13);
    }else if((action==="chicotada" || action==="estocada") && t===12){
        sound(e,"lash",s.large?.78:1.12);
        const a=direction(e.location,p.location);
        if(a.d<=(s.large?3.5:3.9) && a.x*aim.x+a.z*aim.z>0 && visible(e,p)) hit(e,p,s.large?9:5);
    }
}
function start(s,action,now){
    const {e,p}=s;
    s.action=action;s.time=now;s.next=now+duration[action]+6;s.hit=false;
    if(!s.large) e.triggerEvent(ns+"windup");
    s.aim=face(e,p);
    e.playAnimation("animation.eb_"+e.typeId.slice(ns.length)+"."+action);
    if(action==="bocarra" || action==="urro") sound(e,"colossus",s.large?1:1.35);
    if(action==="porrada" || action==="trombada") sound(e,"brute",action==="porrada"?.83:1.1);
}
function fight(s,now){
    const {e,large}=s;
    if(s.p && (!vulnerable(s.p) || s.p.dimension.id!==e.dimension.id || direction(e.location,s.p.location).d>40)){
        if(!large && s.action) e.triggerEvent(ns+"pursue");
        s.p=undefined;s.action=undefined;
    }
    if(!s.p){
        if(s.search>now) return;
        s.search=now+10;
        s.p=e.dimension.getPlayers({location:e.location,maxDistance:32,closest:8}).find(p=>vulnerable(p) && visible(e,p));
        if(!s.p) return;
        s.roar=now;s.spawn=now+200;
    }
    const p=s.p;
    if(s.action && now-s.time<duration[s.action]){
        if(large) e.clearVelocity();
        const elapsed=now-s.time;
        if(!large){
            const turnUntil={estocada:10,porrada:16,trombada:8,urro:52}[s.action];
            if(elapsed<=turnUntil) s.aim=face(e,p);
            else e.setRotation({x:0,y:Math.atan2(-s.aim.x,s.aim.z)*180/Math.PI});
        }
        impact(s,elapsed);
        return;
    }
    if(!large && s.action) e.triggerEvent(ns+"pursue");
    s.action=undefined;
    if(now<s.next) return;
    const a=direction(e.location,p.location);
    if(!visible(e,p)){
        if(!s.lost) s.lost=now;
        if(now-s.lost>60){s.p=undefined;s.lost=0;}
        return;
    }
    s.lost=0;
    face(e,p);
    if(now>=s.roar){
        s.roar=now+360+Math.floor(Math.random()*240);
        start(s,large?"bocarra":"urro",now);
    }else if(large){
        if(now>=s.spawn){
            s.spawn=now+440;start(s,"soltar_crias",now);
        }else if(now>=s.spit && a.d<=24 && (a.d>5 || Math.random()<.3)){
            s.spit=now+140;start(s,"cuspir_triplo",now);
        }else if(a.d<=3.25) start(s,"chicotada",now);
        else{
            e.clearVelocity();
            e.applyImpulse({x:a.x*.23,y:a.y*.23,z:a.z*.23});
        }
    }else if(a.d>=5 && a.d<=18 && now>=s.charge){
        s.charge=now+160;start(s,"trombada",now);
    }else if(a.d<=3.5) start(s,Math.random()<.3?"porrada":"estocada",now);
}
system.runInterval(()=>{
    for(const [id,s] of actors){
        if(!s.e.isValid){actors.delete(id);continue;}
        try{fight(s,system.currentTick);}catch(error){
            if(error.name!=="LocationInUnloadedChunkError" && error.name!=="InvalidEntityError") throw error;
        }
    }
},2);
