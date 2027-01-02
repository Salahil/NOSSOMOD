import { world, system, MolangVariableMap } from "@minecraft/server";
import { growBlock } from "./clock_growth.js";

const whale="enormousbedrock:cloud_whale",rain="enormousbedrock:rain",flock=new Map();
const rod="enormousbedrock:fish_rod";
const fish=new Set(["cod","salmon","tropical_fish","pufferfish","cooked_cod","cooked_salmon"].map(k=>"minecraft:"+k));
const play=(e,k)=>e.playAnimation("animation.eb_cloud_whale."+k);
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const held=p=>p.getComponent("minecraft:inventory").container.getItem(p.selectedSlotIndex);
const riding=p=>p.getComponent("minecraft:riding")?.entityRidingOn;
const rainDelay=()=>system.currentTick+900+Math.floor(Math.random()*1100);
// A caixa larga pode encostar em vários cactos no mesmo voo.
world.beforeEvents.entityHurt.subscribe(event=>{
    if(event.hurtEntity.typeId===whale && event.damageSource.cause==="contact") event.cancel=true;
});
function track({entity:e}){
    if(!e.isValid || e.typeId!==whale || flock.has(e.id)) return;
    flock.set(e.id,{e,next:system.currentTick+200+Math.floor(Math.random()*201),wet:0,land:0});
}
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entitySpawn.subscribe(track);
function spout(e){
    const s=flock.get(e.id);
    if(!s || s.jet>system.currentTick) return;
    s.jet=system.currentTick+65;
    play(e,"jorrar");
    for(let i=0;i<7;i++) system.runTimeout(()=>{
        if(!e.isValid || !e.dimension.isChunkLoaded(e.location)) return;
        const v=e.location,yaw=e.getRotation().y*Math.PI/180;
        const at={x:v.x-2*Math.sin(yaw),y:v.y+3.14,z:v.z+2*Math.cos(yaw)};
        if(at.y>=e.dimension.heightRange.max || !e.dimension.isChunkLoaded(at)) return;
        try{
            if(!i) e.dimension.playSound("enormousbedrock.whale_spout",at,{volume:2});
            e.dimension.spawnParticle("enormousbedrock:whale_spout",at);
        }catch(error){
            if(error.name!=="LocationInUnloadedChunkError") throw error;
        }
    },15+i*3);
}
world.beforeEvents.playerInteractWithEntity.subscribe(ev=>{
    const e=ev.target,p=ev.player;
    if(e.typeId!==whale || ev.itemStack?.typeId==="minecraft:lead" ||
        (e.getComponent("minecraft:leashable")?.isLeashed && !ev.itemStack)) return;
    ev.cancel=true;
    const s=flock.get(e.id);
    if(!s) return;
    system.run(()=>{
        if(!e.isValid || !p.isValid || e.dimension.id!==p.dimension.id || near(e.location,p.location)>9) return;
        const seat=e.getComponent("minecraft:rideable");
        if(riding(p)?.id===e.id){spout(e);return;}
        if(seat.getRiders().length) return;
        if(s.land>system.currentTick && s.guest===p.id){
            if(seat.addRider(p)) s.land=0;
            return;
        }
        const it=held(p);
        if(!fish.has(it?.typeId)) return;
        if(p.getGameMode()!=="Creative"){
            if(it.amount>1){it.amount--;p.getComponent("minecraft:inventory").container.setItem(p.selectedSlotIndex,it);}
            else p.getComponent("minecraft:inventory").container.setItem(p.selectedSlotIndex,undefined);
        }
        s.guest=p.id;s.land=system.currentTick+148;s.down=p.location.y;
        e.setDynamicProperty("eb:sky_kept",true);
        e.dimension.spawnParticle("enormousbedrock:moth_hearts",{...e.location,y:e.location.y+3.7});
        play(e,"pousar");
        e.dimension.playSound("enormousbedrock.whale_gulp",e.location,{volume:2});
    });
});
function call(p,it){
    const mount=riding(p);
    if(mount?.typeId===whale && it?.typeId!=="minecraft:goat_horn") spout(mount);
    if(it?.typeId!=="minecraft:goat_horn") return;
    for(const e of p.dimension.getEntities({type:whale,location:p.location,maxDistance:40})){
        const s=flock.get(e.id);
        if(!s || s.song>system.currentTick) continue;
        s.song=system.currentTick+130;
        play(e,"cantar");
        e.dimension.playSound("enormousbedrock.whale_call",e.location,{volume:3});
    }
}
world.afterEvents.itemStartUse.subscribe(({source,itemStack})=>call(source,itemStack));
world.afterEvents.itemUse.subscribe(({source,itemStack})=>call(source,itemStack));
world.beforeEvents.playerInteractWithBlock.subscribe(ev=>{
    if(!ev.isFirstEvent) return;
    const e=riding(ev.player);
    if(e?.typeId===whale && ev.itemStack?.typeId!=="minecraft:goat_horn") system.run(()=>{if(e.isValid) spout(e);});
});
system.beforeEvents.startup.subscribe(({itemComponentRegistry})=>{
    itemComponentRegistry.registerCustomComponent("enormousbedrock:whale_jet",{onUse:({source})=>{
        const e=riding(source);
        if(e?.typeId===whale) spout(e);
    }});
});
const vegetation=["short_grass","short_grass","fern","cornflower","poppy","oxeye_daisy","dandelion"];
const crops=new Set(["wheat","carrots","potatoes","beetroot","pumpkin_stem","melon_stem","sweet_berry_bush"]);
export function waterPlant(b){
    if(!b?.typeId.startsWith("minecraft:")) return;
    const id=b.typeId.slice(10);
    if(crops.has(id)){
        const max=id==="sweet_berry_bush"?3:7;
        const n=b.permutation.getState("growth");
        if(typeof n==="number" && n<max) b.setPermutation(b.permutation.withState("growth",Math.min(n+2,max)));
    }else if(id==="grass_block"){
        const top=b.above();
        if(top?.isAir) top.setType("minecraft:"+vegetation[Math.floor(Math.random()*vegetation.length)]);
    }else if(/^(reeds|bamboo|bamboo_sapling|dirt|[a-z_]+_sapling)$/.test(id)) growBlock(b,b.location);
}
// Percorre uma faixa por vez. A área não depende da colisão visual das gotas.
export function irrigate(dim,v,row){
    const x=Math.floor(v.x),y=Math.floor(v.y),z=Math.floor(v.z);
    const bottom=Math.max(dim.heightRange.min,y-144);
    for(let dz=row??-5;dz<=(row??5);dz++) for(let dx=-5;dx<=5;dx++){
        const at={x:x+dx,y:y-1,z:z+dz};
        if(!dim.isChunkLoaded(at)) continue;
        // Um raio por coluna pula o ar entre as ilhas e a superfície.
        const start={x:at.x+.5,y:y-.01,z:at.z+.5};
        if(y<=bottom || y>dim.heightRange.max) continue;
        const first=dim.getBlockFromRay(start,{x:0,y:-1,z:0},
            {maxDistance:y-bottom,includePassableBlocks:true,includeLiquidBlocks:true});
        if(!first) continue;
        // Inclui o cultivo mesmo quando a colisão apontou para o solo.
        at.y=Math.min(y-1,first.block.y+1);
        for(;at.y>=bottom;at.y--){
            const b=dim.getBlock(at);
            if(!b || b.isAir) continue;
            if(b.typeId==="minecraft:grass_block"){
                if(Math.random()<.4 && b.above()?.isAir) waterPlant(b);
                break;
            }
            if(b.typeId==="minecraft:dirt"){
                if(b.above()?.isAir) growBlock(b,b.location);
                break;
            }
            waterPlant(b);
            if(crops.has(b.typeId.slice(10))) break;
        }
    }
}

