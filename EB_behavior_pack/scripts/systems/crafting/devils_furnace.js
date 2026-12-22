import { world, system, ItemStack, ItemLockMode, MolangVariableMap } from "@minecraft/server";
import { variants, buffer, locked, FURNACE } from "../../lib/copper_storage.js";
import { safeGetBlock } from "../../lib/blocks.js";

const ashes = "enormousbedrock:soul_ashes";
const recipes = new Map();
function recipe(input, output) {
    recipes.set("minecraft:" + input, "minecraft:" + output);
}
for (const metal of ["iron", "gold", "copper"]) {
    for (const raw of ["raw_" + metal, metal + "_ore", "deepslate_" + metal + "_ore"]) {
        recipe(raw, metal + "_ingot");
    }
    recipe("raw_" + metal + "_block", metal + "_block");
}
recipe("nether_gold_ore", "gold_ingot");
recipe("netherrack", "blackstone");
recipe("soul_soil", "basalt");
recipe("sand", "tinted_glass");
recipe("obsidian", "crying_obsidian");
recipe("bone_block", "calcite");

function canSmelt(state) {
    const result = recipes.get(state.input);
    if (!result || !state.count || state.ash >= 64 || state.done >= 64 ||
        (state.done && result !== state.output)) return false;
    return true;
}

export function smelt(state) {
    if (!canSmelt(state)) return false;
    state.output = recipes.get(state.input);
    state.done++;
    state.ash++;
    if (!--state.count) delete state.input;
    return true;
}

// Só o produto é exposto à automação. O contêiner bloqueia a sucção direta.
export function extract(state, target) {
    if (state.done && target && !target.addItem(new ItemStack(state.output))) {
        if (!--state.done) delete state.output;
        return true;
    }
    return false;
}

function key(block) {
    const {x,y,z} = block.location;
    return "eb_furnace:" + block.dimension.id + ":" + [x,y,z].join(",");
}
// Migração única da 4.8.0. Depois dela só os slots nativos possuem itens.
function holder(block) {
    const bag = buffer(block);
    if (!bag) return;
    const legacy = world.getDynamicProperty(key(block));
    if (typeof legacy === "string") {
        const state = JSON.parse(legacy);
        for (const [slot,id,n] of [[0,state.input,state.count],[1,state.output,state.done],[2,ashes,state.ash]]) {
            if (!n) continue;
            const item = new ItemStack(id,n);
            if (bag.getItem(slot)) block.dimension.spawnItem(item,block.center());
            else bag.setItem(slot,item);
        }
        world.setDynamicProperty(key(block), undefined);
    }
    return bag;
}

const products = new Set(recipes.values());
const cycles = new Map();
const cookTicks = 100;
const sampleTicks = 5;

// Mantém o ID antigo na posição bloqueada para migrar fornalhas já instaladas.
const unlit = "enormousbedrock:kiln_timer";
const lit = "enormousbedrock:kiln_flame";
const indicators = [unlit,lit];
const timerSlot = 3;
function paintFlame(block,bag,active = false) {
    if (bag.size <= timerSlot) return;
    const current = bag.getItem(timerSlot);
    const icon = active ? lit : unlit;
    if (current?.typeId === icon && current.lockMode === ItemLockMode.slot && current.amount === 1) return;
    const marker = new ItemStack(icon);
    marker.lockMode = ItemLockMode.slot;
    // Em caso de inserção externa, devolva a pilha intacta.
    if (current && !indicators.includes(current.typeId)) {
        const drop = block.dimension.spawnItem(current,block.center());
        try { bag.setItem(timerSlot,marker); }
        catch (error) { drop.remove(); throw error; }
    } else bag.setItem(timerSlot,marker);
}

function removeIndicatorDrop({entity}) {
    if (entity.isValid && entity.typeId === "minecraft:item" &&
        indicators.includes(entity.getComponent("minecraft:item")?.itemStack.typeId)) entity.remove();
}
world.afterEvents.entitySpawn.subscribe(removeIndicatorDrop);
world.afterEvents.entityLoad.subscribe(removeIndicatorDrop);
world.afterEvents.playerInventoryItemChange.subscribe(({player,itemStack,slot}) => {
    if (!indicators.includes(itemStack?.typeId)) return;
    const bag = player.getComponent("minecraft:inventory")?.container;
    if (bag && indicators.includes(bag.getItem(slot)?.typeId)) bag.setItem(slot);
}, {includeItems:indicators});

