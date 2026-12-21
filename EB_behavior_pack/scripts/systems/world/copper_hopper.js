import { system, world, GameMode, EquipmentSlot, MolangVariableMap } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { safeGetBlock } from "../../lib/blocks.js";

import { STORAGE, variants, hopperId, locked, storage, buffer, anchor, spill, pull, pushUp } from "../../lib/copper_storage.js";

export function tickCopper({ block }) {
    const state = variants.get(block.typeId);
    if (!state || state.stage === 4) return;
    if (!state.waxed && Math.random() < CONFIG.copperHopper.oxidationChance) {
        changeVariant(block, hopperId(state.stage + 1, false));
        return;
    }
    const { x, y, z } = block.location;
    const dim = block.dimension;
    try {
        if (locked(block)) return;
        const bag = buffer(block, true);
        if (!bag) return;
        pull(dim, x, y, z, bag);
        if (bag.emptySlotsCount === bag.size) return;
        pushUp(dim, x, y, z, bag);
    } catch (err) {
        if (["InvalidEntityError", "InvalidContainerError", "LocationInUnloadedChunkError",
            "ContainerRulesError"].includes(err.name)) return;
        throw err;
    }
}

// setType também pode disparar onBreak. Nunca descarte o inventário
// durante uma mudança de fase, inclusive quando o consumo do item falhar.
const changing = new Set();
function key(block) {
    const {x,y,z} = block.location;
    return [block.dimension.id,x,y,z].join("/");
}
function changeVariant(block, id) {
    const address = key(block);
    changing.add(address);
    try { block.setType(id); }
    finally { changing.delete(address); }
}

function checkOwner(entity) {
    if (!entity?.isValid) return;
    const {x,y,z} = entity.location;
    const owner = safeGetBlock(entity.dimension, x,y,z);
    if (!owner) return;
    if (!variants.has(owner.typeId)) spill(entity);
    else anchor(entity, owner);
}

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    const onBreak = ({block}) => {
        if (changing.has(key(block))) return;
        const entity = storage(block);
        if (entity) system.run(() => checkOwner(entity));
    };
    const onPlace = ({block}) => {
        if (!changing.has(key(block))) storage(block, true);
    };
    blockComponentRegistry.registerCustomComponent("enormousbedrock:copper_idle", { onPlace, onBreak });
    blockComponentRegistry.registerCustomComponent("enormousbedrock:copper_flow", {
        onTick: tickCopper,
        onPlace, onBreak,
        onRedstoneUpdate({block, powerLevel}) {
            const level = Math.min(2, powerLevel);
            // A tipagem de BlockStateSuperset lista somente os estados vanilla.
            const key = /** @type {any} */ ("enormousbedrock:power");
            if (block.permutation.getState(key) !== level)
                block.setPermutation(block.permutation.withState(key, level));
        }
    });
});

// Libere o conteúdo se um comando tiver removido o bloco sem disparar onBreak.
world.afterEvents.entityLoad.subscribe(({entity}) => {
    if (entity.typeId !== STORAGE) return;
    system.run(() => {
        if (!entity.isValid) return;
        entity.triggerEvent("enormousbedrock:restore_inventory");
        exposed.delete(entity.id);
        checkOwner(entity);
    });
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
    if (itemId === "minecraft:honeycomb" && !state.waxed) return hopperId(state.stage, true);
    if (itemId?.endsWith("_axe")) {
        if (state.waxed) return hopperId(state.stage, false);
        if (state.stage > 0) return hopperId(state.stage - 1, false);
    }
}

// Agachar com um item prioriza o bloco, inclusive para apoiar outros blocos.
// Reduza apenas a caixa de interação do alvo, sem trocar a entidade.
const exposed = new Map();
system.runInterval(() => {
    const targets = new Map();
    for (const player of world.getPlayers()) {
        if (!player.isSneaking) continue;
        if (!player.getComponent("equippable")?.getEquipment(EquipmentSlot.Mainhand)) continue;
        const block = player.getBlockFromViewDirection({maxDistance:6})?.block;
        if (!block || !variants.has(block.typeId)) continue;
        const entity = storage(block);
        if (!entity || targets.has(entity.id)) continue;
        targets.set(entity.id, entity);
        if (!exposed.has(entity.id)) {
            entity.triggerEvent("enormousbedrock:expose_block");
            exposed.set(entity.id, entity);
        }
    }
    for (const [id, entity] of exposed) {
        if (targets.has(id)) continue;
        if (entity.isValid) entity.triggerEvent("enormousbedrock:restore_inventory");
        exposed.delete(id);
    }
}, 1);

// A entidade abre o contêiner nativo. Só as ferramentas de tratamento
// interceptam a interação, tanto na entidade quanto na borda do bloco.
world.beforeEvents.playerInteractWithEntity.subscribe(event => {
    if (event.cancel || event.target.typeId !== STORAGE) return;
    const {x,y,z} = event.target.location;
    const block = safeGetBlock(event.target.dimension, x,y,z);
    if (block) handleUse(event, block);
});
world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    if (!event.cancel && event.isFirstEvent) handleUse(event, event.block);
});

function handleUse(event, block) {
    const {player} = event;
    const itemStack = event.itemStack ?? player.getComponent("equippable")?.getEquipment(EquipmentSlot.Mainhand);
    const state = variants.get(block.typeId);
    if (!state) return;
    const itemId = itemStack?.typeId;
    const next = player.isSneaking && treatment(state, itemId);
    if (!next) {
        if (event.target && player.isSneaking && itemId) event.cancel = true;
        if (event.block && !player.isSneaking && !storage(block)) {
            event.cancel = true;
            system.run(() => {
                if (block.isValid && variants.has(block.typeId)) storage(block, true);
            });
        }
        return;
    }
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
        const wax = held.typeId === "minecraft:honeycomb";
        const mode = player.getGameMode();
        if (mode === GameMode.Spectator) return;
        const changed = held.clone();
        let remove = false;
        if (wax) {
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
        feedback(live, wax, state.waxed);
    });
}
