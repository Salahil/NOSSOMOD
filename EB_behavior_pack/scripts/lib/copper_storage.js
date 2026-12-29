import { ADJACENT_OFFSETS, HELL_CORE_ID, blockPosAdd } from "./hell_core.js";
import { safeGetBlock } from "./blocks.js";

export const STORAGE = "enormousbedrock:copper_storage";
export const variants = new Map();
const stages = ["", "exposed_", "tarnished_", "weathered_", "oxidized_"];
export function hopperId(stage, waxed) {
    return "enormousbedrock:" + (waxed ? "waxed_" : "") + stages[stage] + "copper_hopper";
}
for (const waxed of [false, true]) {
    stages.forEach((_, stage) => variants.set(hopperId(stage, waxed), { stage, waxed }));
}

export function locked(block) {
    if (variants.get(block.typeId)?.stage === 4) return true;
    const power = Math.max(block.getRedstonePower() ?? 0, Number(block.permutation.getState("enormousbedrock:power") ?? 0));
    if (power !== 1) return power > 0;
    // O próprio núcleo fornece nível 1. Um segundo emissor deve travar o funil.
    let core = false;
    for (const offset of ADJACENT_OFFSETS) {
        const p = blockPosAdd(block.location, offset);
        const neighbor = safeGetBlock(block.dimension, p.x, p.y, p.z);
        if (neighbor?.typeId === HELL_CORE_ID) core = true;
        else if (neighbor?.typeId === "minecraft:redstone_wire" && neighbor.getRedstonePower() > 0) return true;
    }
    return !core;
}

export const GOLD = "enormousbedrock:gold_hopper";
const CUTTER = "enormousbedrock:wood_cutter";
export const FURNACE = "enormousbedrock:devils_furnace";
export const FIREBOX = "enormousbedrock:furnace_storage";

export function buffer(block) {
    return block.getComponent("minecraft:inventory")?.container;
}

// A entidade só existe nos mundos antigos. Nunca sobrescreva pilhas já depositadas.
export function migrateStorage(entity) {
    if (!entity.isValid) return;
    const {x,y,z} = entity.location;
    const block = safeGetBlock(entity.dimension,x,y,z);
    if (!block) return;
    if (entity.typeId === FIREBOX ? block.typeId !== FURNACE : !variants.has(block.typeId)) {
        spill(entity);
        return;
    }
    const target = buffer(block);
    const source = entity.getComponent("minecraft:inventory")?.container;
    if (!source || !target) return;
    for (let i=0;i<Math.min(source.size,target.size);i++) {
        if (source.getItem(i) && !target.getItem(i)) source.swapItems(i,i,target);
    }
    spill(entity);
}

export function spill(entity) {
    if (!entity?.isValid) return;
    const bag = entity.getComponent("minecraft:inventory")?.container;
    if (!bag) return;
    for (let i = 0; i < bag.size; ++i) {
        const item = bag.getItem(i);
        if (!item) continue;
        const drop = entity.dimension.spawnItem(item, entity.location);
        try { bag.setItem(i); }
        catch (error) { drop.remove(); throw error; }
    }
    entity.remove();
}

// Leia o destino no máximo uma vez por ciclo, mesmo com dois baús duplos cheios.
export function capacity(destination) {
    let empty = -1;
    const partial = new Map();
    for (let slot = 0; slot < destination.size; slot++) {
        const item = destination.getItem(slot);
        if (!item) {
            if (empty < 0) empty = slot;
        } else if (item.amount < item.maxAmount) {
            if (!partial.has(item.typeId)) partial.set(item.typeId, []);
            partial.get(item.typeId).push({ slot, previous: item });
        }
    }
    return { empty, partial };
}

// Reserve uma única posição. Se a origem recusar a retirada, restaure a saída.
export function insert(destination, space, stack, limit, take) {
    const match = space.partial.get(stack.typeId)?.find(entry => entry.previous.isStackableWith(stack));
    const slot = match?.slot ?? space.empty;
    const previous = match?.previous;
    if (slot < 0) return false;
    const count = previous?.amount ?? 0;
    const moved = Math.min(limit, stack.amount, stack.maxAmount - count);
    if (moved <= 0) return false;
    const result = stack.clone();
    result.amount = count + moved;
    const rest = moved < stack.amount ? stack.clone() : undefined;
    if (rest) rest.amount -= moved;
    destination.setItem(slot, result);
    try {
        take(rest);
    } catch (err) {
        destination.setItem(slot, previous);
        throw err;
    }
    return true;
}

export function collect(entity, destination) {
    const stack = entity.getComponent("minecraft:item")?.itemStack;
    if (!stack) return false;
    return insert(destination, capacity(destination), stack, stack.amount, rest => {
        const leftover = rest ? entity.dimension.spawnItem(rest, entity.location) : undefined;
        try {
            entity.remove();
        } catch (err) {
            leftover?.remove();
            throw err;
        }
    });
}

export function transfer(source, destination, start=0, end=source?.size) {
    if (!source || !destination || source.emptySlotsCount === source.size) return;
    let space;
    for (let i = start; i < end; i++) {
        const stack = source.getItem(i);
        if (!stack) continue;
        space ??= capacity(destination);
        if (space.empty < 0 && !space.partial.size) return;
        if (insert(destination, space, stack, 1, rest => source.setItem(i, rest))) return true;
    }
}

export function pull(dim, x, y, z, destination) {
    const below = safeGetBlock(dim, x, y - 1, z);
    if (!below || below.typeId === GOLD || below.typeId === CUTTER || below.typeId === FURNACE || variants.has(below.typeId)) return;
    const source = below.getComponent("minecraft:inventory")?.container;
    if (source && below.typeId==="enormousbedrock:distillery") return transfer(source,destination,2,4);
    if (source) return transfer(source, destination);
    return gather(dim, x, y - 1, z, destination);
}

export function gather(dim, x, y, z, destination) {
    const entities = dim.getEntities({
        type: "minecraft:item", location: { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, maxDistance: 0.87
    });
    for (const entity of entities) {
        if (!entity.isValid) continue;
        const pos = entity.location;
        if (Math.floor(pos.x) !== x || Math.floor(pos.y) !== y || Math.floor(pos.z) !== z) continue;
        if (collect(entity, destination)) return true;
    }
}

export function pushUp(dim, x, y, z, bag) {
    const above = safeGetBlock(dim, x, y + 1, z);
    if (!above || above.typeId === GOLD || above.typeId === CUTTER || above.typeId === FURNACE) return;
    const output = variants.has(above.typeId) ?
        (locked(above) ? undefined : buffer(above)) :
        above.getComponent("minecraft:inventory")?.container;
    return transfer(bag, output);
}
