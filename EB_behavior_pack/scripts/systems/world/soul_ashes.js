import { defineStatus } from "../../lib/status_effects.js";
import { world, system, GameMode, MolangVariableMap, EntityDamageCause, EquipmentSlot, BlockVolume, BlockPermutation } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { isCreative } from "../../lib/durability.js";
import { equipped, hasRune } from "../../lib/rune_rules.js";
import { CONFIG } from "../../config.js";
import { reserveDefense } from "../mana.js";

const ash = "enormousbedrock:soul_ashes";
const effect = "enormousbedrock:ancient_grudge";
const potion = effect + "_potion";
const splash = effect + "_splash";
const lingering = effect + "_lingering";
const grudge = defineStatus(effect,"eb.ancient_grudge",{actionBar:false});
const active = grudge.states;
const dropped = new Map();

function holds(entity) {
    const gear = entity.getComponent("equippable");
    return gear?.getEquipment(EquipmentSlot.Mainhand)?.typeId === ash;
}
function spectator(entity) {
    return entity.typeId === "minecraft:player" && entity.getGameMode() === GameMode.Spectator;
}

function immune(entity) {
    return entity.typeId === "minecraft:player" && isCreative(entity);
}

// No Criativo a consulta mostra as fontes, mas não há dano nem bloqueio de cura.
export function apply(entity, ticks = 0) {
    const hp = entity.getComponent("health");
    if (!hp || hp.currentValue <= 0 || spectator(entity) || bound(entity)) return;
    if (holds(entity)) grudge.apply(entity,"ash",Infinity);
    if (ticks) {
        const until = grudge.apply(entity,"elixir",ticks);
        entity.setDynamicProperty(effect,world.getAbsoluteTime()+until-system.currentTick);
    }
}
world.afterEvents.entityHealthChanged.subscribe(({entity,oldValue,newValue}) => {
    if (newValue <= oldValue || oldValue <= 0 || !active.has(entity.id) || !entity.isValid || immune(entity)) return;
    const hp = entity.getComponent("health");
    if (hp.currentValue > oldValue) hp.setCurrentValue(oldValue);
});

export function damage(entity) {
    if (immune(entity) || bound(entity) || converting.has(entity.id)) return;
    const hp = entity.getComponent("health");
    if (!hp || hp.currentValue <= 0) return;
    let amount = 1;
    if (entity.typeId === "minecraft:player") {
        const pieces = ["Head","Chest","Legs","Feet"].filter(slot =>
            hasRune(equipped(entity,slot),CONFIG.runes.warrior)).length;
        if (pieces) amount /= 2 ** reserveDefense(entity,pieces);

    }
    const value = Math.max(0,hp.currentValue-amount);
    if (!value && convertible(entity) && transform(entity,nearestWood(entity))) return;
    // O dano nativo produz o lampejo vermelho. Se o alvo estiver nos ticks
    // de invulnerabilidade, complete apenas a diferença que faltou.
    if (entity.typeId !== "minecraft:player") entity.applyDamage?.(amount,{cause:EntityDamageCause.override});
    if (entity.isValid && hp.currentValue > value) hp.setCurrentValue(value);
}

const zombies = new Set(["minecraft:zombie", "minecraft:zombie_villager", "minecraft:zombie_villager_v2"]);
const paleWood = ["minecraft:pale_oak_log","minecraft:pale_oak_wood",
    "minecraft:stripped_pale_oak_log","minecraft:stripped_pale_oak_wood"];
const heart = "minecraft:creaking_heart";
const creaking = "minecraft:creaking";
const heartKey = "enormousbedrock:heart_position";
const dimensionKey = "enormousbedrock:heart_dimension";
const linked = new Map();
const converting = new Set();

const converts = new Set([...zombies, "minecraft:skeleton", "minecraft:villager", "minecraft:villager_v2",
    "minecraft:wandering_trader", "minecraft:pillager", "minecraft:vindicator",
    "minecraft:evocation_illager", "minecraft:witch"]);
