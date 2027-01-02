import { oil, salt, verdigris, waxParticles } from "../../lib/copper.js";
import { system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { isCreative } from "../../lib/durability.js";
import { pulse } from "./clock_growth.js";

const TYPE="enormousbedrock:clockmaker_golem", PHASE="enormousbedrock:clock_phase", WAX="enormousbedrock:waxed";
const COPPER="minecraft:copper_block", HEAD="minecraft:carved_pumpkin", COMB="minecraft:honeycomb";
const wound="eb:needs_winding";
const brains=new Map();
function oxidize(e){
    e.triggerEvent("eb:stop");
    e.setProperty(PHASE,2);
    play(e,"oxidar");
    verdigris(e.dimension,e.location,3);
    for(const t of [12,26,40]) system.runTimeout(()=>{
        if(e.isValid && e.getProperty(PHASE)===2) verdigris(e.dimension,e.location,3);
    },t);
}
const play=(e,clip)=>e.playAnimation("animation.eb_clockmaker_golem."+clip);

function consume(player,slot,id){
    const bag=player.getComponent("minecraft:inventory")?.container;
    const stack=bag?.getItem(slot);
    if(player.selectedSlotIndex!==slot || stack?.typeId!==id) return false;
    if(!isCreative(player)){
        if(stack.amount===1) bag.setItem(slot);
        else {stack.amount--;bag.setItem(slot,stack);}
    }
    return true;
}

// Confere a face da moldura e reserva a abóbora apenas para a montagem completa.
const normals={Up:[0,1,0],Down:[0,-1,0],North:[0,0,-1],South:[0,0,1],East:[1,0,0],West:[-1,0,0]};
world.beforeEvents.playerInteractWithBlock.subscribe(event=>{
    if(event.cancel || event.itemStack?.typeId!==HEAD) return;
    const {block,player}=event;
    const {dimension,location}=block;
    const [dx,dy,dz]=normals[event.blockFace];
    const x=location.x+dx,y=location.y+dy,z=location.z+dz;
    function frame(){
        for(const [a,b,face] of [[0,-1,2],[0,1,3],[-1,0,4],[1,0,5]]){
            const f=safeGetBlock(dimension,x+a,y-1,z+b);
            if(f && f.typeId==="minecraft:glow_frame" &&
                f.permutation.getState("facing_direction")===face) return f;
        }
    }
    const valid=()=>safeGetBlock(dimension,x,y,z)?.isAir &&
        safeGetBlock(dimension,x,y-1,z)?.typeId==="minecraft:copper_bulb" &&
        safeGetBlock(dimension,x,y-2,z)?.typeId===COPPER && frame();
    if(!valid()) return;
    event.cancel=true;
    if(!event.isFirstEvent) return;
    const slot=player.selectedSlotIndex;
    system.run(()=>{
        if(!player.isValid || player.dimension.id!==dimension.id || !valid()) return;
        const bag=player.getComponent("minecraft:inventory")?.container;
        const stack=bag?.getItem(slot);
        if(player.selectedSlotIndex!==slot || stack?.typeId!==HEAD) return;
        const upper=safeGetBlock(dimension,x,y-1,z),lower=safeGetBlock(dimension,x,y-2,z);
        try{
            upper.setType("minecraft:air");
            lower.setType("minecraft:air");
            dimension.spawnEntity(TYPE,{x:x+.5,y:y-2,z:z+.5});
        }catch(error){
            upper.setType("minecraft:copper_bulb");
            lower.setType(COPPER);
            throw error;
        }
        // A remoção do suporte faz a moldura e o conteúdo caírem pelas regras vanilla.
        consume(player,slot,HEAD);
    });
});

function brain(e){
    if(!brains.has(e.id)) brains.set(e.id,{next:system.currentTick+200});
    return brains.get(e.id);
}
function resume(e,s){
    e.setProperty(PHASE,0);
    e.triggerEvent("eb:roam");
    s.next=system.currentTick+600;
}
world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
    const {player,target:e,itemStack}=event;
    if(event.cancel || e.typeId!==TYPE || ![COMB,oil,salt].includes(itemStack?.typeId)) return;
    event.cancel=true;
    const slot=player.selectedSlotIndex, id=itemStack.typeId;
    system.run(()=>{
        if(!e.isValid || !player.isValid || player.dimension.id!==e.dimension.id || e.getProperty(WAX)) return;
        const s=brain(e);
        if(s.working || (id===salt && e.getProperty(PHASE)===2) || !consume(player,slot,id)) return;
        s.job=undefined;
        if(id===salt){oxidize(e);return;}
        e.setProperty(WAX,true);
        e.setProperty(PHASE,0);
        e.triggerEvent("eb:stop");
        play(e,"encerar");
        waxParticles(e.dimension,e.location,3);
        s.waking=system.currentTick+72;
    });
});

// Recupera animações interrompidas por descarregamento sem repetir o pulso.
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
    if(e.typeId!==TYPE) return;
    brains.delete(e.id);
    if(e.getProperty(PHASE)!==2 || e.getProperty(WAX)) resume(e,brain(e));
});
function tick(e,now){
    const s=brain(e);
    if(s.waking){
        if(now>=s.waking){s.waking=0;resume(e,s);}
        return;
    }
    if(e.getProperty(PHASE)===2 || now<s.next) return;
    if(s.working && !s.job){
        if(now<s.end) return;
        s.working=false;
        e.setDynamicProperty(wound,true);
        if(e.getProperty(WAX)) resume(e,s);
        else oxidize(e);
        return;
    }
    if(!s.job){
        if(e.getDynamicProperty(wound)){
            e.setDynamicProperty(wound,false);
            e.triggerEvent("eb:stop");
            play(e,"dar_corda");
            s.waking=now+60;
            return;
        }
        s.job=pulse(e);
    }
    // A primeira mudança válida inicia o gesto. Sem alvo, recua até dois minutos.
    for(let i=0;i<96;i++){
        const result=s.job.next();
        if(result.done){
            s.job=undefined;
            if(!s.working){
                s.idle=Math.min(2400,(s.idle||300)*2);
                s.next=now+s.idle;
            }
            break;
        }
        if(result.value && !s.working){
            e.triggerEvent("eb:stop");
            e.setProperty(PHASE,1);
            play(e,"acelerar");
            s.working=true;
            s.end=now+76;
            s.idle=0;
        }
        if(result.value===-1) break;
    }
}
system.runInterval(()=>{
    const seen=new Set();
    for(const name of ["overworld","nether","the_end"]){
        for(const e of world.getDimension(name).getEntities({type:TYPE})){
            seen.add(e.id);
            tick(e,system.currentTick);
        }
    }
    for(const id of brains.keys()) if(!seen.has(id)) brains.delete(id);
},4);