export function shower(dim,v,phase=0){
    if(!dim.isChunkLoaded(v)) return;
    for(let i=phase;i<121;i+=5){
        const x=Math.floor(v.x)+i%11-5,z=Math.floor(v.z)+Math.floor(i/11)-5;
        const start={x:x+.5,y:v.y,z:z+.5};
        if(!dim.isChunkLoaded(start)) continue;
        try{
            const reach=Math.min(48,v.y-dim.heightRange.min-1);
            if(reach<=1) continue;
            const hit=dim.getBlockFromRay(start,{x:0,y:-1,z:0},{maxDistance:reach,includeLiquidBlocks:true,includePassableBlocks:true});
            const y=hit?hit.block.y+1.4:v.y-reach;
            if(y>=v.y) continue;
            const vars=new MolangVariableMap();
            vars.setFloat("variable.eb_fall",(v.y-y)/38);
            dim.spawnParticle("enormousbedrock:cloud_rain",start,vars);
            if(hit) dim.spawnParticle("minecraft:rain_splash_particle",{x:start.x,y,z:start.z});
        }catch(error){
            if(error.name!=="LocationInUnloadedChunkError") throw error;
        }
    }
}
export function destination(s,now,v,aim,lure){
    if(now<s.land) return {x:v.x,y:s.down,z:v.z};
    if(aim || lure){
        s.goal=undefined;
        if(lure) return {...lure,y:lure.y+.7};
        return {x:v.x+aim.x*8,y:v.y+aim.y*8,z:v.z+aim.z*8};
    }
    if(!s.goal || now>=s.change || near(v,s.goal)<2){
        const a=Math.random()*2*Math.PI,r=7+Math.random()*13;
        s.goal={x:v.x+r*Math.sin(a),y:v.y+Math.random()*6-3,z:v.z+r*Math.cos(a)};
        s.change=now+90+Math.floor(Math.random()*100);
    }
    return s.goal;
}
function glide(s,now){
    const e=s.e,v=e.location,d=e.dimension;
    if(!d.isChunkLoaded(v)) return;
    const rider=e.getComponent("minecraft:rideable").getRiders()[0];
    const lead=e.getComponent("minecraft:leashable");
    const lure=!rider && !lead?.isLeashed && d.getPlayers({location:v,maxDistance:36})
        .filter(p=>{const id=held(p)?.typeId;return id===rod || fish.has(id);})
        .sort((a,b)=>near(a.location,v)-near(b.location,v))[0];
    if(!lead?.isLeashed){
        const aim=rider && held(rider)?.typeId===rod?rider.getViewDirection():undefined;
        const t=destination(s,now,v,aim,lure?.location);
        const dist=near(v,t);
        const f=(lure && dist<3.4 && now>=s.land)?0:Math.min(aim ? .32 : .18,dist*.12)/Math.max(.01,dist);
        e.clearVelocity();
        if(dist>.1){
            const dx=t.x-v.x,dz=t.z-v.z;
            if(Math.hypot(dx,dz)>.1) e.setRotation({x:0,y:Math.atan2(-dx,dz)*180/Math.PI});
            if(f) e.applyImpulse({x:dx*f,y:(t.y-v.y)*f,z:dz*f});
        }
    }else s.goal=undefined;
    const day=world.getTimeOfDay();
    const sunny=d.id==="minecraft:overworld" && day<12000 && e.getProperty("enormousbedrock:clear")!==false;
    if(sunny && now>=s.next && now>=s.land){
        s.next=rainDelay();s.wet=now+240;
    }
    const wet=sunny && now<s.wet;
    if(e.getProperty(rain)!==wet) e.setProperty(rain,wet);
    if(wet){
        if(!(s.grow>now)){s.grow=now+60;s.row=-5;s.origin={...v};}
        if(s.row<=5) irrigate(d,s.origin,s.row++);
    }
    if(wet && !(s.drop>now)){
        s.drop=now+20;
        if(!(s.clip>now)){play(e,"chover");s.clip=now+76;d.playSound("enormousbedrock.whale_rain",v,{volume:2});}
        s.phase=((s.phase??-1)+1)%5;shower(d,v,s.phase);
    }
}
system.runInterval(()=>{
    for(const [id,s] of flock){
        if(!s.e.isValid){flock.delete(id);continue;}
        try{glide(s,system.currentTick);}catch(error){
            if(error.name!=="LocationInUnloadedChunkError") throw error;
        }
    }
},4);