const heartRadius = 10;

function convertible(e) {
    return converts.has(e.typeId);
}

function nearestWood(entity) {
    const {x,y,z} = entity.location;
    const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
    const min = {x:cx-heartRadius,y:cy-heartRadius,z:cz-heartRadius};
    const max = {x:cx+heartRadius,y:cy+heartRadius,z:cz+heartRadius};
    const logs = entity.dimension.getBlocks(new BlockVolume(min,max),{includeTypes:paleWood},true);
    let nearest, best = Infinity;
    for (const p of logs.getBlockLocationIterator()) {
        if ((cx-p.x)**2 + (cy-p.y)**2 + (cz-p.z)**2 > heartRadius**2) continue;
        const distance = (x-p.x-.5)**2 + (y-p.y-.5)**2 + (z-p.z-.5)**2;
        if (distance < best) {
            nearest = p;
            best = distance;
        }
    }
    return nearest;
}

// O vínculo é do script. Evite alinhar o coração com duas toras que
// ativariam também a geração noturna de um segundo rangente pelo jogo.
function heartAxis(block) {
    const {x,y,z} = block.location;
    const axes = /** @type {const} */ ([["x",1,0,0],["z",0,0,1],["y",0,1,0]]);
    for (const [axis,dx,dy,dz] of axes) {
        if ([-1,1].some(s => safeGetBlock(block.dimension,x+s*dx,y+s*dy,z+s*dz)?.typeId !== "minecraft:pale_oak_log"))
            return axis;
    }
    return "y";
}

function transform(entity,position) {
    if (!position || !entity.isValid) return false;
    const {dimension,location,id} = entity;
    const log = safeGetBlock(dimension,position.x,position.y,position.z);
    if (!log || !paleWood.includes(log.typeId)) return false;
    const old = log.permutation;
    let guardian;
    try {
        log.setPermutation(BlockPermutation.resolve(heart,{pillar_axis:heartAxis(log),natural:false}));
        guardian = dimension.spawnEntity(creaking,location);
        guardian.setDynamicProperty(heartKey,log.location);
        guardian.setDynamicProperty(dimensionKey,dimension.id);
        if (entity.nameTag) guardian.nameTag = entity.nameTag;
        guardian.setRotation(entity.getRotation());
        entity.remove();
    } catch (error) {
        if (guardian?.isValid) guardian.remove();
        if (log.typeId === heart) log.setPermutation(old);
        console.warn("[EB] creaking",error);
        return false;
    }
    active.delete(id);
    linked.set(guardian.id,guardian);
    souls(dimension,{...location,y:location.y+1});
    return true;
}

function bound(e) {
    return e.typeId === creaking && e.getDynamicProperty(heartKey) !== undefined;
}

// Os golpes revelam o coração ao jogador, mesmo dentro da copa.
function revealHeart(e) {
    if (!e.isValid) return;
    const p = e.getDynamicProperty(heartKey);
    if (!p || typeof p !== "object" || e.dimension.id !== e.getDynamicProperty(dimensionKey)) return;
    const {x,y,z} = e.location;
    const dx=p.x+.5-x, dy=p.y+.5-(y+1.5), dz=p.z+.5-z;
    const steps = Math.min(20,Math.ceil(Math.hypot(dx,dy,dz)*2));
    for (let i=0;i<steps;i++) {
        const t = i/steps;
        souls(e.dimension,{x:x+t*dx,y:y+1.5+t*dy,z:z+t*dz});
    }
}

function checkHeart(e) {
    if (!e.isValid) {
        linked.delete(e.id);
        return;
    }
    const p = e.getDynamicProperty(heartKey);
    if (!p || typeof p !== "object") {
        linked.delete(e.id);
        return;
    }
    const here = e.dimension.id === e.getDynamicProperty(dimensionKey);
    const block = here && safeGetBlock(e.dimension,p.x,p.y,p.z);
    // Um chunk temporariamente descarregado não significa que o coração quebrou.
    if (here && (!block || block.typeId === heart)) return;
    linked.delete(e.id);
    e.triggerEvent("minecraft:crumble");
}

