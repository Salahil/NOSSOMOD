import { world, system, ItemStack } from "@minecraft/server";
import { liquidAt, graveSite } from "../../lib/grave_site.js";
import { CONFIG } from "../../config.js";
import { STONE, CORE, OWNER, LOADED, DUE, watchArrival, bag, now, record, slots, receive } from "../../lib/graves.js";

const totem=CONFIG.totem.full;
const pending="eb_totem_pending", stash="eb_totem_stash";
const snapshots=new Map(), waiting=new Map();
const itemsAround=(dimension,location)=>dimension.getEntities({type:"minecraft:item",location,maxDistance:3});

function snapshot(player) {
    if (world.gameRules.keepInventory) return;
    const inv=bag(player);
    if (!inv) return;
    const entries=[];
    for (let i=0;i<inv.size;i++) {
        const item=inv.getItem(i);
        if (item) entries.push({index:i,item});
    }
    const eq=player.getComponent("minecraft:equippable");
    slots.forEach((slot,i)=>{
        const item=eq?.getEquipment(slot);
        if (item) entries.push({index:i+36,item});
    });
    if (!entries.some(({item})=>item.typeId===totem || item.typeId===CORE)) return;
    const {dimension,location}=player;
    const liquid=liquidAt(dimension,location) ?? (player.isInWater ? "water" : undefined);
    return {tick:system.currentTick,entries,liquid,existing:new Set(itemsAround(dimension,location).map(e=>e.id))};
}

// Fotografar antes de o jogo esvaziar o inventário, mesmo no primeiro
// golpe após receber o núcleo. Nunca serializar a mão principal duas vezes.
world.beforeEvents.entityHurt.subscribe(({hurtEntity:player})=>{
    if (player.typeId!=="minecraft:player") return;
    const state=snapshot(player);
    if (state) {
        const id=player.id;
        snapshots.set(id,state);
        system.runTimeout(()=>{ if (snapshots.get(id)===state) snapshots.delete(id); },4);
    } else snapshots.delete(player.id);
});
world.afterEvents.playerLeave.subscribe(({playerId})=>snapshots.delete(playerId));

function encode(index,item) {
    return {index,typeId:item.typeId,amount:item.amount,name:item.nameTag,lore:item.getRawLore(),
        damage:item.getComponent("minecraft:durability")?.damage,
        properties:item.getDynamicPropertyIds().map(k=>[k,item.getDynamicProperty(k)]),
        enchants:item.getComponent("minecraft:enchantable")?.getEnchantments().map(e=>[e.type.id,e.level])};
}
function decode(data) {
    const item=new ItemStack(data.typeId,data.amount);
    if (data.name) item.nameTag=data.name;
    if (data.lore?.length) item.setLore(data.lore);
    if (data.damage) item.getComponent("minecraft:durability").damage=data.damage;
    for (const [k,v] of data.properties ?? []) item.setDynamicProperty(k,v);
    for (const [type,level] of data.enchants ?? []) item.getComponent("minecraft:enchantable").addEnchantment({type,level});
    return item;
}
function save(player,index,item) {
    const key=stash+"_"+index;
    player.setDynamicProperty(key,item ? JSON.stringify(encode(index,item)) : undefined);
}
function restore(player) {
    if (!player.isValid || !player.getDynamicProperty(pending)) return;
    const legacy=player.getDynamicProperty(stash);
    if (typeof legacy==="string") {
        const old=JSON.parse(legacy);
        for (const entry of old.inventory) save(player,entry.slot,decode(entry));
        slots.forEach((slot,i)=>{
            if (old.equipment[slot]) save(player,36+i,decode(old.equipment[slot]));
        });
        player.setDynamicProperty(stash,undefined);
    }
    for (let i=0;i<41;i++) {
        const raw=player.getDynamicProperty(stash+"_"+i);
        if (typeof raw!=="string") continue;
        const item=waiting.get(player.id)?.get(i) ?? decode(JSON.parse(raw));
        const left=receive(player,i,item);
        if (left) player.dimension.spawnItem(left,player.location);
        save(player,i,undefined);
    }
    waiting.delete(player.id);
    player.setDynamicProperty(pending,undefined);
    player.onScreenDisplay.setActionBar({translate:"eb.returned"});
}