// O bloco agenda leituras a cada cinco ticks. Tempo sem área carregada não
// conta para a receita. O transporte continua no ritmo anterior de 40 ticks.
system.runInterval(() => {
    for (const [id,cycle] of cycles) {
        if (system.currentTick-cycle.last > 200) cycles.delete(id);
    }
},200);

// Duas brasas por amostra, em lados opostos da abertura.
function emitEmbers(block) {
    const {x,y,z} = block.center();
    const vars = new MolangVariableMap();
    vars.setVector3("variable.direction",{x:0,y:1,z:0});
    vars.setFloat("variable.particle_initial_speed",0.45);
    const angle = Math.random()*Math.PI;
    for (const radius of [-0.23,0.23]) {
        const pos = {x:x+radius*Math.cos(angle),y:y+0.55,z:z+radius*Math.sin(angle)};
        block.dimension.spawnParticle("minecraft:small_soul_fire_flame",pos,vars);
    }
}

function tick({block}) {
    const bag = holder(block);
    if (!bag) return;
    const id = key(block);
    const input = bag.getItem(0), output = bag.getItem(1), ash = bag.getItem(2);
    if (!input && !output) {
        cycles.delete(id);
        paintFlame(block,bag);
        return;
    }
    const now = system.currentTick;
    const cycle = cycles.get(id) ?? {last:now, elapsed:0, exportAt:now};
    cycles.set(id,cycle);
    const delta = Math.min(sampleTicks,now-cycle.last);
    cycle.last = now;
    if (cycle.input !== input?.typeId) {
        cycle.input = input?.typeId;
        cycle.elapsed = 0;
        cycle.ready = false;
    }
    const state = {input:input?.typeId,count:input?.amount ?? 0,output:output?.typeId,
        done:output?.amount ?? 0,ash:ash?.amount ?? 0};
    // Itens incompatíveis permanecem intactos. Retomar uma saída bloqueada
    // não soma ao cozimento o intervalo em que ela esteve cheia.
    const validProduct = !output || (products.has(output.typeId) &&
        output.isStackableWith(new ItemStack(output.typeId)));
    const ready = validProduct && canSmelt(state) &&
        (!ash || (ash.typeId === ashes && ash.isStackableWith(new ItemStack(ashes))));
    if (ready && cycle.ready) cycle.elapsed += delta;
    if (ready && cycle.elapsed >= cookTicks && smelt(state)) {
        cycle.elapsed = 0;
        if (state.count) input.amount = state.count;
        bag.setItem(0,state.count ? input : undefined);
        bag.setItem(1,new ItemStack(state.output,state.done));
        bag.setItem(2,new ItemStack(ashes,state.ash));
    }
    cycle.ready = ready && canSmelt(state);
    paintFlame(block,bag,cycle.ready);
    if (cycle.ready) emitEmbers(block);
    if (!validProduct || !state.done || now < cycle.exportAt) return;
    cycle.exportAt = now + 40;
    const {x,y,z} = block.location;
    const below = safeGetBlock(block.dimension, x,y-1,z);
    let target;
    if (below?.typeId === "minecraft:hopper" && !below.permutation.getState("toggle_bit") && !below.getRedstonePower())
        target = below.getComponent("minecraft:inventory")?.container;
    else if (below && variants.has(below.typeId) && !locked(below)) target = buffer(below);
    if (extract(state,target)) bag.setItem(1,state.done ? new ItemStack(state.output,state.done) : undefined);
}

system.beforeEvents.startup.subscribe(({blockComponentRegistry}) => {
    blockComponentRegistry.registerCustomComponent(FURNACE, {
        onTick:tick,
        onPlace({block}) {
            const bag = holder(block);
            if (bag) paintFlame(block,bag);
        },
        onPlayerInteract({block}) { holder(block); },
        onBreak({block}) {
            cycles.delete(key(block));
            const legacy = world.getDynamicProperty(key(block));
            if (typeof legacy !== "string") return;
            const state = JSON.parse(legacy);
            world.setDynamicProperty(key(block),undefined);
            for (const [id,n] of [[state.input,state.count],[state.output,state.done],[ashes,state.ash]]) {
                if (n) block.dimension.spawnItem(new ItemStack(id,n),block.center());
            }
        }
    });
});
