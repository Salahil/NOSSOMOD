import { system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { buffer, collect, transfer, variants, locked } from "../../lib/copper_storage.js";
import { walk, catchUp } from "./chest_path.js";

const CHEST="enormousbedrock:chest_golem", SEAT="enormousbedrock:seated", OPEN="enormousbedrock:open";
const GUIDE="eb:chest_guide", PARK="eb:chest_park", DRAIN="eb:chest_drain";
const states=new Map();
function state(e){
    if(!states.has(e.id)) states.set(e.id,{next:0,waiting:new Set()});
    return states.get(e.id);
}
function move(e,s,stop){
    if(stop) s.path=undefined;
    if(s.stopped===stop) return;
    e.triggerEvent(stop?"eb:stay":"eb:walk");
    s.stopped=stop;
}
const sound=(e,key,volume=1)=>e.dimension.playSound(key,e.location,{volume});
const play=(e,clip)=>e.playAnimation("animation.eb_chest_golem."+clip);

world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
    if(e.typeId!==CHEST) return;
    e.setDynamicProperty("eb:label_checked",true);
    e.setDynamicProperty(PARK,true);
    e.setProperty(SEAT,true);
});
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
    if(e.typeId===CHEST && e.nameTag==="Golem de Baú" && !e.getDynamicProperty("eb:label_checked"))
        e.nameTag="";
    if(e.typeId===CHEST) e.setDynamicProperty("eb:label_checked",true);
});

world.afterEvents.playerPlaceBlock.subscribe(({block})=>{
    if(block.typeId!=="minecraft:carved_pumpkin") return;
    const {dimension,location:{x,y,z}}=block;
    const base=safeGetBlock(dimension,x,y-1,z);
    if(base?.typeId!=="minecraft:chest") return;
    const box=buffer(base);
    if(box?.size!==27 || box.emptySlotsCount!==27) return;
    const top=block.permutation,bottom=base.permutation;
    try{
        block.setType("minecraft:air");
        base.setType("minecraft:air");
        dimension.spawnEntity(CHEST,{x:x+.5,y:y-1,z:z+.5});
    } catch(err){
        base.setPermutation(bottom);
        block.setPermutation(top);
        throw err;
    }
});

world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
    const {player,target:e}=event;
    if(event.cancel || e.typeId!==CHEST || event.itemStack?.typeId==="minecraft:name_tag") return;
    const sneak=player.isSneaking;
    if(sneak) event.cancel=true;
    system.run(()=>{
        if(!e.isValid || !player.isValid || e.dimension.id!==player.dimension.id) return;
        const s=state(e);
        if(s.last===system.currentTick && s.player===player.id) return;
        s.last=system.currentTick;
        s.player=player.id;
        if(sneak){
            if(s.toggle>system.currentTick) return;
            s.toggle=system.currentTick+6;
            const rise=!!e.getDynamicProperty(PARK);
            if(rise) e.setDynamicProperty(GUIDE,player.id);
            e.setDynamicProperty(PARK,!rise);
            return;
        }
        move(e,s,true);
        e.lookAt(player.getHeadLocation());
        if(!e.getProperty(OPEN)) sound(e,"random.chestopen");
        e.triggerEvent("eb:open");
        s.viewer=player;
    });
});

world.afterEvents.entityHurt.subscribe(({hurtEntity:e})=>{
    if(e.typeId===CHEST) sound(e,"dig.wood",1.5);
});

// Os antigos mantêm a capacidade física até a carga oculta ser recuperada.
// A coleta e a descarga só enxergam os 27 espaços da tela.
function visible(bag){
    if(bag.size<=27) return bag;
    let empty=0, next=27;
    for(let i=0;i<27;i++){
        if(bag.getItem(i)) continue;
        while(next<bag.size && !bag.getItem(next)) next++;
        if(next<bag.size) bag.swapItems(next++,i,bag);
        else empty++;
    }
    return {size:27,emptySlotsCount:empty,getItem:i=>bag.getItem(i),setItem:(i,v)=>bag.setItem(i,v)};
}

function gather(e,bag,s,now,mobile){
    if(!bag.emptySlotsCount || bag.emptySlotsCount===bag.size) return false;
    const nearby=e.dimension.getEntities({type:"minecraft:item",location:e.location,maxDistance:mobile?6:2.6});
    // Aguarda um ciclo para não disputar os drops de morte com o Totem e a Lápide.
    const previous=s.waiting;
    s.waiting=new Set();
    if(!nearby.length) return false;
    const samples=new Set();
    for(let i=0;i<bag.size;i++){
        const item=bag.getItem(i);
        if(item) samples.add(item.typeId);
    }
    const {x,y,z}=e.location;
    let target,dist=Infinity;
    for(const item of nearby){
        if(!item.isValid || !samples.has(item.getComponent("minecraft:item")?.itemStack?.typeId)) continue;
        s.waiting.add(item.id);
        const p=item.location;
        const d=Math.hypot(x-p.x,y-p.y,z-p.z);
        if(d<dist){target=item;dist=d;}
    }
    if(!target) return false;
    if(dist>2.6){
        return mobile && walk(e,s,target.location,2.2,now);
    } else if(now>=s.next && previous.has(target.id) && collect(target,bag)){
        play(e,"guardar_item");
        sound(e,"random.chestopen",.65);
        s.next=now+56;
    }
    return true;
}