// Nunca reconstruir itens mantidos pelo jogo, nem os que ainda aparecem
// no inventário ou caíram em pilhas que se juntaram.
function burned(player,entry,fresh) {
    const {index,item}=entry;
    if (item.keepOnDeath || item.getComponent("minecraft:enchantable")?.hasEnchantment("vanishing")) return false;
    if (fresh.some(d=>d.item.typeId===item.typeId)) return false;
    if (!player.isValid) return true;
    const current=index<36 ? bag(player)?.getItem(index) :
        player.getComponent("minecraft:equippable")?.getEquipment(slots[index-36]);
    return !current;
}

// Só recolher entidades novas que correspondam ao conteúdo da vítima.
function collect(player,dimension,location,state,attempt=0) {
    const drops=itemsAround(dimension,location);
    const fresh=[];
    for (const drop of drops) {
        if (!drop.isValid || state.existing.has(drop.id)) continue;
        const item=drop.getComponent("minecraft:item")?.itemStack;
        if (item) fresh.push({item,drop});
    }
    const matched=[],missing=[];
    for (const entry of state.entries) {
        const {item}=entry;
        if (item.keepOnDeath) continue;
        const n=fresh.findIndex(d=>d.item.typeId===item.typeId && d.item.amount===item.amount &&
            d.item.nameTag===item.nameTag);
        if (n!==-1) matched.push({index:entry.index,...fresh.splice(n,1)[0]});
        else missing.push(entry);
    }
    if (attempt<2 && missing.length) {
        system.runTimeout(()=>collect(player,dimension,location,state,attempt+1),1);
        return;
    }
    // A lava pode incinerar até o núcleo antes do primeiro tick de coleta.
    // Usar a cópia nativa anterior ao golpe apenas para as lacunas.
    if (state.liquid==="lava" && !world.gameRules.keepInventory) {
        for (const entry of missing) if (burned(player,entry,fresh))
            matched.push({...entry,drop:undefined});
    }
    const paid=matched.find(row=>row.item.typeId===totem);
    if (paid) {
        const live=new Map();
        waiting.set(player.id,live);
        player.setDynamicProperty(pending,true);
        for (const row of matched) {
            const {drop,index,item}=row;
            if (row===paid && item.amount===1) { drop?.remove(); continue; }
            if (row===paid) item.amount--;
            save(player,index,item);
            try { drop?.remove(); }
            catch (err) { save(player,index,undefined); throw err; }
            live.set(index,item);
        }
        return;
    }
    if (state.entries.some(row=>row.item.typeId===totem) || !matched.some(row=>row.item.typeId===CORE)) return;
    const site=state.liquid ? graveSite(dimension,location) : location;
    let e;
    try { e=dimension.spawnEntity(STONE,site); }
    catch (error) {
        if (site===location) throw error;
        e=dimension.spawnEntity(STONE,location);
    }
    const inv=bag(e);
    if (!inv || inv.size<41) { console.warn("[EB] Inventário da Lápide indisponível",inv?.size); e.remove(); return; }
    e.setDynamicProperty(OWNER,player.id);
    e.setDynamicProperty(DUE,now()+24000);
    e.setProperty(LOADED,true);
    record(e);
    for (const {drop,index,item} of matched) {
        inv.setItem(index,item);
        try { drop?.remove(); }
        catch (err) { inv.setItem(index,undefined); throw err; }
    }
    watchArrival(e);
}
world.afterEvents.entityDie.subscribe(({deadEntity})=>{
    if (deadEntity.typeId!=="minecraft:player" || deadEntity.dimension?.id==="enormousbedrock:blood_moon") return;
    const state=snapshots.get(deadEntity.id);
    snapshots.delete(deadEntity.id);
    if (!state || state.tick+2<system.currentTick || world.gameRules.keepInventory) return;
    const {dimension,location}=deadEntity;
    state.liquid ??= liquidAt(dimension,location);
    collect(deadEntity,dimension,location,state);
});
world.afterEvents.playerSpawn.subscribe(({player})=>system.runTimeout(()=>restore(player),5));