system.runInterval(() => {
    for (const guardian of linked.values()) checkHeart(guardian);
},10);

world.beforeEvents.entityHurt.subscribe(event => {
    const e = event.hurtEntity;
    if (event.cancel || event.damage <= 0 || !e.isValid) return;
    if (bound(e)) {
        event.cancel = true;
        if (event.damageSource.damagingEntity) system.run(() => revealHeart(e));
        return;
    }
    if (!convertible(e) || !holds(e)) return;
    if (converting.has(e.id)) {
        event.cancel = true;
        return;
    }
    const hp = e.getComponent("health");
    if (!hp || hp.currentValue > event.damage) return;
    const position = nearestWood(e);
    if (!position) return;
    // O evento anterior ao dano só permite cancelar. A troca ocorre no
    // primeiro tick gravável, antes que o jogo possa animar uma morte.
    event.cancel = true;
    const id = e.id;
    converting.add(id);
    system.run(() => {
        converting.delete(id);
        if (!e.isValid) return;
        if (transform(e,position)) return;
        const other = nearestWood(e);
        if (!other || (other.x===position.x && other.y===position.y && other.z===position.z) ||
            !transform(e,other)) e.kill();
    });
});

world.afterEvents.entityDie.subscribe(({deadEntity:e}) => {
    linked.delete(e.id);
    grudge.clear(e);
    if (e.typeId === "minecraft:player" && e.isValid) e.setDynamicProperty(effect,undefined);
});

const flowers = new Set(("poppy blue_orchid allium azure_bluet red_tulip orange_tulip white_tulip pink_tulip " +
    "oxeye_daisy cornflower lily_of_the_valley torchflower sunflower lilac rose_bush peony pitcher_plant " +
    "pink_petals wildflowers cactus_flower dandelion wither_rose").split(" "));
export function paleTarget(id, night) {
    if (!id.startsWith("minecraft:")) return;
    const name = id.slice(10);
    if (["short_grass","tall_grass","fern","large_fern"].includes(name)) return "minecraft:pale_moss_carpet";
    if ((name.endsWith("_leaves") && name !== "pale_oak_leaves") || name === "azalea_leaves_flowered")
        return "minecraft:pale_oak_leaves";
    if (name === "moss_block" || name === "grass_block") return "minecraft:pale_moss_block";
    if (name === "golden_dandelion") return "minecraft:wither_rose";
    if (flowers.has(name)) return "minecraft:"+(night?"open":"closed")+"_eyeblossom";
    const wood = name.match(/^(stripped_)?(?:oak|dark_oak|spruce|birch|acacia|jungle|mangrove|cherry|crimson|warped|bamboo)_(log|wood|planks|stairs|slab|double_slab|fence|fence_gate|door|trapdoor|button|pressure_plate|stem|hyphae|block)$/);
    if (wood) return "minecraft:"+(wood[1]??"")+"pale_oak_"+({stem:"log",hyphae:"wood",block:"log"}[wood[2]]??wood[2]);
    const legacy = {wooden_slab:"slab",double_wooden_slab:"double_slab",fence_gate:"fence_gate",
        wooden_door:"door",trapdoor:"trapdoor",wooden_button:"button",wooden_pressure_plate:"pressure_plate"};
    if (legacy[name]) return "minecraft:pale_oak_"+legacy[name];
}
function grow(block) {
    const pos = block.center();
    pos.y += 0.58;
    block.dimension.spawnParticle("minecraft:crop_growth_emitter",pos);
    return true;
}
function convert(block) {
    const time = world.getTimeOfDay();
    const target = paleTarget(block.typeId,time>=13000 && time<23000);
    if (!target) return false;
    const sourceStates = block.permutation.getAllStates();
    if (target.endsWith("_door")) {
        const upper = sourceStates.upper_block_bit;
        const other = upper ? block.below() : block.above();
        if (!other || other.typeId !== block.typeId) return false;
        const neighbor = BlockPermutation.resolve(target,other.permutation.getAllStates());
        const here = BlockPermutation.resolve(target,sourceStates);
        block.setPermutation(here);
        other.setPermutation(neighbor);
        return grow(block);
    }
    if (sourceStates.upper_block_bit !== undefined) {
        const lower = sourceStates.upper_block_bit ? block.below() : block;
        if (!lower) return false;
        const upper = lower.above();
        if (upper?.typeId === lower.typeId) upper.setType("minecraft:air");
        block = lower;
    }
    let perm = BlockPermutation.resolve(target);
    for (const [k,v] of Object.entries(block.permutation.getAllStates())) {
        if (k in perm.getAllStates()) perm = perm.withState(/** @type {any} */ (k),v);
    }
    if (target === "minecraft:pale_oak_leaves") perm = perm.withState("persistent_bit",true);
    block.setPermutation(perm);
    return grow(block);
}

