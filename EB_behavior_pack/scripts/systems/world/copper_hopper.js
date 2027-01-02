import { salt, verdigris } from "../../lib/copper.js";
import { system, world, GameMode, EquipmentSlot, MolangVariableMap } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { safeGetBlock } from "../../lib/blocks.js";

import { STORAGE, FIREBOX, variants, hopperId, locked, buffer, migrateStorage, pull, pushUp } from "../../lib/copper_storage.js";

export function tickCopper({ block }) {
    const state = variants.get(block.typeId);
    if (!state || state.stage === 4) return;
    const bag = buffer(block);
    if (!bag) return;
    if (!state.waxed && Math.random() < CONFIG.copperHopper.oxidationChance) {
        changeVariant(block, hopperId(state.stage + 1, false));
        return;
    }
    const { x, y, z } = block.location;
    const dim = block.dimension;
    try {
        if (locked(block)) return;
        pull(dim, x, y, z, bag);
        if (bag.emptySlotsCount === bag.size) return;
        pushUp(dim, x, y, z, bag);
    } catch (err) {
        if (["InvalidEntityError", "InvalidContainerError", "LocationInUnloadedChunkError",
            "ContainerRulesError"].includes(err.name)) return;
        throw err;
    }
}

// setType derruba o conteúdo nativo. Esvazie antes da troca e devolva cada
// ItemStack ao mesmo índice, inclusive se o motor recusar a nova definição.
export function changeVariant(block, id) {
    const old = buffer(block);
    if (!old) throw new Error("Copper hopper requires Upcoming Creator Features");
    const saved = [];
    try {
        for (let i=0;i<old.size;i++) {
            const stack = old.getItem(i);
            if (!stack) continue;
            old.setItem(i);
            saved.push({i,stack});
        }
        block.setType(id);
    } finally {
        const next = buffer(block);
        for (const {i,stack} of saved) {
            if (next && !next.getItem(i)) next.setItem(i,stack);
            else block.dimension.spawnItem(stack,block.center());
        }
    }
}

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:copper_idle", {onPlace() {}});
    blockComponentRegistry.registerCustomComponent("enormousbedrock:copper_flow", {
        onTick: tickCopper,
        onRedstoneUpdate({block, powerLevel}) {
            const level = Math.min(2, powerLevel);
            // A tipagem de BlockStateSuperset lista somente os estados vanilla.
            const key = /** @type {any} */ ("enormousbedrock:power");
            if (block.permutation.getState(key) !== level)
                block.setPermutation(block.permutation.withState(key, level));
        }
    });
});

world.afterEvents.entityLoad.subscribe(({entity}) => {
    if (entity.typeId === STORAGE || entity.typeId === FIREBOX) system.run(() => migrateStorage(entity));
});

function feedback(block, wax, waxed) {
    const center = block.center();
    block.dimension.playSound(wax ? "copper.wax.on" : waxed ? "copper.wax.off" : "scrape", center);
    const variables = new MolangVariableMap();
    variables.setColorRGB("variable.color", wax ? {red:1, green:0.65, blue:0.12} :
        waxed ? {red:1, green:1, blue:1} : {red:0.24, green:1, blue:0.55});
    for (let i=0; i<18; i++) {
        const angle = i * Math.PI / 9;
        const dx = Math.cos(angle), dz = Math.sin(angle);
        variables.setVector3("variable.direction", {x:dx, y:0.3, z:dz});
        const scale = 0.55 / Math.max(Math.abs(dx), Math.abs(dz));
        block.dimension.spawnParticle("minecraft:wax_particle",
            {x:center.x+dx*scale, y:center.y+Math.random()-0.5, z:center.z+dz*scale}, variables);
    }
}

function treatment(state, itemId) {
    if(itemId===salt && !state.waxed && state.stage<4) return hopperId(state.stage+1,false);
    if ((itemId === "minecraft:honeycomb" || itemId === "enormousbedrock:oil") && !state.waxed) return hopperId(state.stage, true);
    if (itemId?.endsWith("_axe")) {
        if (state.waxed) return hopperId(state.stage, false);
        if (state.stage > 0) return hopperId(state.stage - 1, false);
    }
}

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    if (!event.cancel && event.isFirstEvent) handleUse(event, event.block);
});

function handleUse(event, block) {
    const {player} = event;
    const itemStack = event.itemStack ?? player.getComponent("equippable")?.getEquipment(EquipmentSlot.Mainhand);
    const state = variants.get(block.typeId);
    if (!state) return;
    const itemId = itemStack?.typeId;
    const next = (player.isSneaking || itemId===salt || itemId==="enormousbedrock:oil") && treatment(state, itemId);
    if (!next || !buffer(block)) return;
    event.cancel = true;
    const { location, dimension, typeId } = block;
    const slot = player.selectedSlotIndex;
    system.run(() => {
        if (!player.isValid || player.dimension.id !== dimension.id || player.selectedSlotIndex !== slot) return;
        const live = safeGetBlock(dimension, location.x, location.y, location.z);
        if (live?.typeId !== typeId) return;
        const bag = player.getComponent("minecraft:inventory")?.container;
        const held = bag?.getItem(slot);
        if (!held || held.typeId !== itemId) return;
        const wax = held.typeId === "minecraft:honeycomb" || held.typeId === "enormousbedrock:oil";
        const mode = player.getGameMode();
        if (mode === GameMode.Spectator) return;
        const changed = held.clone();
        let remove = false;
        if (wax || itemId===salt) {
            if (changed.amount > 1) changed.amount--;
            else remove = true;
        } else {
            const durability = changed.getComponent("minecraft:durability");
            if (!durability) return;
            if (durability.damage + 1 >= durability.maxDurability) remove = true;
            else durability.damage++;
        }
        changeVariant(live, next);
        try {
            if (mode !== GameMode.Creative) bag.setItem(slot, remove ? undefined : changed);
        } catch (err) {
            changeVariant(live, typeId);
            throw err;
        }
        if(itemId===salt) verdigris(dimension,{x:location.x+.5,y:location.y,z:location.z+.5});
        else feedback(live, wax, state.waxed);
    });
}