export function tickChest(e,players,now){
    const inventory=buffer(e);
    if(!inventory) return;
    const s=state(e);
    if(e.isOnGround===false && e.getVelocity().y<-.12){
        e.setDynamicProperty(PARK,false);
        e.setDynamicProperty(DRAIN,false);
        if(e.getProperty(SEAT)) e.setProperty(SEAT,false);
        move(e,s,false);
        return;
    }
    if(e.getProperty(OPEN)){
        move(e,s,true);
        if(s.viewer?.isValid && s.viewer.dimension.id===e.dimension.id)
            e.lookAt(s.viewer.getHeadLocation());
        return;
    }
    if(s.viewer){
        sound(e,"random.chestclosed");
        s.viewer=undefined;
    }
    const bag=visible(inventory);
    const {x,y,z}=e.location;
    const below=safeGetBlock(e.dimension,x,y-.2,z);
    const above=safeGetBlock(e.dimension,x,y+1,z);
    const copper=above && variants.has(above.typeId);
    const hopper=below?.typeId==="minecraft:hopper" || !!copper;
    const full=bag.emptySlotsCount===0;
    const parked=!!e.getDynamicProperty(PARK);
    // Uma descarga iniciada por lotação continua até a última pilha.
    const drain=hopper && bag.emptySlotsCount<bag.size && (full || parked || !!e.getDynamicProperty(DRAIN));
    if(drain!==!!e.getDynamicProperty(DRAIN)) e.setDynamicProperty(DRAIN,drain);
    const sit=full || parked || drain;
    if(sit!==e.getProperty(SEAT)){
        e.setProperty(SEAT,sit);
        play(e,sit?"sentar":"ficar_de_pe");
    }
    move(e,s,sit);
    if(drain){
        if(below?.typeId==="minecraft:hopper" && !below.permutation.getState("toggle_bit") && !(below.getRedstonePower()>0))
            transfer(bag,buffer(below));
        else if(copper && !locked(above)) transfer(bag,buffer(above));
    }
    if(sit){
        if(parked && !hopper && !full) gather(e,bag,s,now,false);
        return;
    }
    const guide=players.get(e.getDynamicProperty(GUIDE));
    const [danger]=e.dimension.getEntities({families:["monster"],location:e.location,maxDistance:9,closest:1});
    if(guide && (danger || Math.hypot(guide.location.x-x,guide.location.z-z)>24) && catchUp(e,s,guide,now)) return;
    if(danger){
        const m=danger.location;
        const dx=x-m.x,dz=z-m.z,d=Math.hypot(dx,dz);
        // Se o guia está do lado seguro, voltar para ele já é uma rota de fuga.
        const p=guide?.location;
        if(p && (p.x-x)*dx+(p.z-z)*dz>0 && Math.hypot(p.x-x,p.z-z)>2.5){
            if(walk(e,s,p,2,now,m)) return;
        }
        if(d<6 || (s.retreat && d<8)){
            s.retreat=true;
            const scale=10/(d||1);
            walk(e,s,{x:m.x+(d?dx:1)*scale,y,z:m.z+dz*scale},1,now,m);
            return;
        }
        s.retreat=false;
        // Mantém distância, mas pode contornar a ameaça para alcançar o guia.
        if(p && Math.hypot(p.x-x,p.z-z)>3.6 && Math.hypot(p.x-m.x,p.z-m.z)>6)
            walk(e,s,p,2,now,m);
        return;
    }
    s.retreat=false;
    if(gather(e,bag,s,now,true)) return;
    if(!guide || catchUp(e,s,guide,now)) return;
    const p=guide.location;
    const distance=Math.hypot(p.x-x,p.z-z);
    if(distance<2.5) s.follow=false;
    if(distance>3.6) s.follow=true;
    if(s.follow) walk(e,s,p,2,now);
}

system.runInterval(()=>{
    const seen=new Set();
    for(const id of ["overworld","nether","the_end"]){
        const dim=world.getDimension(id);
        const golems=dim.getEntities({type:CHEST});
        if(!golems.length) continue;
        const players=new Map(dim.getPlayers().map(p=>[p.id,p]));
        for(const e of golems){
            seen.add(e.id);
            tickChest(e,players,system.currentTick);
        }
    }
    for(const id of states.keys()) if(!seen.has(id)) states.delete(id);
},5);