export function destroyCactus(entity) {
    const {x,y,z} = entity.location;
    for (let dx = Math.floor(x-.55); dx <= x+.55; dx++)
    for (let dy = Math.floor(y-.45); dy <= y+.55; dy++)
    for (let dz = Math.floor(z-.55); dz <= z+.55; dz++) {
        const block = safeGetBlock(entity.dimension,dx,dy,dz);
        if (block?.typeId === "minecraft:cactus") block.setType("minecraft:air");
    }
}
function track(entity) {
    if (!entity.isValid) return;
    if (entity.typeId === "minecraft:item") {
        if (entity.getComponent("item")?.itemStack.typeId === ash) {
            dropped.set(entity.id,entity);
            destroyCactus(entity);
        }
        return;
    }
    if (bound(entity)) {
        linked.set(entity.id,entity);
        return;
    }
    const until = entity.getDynamicProperty(effect);
    if (typeof until === "number" && until > world.getAbsoluteTime()) apply(entity,until-world.getAbsoluteTime());
    else if (entity.hasTag?.(effect) && !holds(entity)) {
        entity.removeTag(effect);
        entity.setDynamicProperty(effect,undefined);
    }
}
for (const signal of [world.afterEvents.entityLoad,world.afterEvents.entitySpawn]) signal.subscribe(({entity}) => track(entity));
world.afterEvents.playerSpawn.subscribe(({player}) => track(player));
world.beforeEvents.entityHurt.subscribe(event => {
    if (event.hurtEntity.typeId === "minecraft:item" &&
        event.hurtEntity.getComponent("item")?.itemStack.typeId === ash &&
        ["contact","fire","fireTick","lava"].includes(event.damageSource.cause)) event.cancel = true;
});

// Uma unidade por vez. Não substitua a arma que um mob já carrega.
export function pickup(item) {
    const stack = item.getComponent("item")?.itemStack;
    if (stack?.typeId !== ash) return;
    const nearby = item.dimension.getEntities({location:item.location,maxDistance:1.4,families:["zombie"]});
    for (const mob of nearby) {
        if (!mob.isValid || !zombies.has(mob.typeId) || holds(mob)) continue;
        const gear = mob.getComponent("equippable");
        if (!gear) continue;
        const slot = EquipmentSlot.Mainhand;
        if (gear.getEquipment(slot)) continue;
        const unit = stack.clone();
        unit.amount = 1;
        if (!gear.setEquipment(slot,unit)) continue;
        let rest;
        try {
            if (stack.amount > 1) {
                stack.amount--;
                rest = item.dimension.spawnItem(stack,item.location);
            }
            item.remove();
        } catch (error) {
            rest?.remove();
            gear.setEquipment(slot);
            throw error;
        }
        apply(mob);
        return;
    }
}

