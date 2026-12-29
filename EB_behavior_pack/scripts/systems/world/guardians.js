import { world, system, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";
import { STONE,TOMB,CORE,OWNER,DUE,LOADED,PHASE,arrivals,GRAVE_END,emerge,bag,now,record,guardian,graveCards,prefix,receive } from "../../lib/graves.js";

const created="eb:grave_created", ended=GRAVE_END;
const cleanAll="eb:clear_stones", cleanUnnamed="eb:clear_unnamed", cleanLarge="eb:clear_tombs";
const playing=new Map();
const worlds=["overworld","nether","the_end"];

// Uma limpeza só alcança guardiões que já existiam quando ela foi solicitada.
// A hora absoluta pode retroceder e dois eventos podem ocorrer no mesmo tick.
const generation=key=>Number(world.getDynamicProperty(key+"_seq") ?? 0);
function stamp(e) {
    for (const key of e.typeId===TOMB?[cleanLarge]:[cleanAll,cleanUnnamed])
        e.setDynamicProperty(key,generation(key));
}
const outdated=(e,key)=>Number(e.getDynamicProperty(key) ?? 0)<generation(key);

function animate(entity,action) {
    entity.playAnimation("animation.eb_"+entity.typeId.split(":")[1]+"."+action);
}
function forget(e) {
    world.setDynamicProperty(prefix+e.id,undefined);
    arrivals.delete(e.id);
    playing.delete(e.id);
}
function remove(e) {
    forget(e);
    e.remove();
}
function empty(e) {
    e.setDynamicProperty(OWNER,undefined);
    e.setDynamicProperty(ended,now());
    forget(e);
    if (e.typeId===TOMB) e.setProperty(LOADED,false);
}
function evolve(e) {
    const source=bag(e);
    if (!source) return e;
    const next=e.dimension.spawnEntity(TOMB,e.location);
    try {
        const target=bag(next);
        if (!target || target.size<source.size) throw Error("Inventário de Mausoléu indisponível");
        let cost=1;
        for (let i=0;i<source.size;i++) {
            const stack=source.getItem(i);
            if (!stack) continue;
            if (cost && stack.typeId===CORE) {
                cost=0;
                if (stack.amount===1) continue;
                stack.amount--;
            }
            target.setItem(i,stack);
        }
        if (e.nameTag) next.nameTag=e.nameTag;
        next.setDynamicProperty(created,now());
        next.setDynamicProperty(OWNER,e.getDynamicProperty(OWNER));
        next.setProperty(LOADED,true);
        if (target.emptySlotsCount===target.size) empty(next);
        else record(next);
        remove(e);
    } catch (error) {
        remove(next);
        throw error;
    }
    animate(next,"emergir");
    return next;
}
function spill(e) {
    const inv=bag(e);
    if (!inv) return;
    for (let i=0;i<inv.size;i++) {
        const item=inv.getItem(i);
        if (!item) continue;
        const drop=e.dimension.spawnItem(item,e.location);
        try { inv.setItem(i,undefined); }
        catch (error) { drop.remove(); throw error; }
    }
    remove(e);
}

// Devolver dura 4,6 s e descansar dura 3,4 s. O prazo fica salvo
// para a despedida sobreviver ao descarregamento durante os clipes.
const RETURN_TICKS=94, REST_TICKS=68;
function delivered(e) {
    if (!e.isValid || e.typeId!==STONE || e.getDynamicProperty(OWNER) ||
        typeof e.getDynamicProperty(ended)!=="number") return false;
    const inv=bag(e);
    return !!inv && inv.emptySlotsCount===inv.size;
}
function finish(e) {
    if (!delivered(e) || !e.getDynamicProperty("eb:resting")) return;
    // A Lápide é imune a dano. A despedida já terminou e a carga foi devolvida.
    remove(e);
}
function rest(e) {
    if (!delivered(e)) return;
    if (e.getDynamicProperty("eb:resting")) return;
    e.setDynamicProperty("eb:resting",true);
    e.setProperty(PHASE,3);
    system.runTimeout(()=>finish(e),REST_TICKS);
}

function upkeep(e) {
    if (!e.isValid || !guardian(e)) return;
    const large=e.typeId===TOMB;
    const birth=Number(e.getDynamicProperty(created) ?? now());
    if (e.getDynamicProperty(created)===undefined) e.setDynamicProperty(created,birth);

    if (outdated(e,large ? cleanLarge : cleanAll) || (!large && !e.nameTag && outdated(e,cleanUnnamed))) {
        spill(e);
        return;
    }
    if (e.getDynamicProperty(OWNER)) {
        if (!large && now()>=Number(e.getDynamicProperty(DUE))) return evolve(e);
        record(e);
    } else {
        const end=e.getDynamicProperty(ended);
        if (!large && typeof end==="number") {
            if (now()-end>=RETURN_TICKS+REST_TICKS && e.getDynamicProperty("eb:resting")) return finish(e);
            if (now()-end>=RETURN_TICKS) rest(e);
        }
        if (large && !e.nameTag && now()-Number(end ?? birth)>=1200 &&
            !e.dimension.getPlayers({location:e.location,maxDistance:32}).length) return remove(e);
    }
    return e;
}

function visitAll() {
    for (const name of worlds) {
        for (const e of world.getDimension(name).getEntities({families:["eb_guardian"]})) {
            try { upkeep(e); } catch (err) { console.warn("[EB] Guardião",err); }
        }
    }
}
system.runInterval(visitAll,60);
world.afterEvents.entityLoad.subscribe(({entity})=>{
    if (guardian(entity)) system.run(()=>upkeep(entity));
});
world.afterEvents.entitySpawn.subscribe(({entity})=>{
    if (!guardian(entity)) return;
    stamp(entity);
    entity.setDynamicProperty(created,now());
    if (entity.typeId===STONE) emerge(entity);
});
// Se a engine matar uma Lápide carregada, recuperar somente drops novos
// correspondentes. Nunca gerar cópias da carga nem reiniciar o prazo.
world.afterEvents.entityDie.subscribe(({deadEntity,damageSource})=>{
    if (deadEntity.typeId===STONE && deadEntity.isValid && deadEntity.getDynamicProperty(OWNER)) {
        const e=deadEntity, {dimension,location}=e;
        const owner=e.getDynamicProperty(OWNER), due=e.getDynamicProperty(DUE);
        const arrival=arrivals.get(e.id);
        const inv=bag(e), rows=[];
        for(let i=0;i<(inv?.size ?? 0);i++){
            const item=inv.getItem(i);
            if(item) rows.push({i,item});
        }
        if(!rows.length && arrival) rows.push(...arrival.rows);
        console.warn("[EB] Morte inesperada da Lápide",damageSource?.cause,rows.length);
        const nearby=()=>dimension.getEntities({type:"minecraft:item",location,maxDistance:3});
        const existing=arrival?.existing ?? new Set(nearby().map(d=>d.id));
        const seq=generation(cleanAll), unnamed=generation(cleanUnnamed), name=e.nameTag;
        if(rows.length && !e.getDynamicProperty("eb:rescued")) system.runTimeout(()=>{
            if(seq!==generation(cleanAll) || (!name && unnamed!==generation(cleanUnnamed))) return;
            const drops=nearby().filter(d=>d.isValid && !existing.has(d.id));
            let guard;
            for(const {i,item} of rows){
                const n=drops.findIndex(d=>{
                    const stack=d.getComponent("minecraft:item")?.itemStack;
                    return stack?.typeId===item.typeId && stack.amount===item.amount &&
                        stack.nameTag===item.nameTag && (stack.maxAmount===1 || stack.isStackableWith(item));
                });
                if(n<0) continue;
                if(!guard){
                    guard=dimension.spawnEntity(STONE,location);
                    if(name) guard.nameTag=name;
                    guard.setDynamicProperty("eb:rescued",true);
                    guard.setDynamicProperty(OWNER,owner);
                    guard.setDynamicProperty(DUE,due);
                    guard.setProperty(LOADED,true);
                    record(guard);
                }
                const drop=drops.splice(n,1)[0];
                const target=bag(guard);
                target.setItem(i,drop.getComponent("minecraft:item").itemStack);
                try { drop.remove(); } catch(err){target.setItem(i,undefined);throw err;}
            }
        },1);
    }
    // O inventário não privado do Mausoléu cai pela própria engine.
    if (guardian(deadEntity)) forget(deadEntity);
});
world.afterEvents.entityHurt.subscribe(({hurtEntity:e})=>{
    if (e.isValid && e.typeId===TOMB) e.triggerEvent("enormousbedrock:flee");
});
world.beforeEvents.entityHurt.subscribe(event=>{
    const e=event.hurtEntity;
    if (e.typeId===STONE || (e.typeId===TOMB && event.damageSource.damagingEntity?.typeId!=="minecraft:player"))
        event.cancel=true;
});

function recover(player,e) {
    if (!player.isValid || !e.isValid || player.dimension.id!==e.dimension.id) return;
    const a=e.location,b=player.location;
    if (Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>7) return;
    const live=upkeep(e);
    if (!live || live!==e || !e.getDynamicProperty(OWNER)) return;
    if (e.getDynamicProperty(OWNER)!==player.id) {
        if ((playing.get(e.id) ?? 0)>system.currentTick) return;
        playing.set(e.id,system.currentTick+48);
        animate(e,"proteger");
        const id=e.id;
        system.runTimeout(()=>playing.delete(id),48);
        return;
    }
    const inv=bag(e);
    if (!inv) return;
    arrivals.delete(e.id);
    for (let i=0;i<inv.size;i++) {
        const item=inv.getItem(i);
        if (!item) continue;
        // Não retirar o núcleo enquanto outra pilha ainda não couber.
        if (item.typeId===CORE && e.typeId===STONE) continue;
        inv.setItem(i,receive(player,i,item));
    }
    if (e.typeId===STONE) {
        for (let i=0;i<inv.size;i++) {
            const item=inv.getItem(i);
            if (item && item.typeId!==CORE) {
                player.onScreenDisplay.setActionBar({translate:"eb.graves.full"});
                return;
            }
        }
        for (let i=0;i<inv.size;i++) {
            const item=inv.getItem(i);
            if (item) inv.setItem(i,receive(player,i,item));
        }
    }
    if (inv.emptySlotsCount!==inv.size) {
        player.onScreenDisplay.setActionBar({translate:"eb.graves.full"});
        return;
    }
    empty(e);
    if (e.typeId===STONE) {
        e.setProperty(PHASE,2);
        system.runTimeout(()=>rest(e),RETURN_TICKS);
    } else animate(e,"devolver");
}
world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
    const {player,target,itemStack}=event;
    if (event.cancel || !guardian(target) || !target.getDynamicProperty(OWNER) ||
        itemStack?.typeId==="minecraft:name_tag") return;
    event.cancel=true;
    system.run(()=>recover(player,target));
});

system.beforeEvents.startup.subscribe(({customCommandRegistry})=>{
    const commands={lapides:cleanAll,lapides_sem_nome:cleanUnnamed,mausoleus:cleanLarge,rastrear:null};
    for (const [name,key] of Object.entries(commands)) {
        customCommandRegistry.registerCommand({
            name:"enormousbedrock:"+name,description:"eb.graves."+name,cheatsRequired:false,
            permissionLevel:key ? CommandPermissionLevel.GameDirectors : CommandPermissionLevel.Any
        },origin=>{
            const actor=/** @type {import("@minecraft/server").Player} */ (origin.sourceEntity);
            system.run(()=>{
                if (key) world.setDynamicProperty(key+"_seq",generation(key)+1);
                visitAll();
                if (!actor?.isValid || actor.typeId!=="minecraft:player") return;
                if (key) actor.sendMessage({translate:"eb.graves.done"});
                else {
                    const cards=graveCards(actor);
                    if (!cards.length) actor.sendMessage({translate:"eb.graves.none"});
                    for (const card of cards) actor.sendMessage(card.body);
                }
            });
            return {status:CustomCommandStatus.Success};
        });
    }
});