function souls(dimension, pos) {
    const variables = new MolangVariableMap();
    variables.setVector3("variable.direction",{x:0,y:1,z:0});
    variables.setFloat("variable.particle_initial_speed",0.35);
    dimension.spawnParticle("minecraft:soul_particle",pos,variables);
}

system.runInterval(() => {
    for (const [id,item] of dropped) {
        if (!item.isValid) dropped.delete(id);
        else {
            destroyCactus(item);
            if (system.currentTick%10 === 0) pickup(item);
        }
    }
    for (const player of world.getPlayers()) {
        if (!active.has(player.id) && holds(player)) apply(player);
    }
    if (system.currentTick%10 === 0) {
        for (const dim of ["overworld","nether","the_end"]) {
            for (const e of world.getDimension(dim).getEntities({families:["mob"]})) {
                if (!active.has(e.id) && holds(e)) apply(e);
            }
        }
    }
    for (const [id,state] of active) {
        const e = state.entity;
        if (!e.isValid || spectator(e)) {
            grudge.clear(e);
            continue;
        }
        if (holds(e)) state.sources.set("ash",Infinity);
        else state.sources.delete("ash");
        const until = state.sources.get("elixir");
        if (until && system.currentTick >= until) e.setDynamicProperty(effect,undefined);
        if (!state.sources.size) {
            grudge.clear(e);
            continue;
        }
        if (system.currentTick%10 === 0) {
            const p = e.getHeadLocation?.() ?? e.location;
            const a = system.currentTick * 0.12;
            for (const sign of [-1,1]) souls(e.dimension,{
                x:p.x+sign*0.46*Math.cos(a),y:p.y-0.45,z:p.z+sign*0.46*Math.sin(a)
            });
        }
        if (system.currentTick >= state.next) {
            state.next += 20;
            damage(e);
            if (!e.isValid) continue;
        }
        grudge.expire(state);
    }
},1);

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {player,block,itemStack} = event;
    if (itemStack?.typeId !== ash || player.isSneaking || !paleTarget(block.typeId,false)) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    const slot = player.selectedSlotIndex;
    system.run(() => {
        if (!player.isValid || !block.isValid || player.selectedSlotIndex !== slot) return;
        const bag = player.getComponent("inventory").container;
        const current = bag.getItem(slot);
        if (current?.typeId !== ash || !convert(block) || isCreative(player)) return;
        if (current.amount === 1) bag.setItem(slot);
        else { current.amount--; bag.setItem(slot,current); }
    });
});
world.afterEvents.itemCompleteUse.subscribe(({source,itemStack}) => {
    if (itemStack.typeId === potion) apply(source,600);
});

function impact(event) {
    const {projectile,location,dimension} = event;
    const id = projectile.typeId;
    const cloud = id === lingering+"_shot";
    if (!cloud && id !== splash+"_shot") return;
    const direct = event.getEntityHit?.()?.entity;
    if (!cloud && direct) apply(direct,600);
    let remaining = 30;
    function pulse() {
        const radius = cloud ? 3*remaining/30 : 4;
        const points = Math.max(6,Math.ceil(radius*6));
        for (let i=0;i<points;i++) {
            const angle = 2*Math.PI*i/points + remaining*0.31;
            const x = location.x + Math.cos(angle)*radius;
            const z = location.z + Math.sin(angle)*radius;
            souls(dimension,{x,y:location.y+0.12,z});
        }
        for (const e of dimension.getEntities({location,maxDistance:radius})) {
            if (e.id === direct?.id && !cloud) continue;
            const p = e.location;
            const distance = Math.hypot(p.x-location.x,p.y-location.y,p.z-location.z);
            const duration = cloud ? 150 : Math.round(600*(1-distance/4));
            if (duration>20) apply(e,duration);
        }
        if (cloud && --remaining) system.runTimeout(pulse,10);
    }
    pulse();
}
world.afterEvents.projectileHitEntity.subscribe(impact);
world.afterEvents.projectileHitBlock.subscribe(impact);
