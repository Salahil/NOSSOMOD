import { system } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { buffer, FURNACE, GOLD, insert, locked, variants } from "../../lib/copper_storage.js";

// A normal da face clicada aponta do bico para a boca.
const intake = {
    up:[0,1,0], down:[0,-1,0], east:[1,0,0], west:[-1,0,0],
    north:[0,0,-1], south:[0,0,1]
};
const cutter = "enormousbedrock:wood_cutter";
const ovens = new Set(["minecraft:furnace", "minecraft:lit_furnace",
    "minecraft:blast_furnace", "minecraft:lit_blast_furnace",
    "minecraft:smoker", "minecraft:lit_smoker"]);

function inventory(block) {
    if (!block || block.typeId === cutter) return;
    if (variants.has(block.typeId) && locked(block)) return;
    return buffer(block);
}

function pull(source, bag, filter) {
    // O funil anterior é responsável por empurrar. Nunca retire o filtro dele.
    if (!source || source.typeId === GOLD) return;
    const from = inventory(source);
    if (!from) return;
    const kiln = source.typeId === FURNACE;
    const still = source.typeId === "enormousbedrock:distillery";
    const start = still ? 2 : kiln ? 1 : ovens.has(source.typeId) ? 2 : 0;
    const end = still ? 4 : kiln ? 3 : from.size;
    for (let i=start; i<end; i++) {
        if (from.getItem(i)?.typeId !== filter) continue;
        from.moveItem(i,1,bag);
        return;
    }
}

function push(target, bag, stack, face) {
    const to = inventory(target);
    if (!to) return;
    let slot;
    if (target.typeId === GOLD) {
        if (target.permutation.getState("minecraft:block_face") !== face ||
            to.getItem(0)?.typeId !== stack.typeId) return;
        slot = 1;
    } else if (target.typeId === FURNACE || ovens.has(target.typeId)) {
        slot = 0;
    } else {
        bag.transferItem(1,to);
        return;
    }
    // Destinos com espaços reservados aceitam somente a posição permitida.
    const previous = to.getItem(slot);
    const partial = new Map();
    if (previous) partial.set(previous.typeId,[{slot,previous}]);
    insert(to,{empty:previous ? -1 : slot,partial},stack,stack.amount,rest=>bag.setItem(1,rest));
}

function tick({block}) {
    try {
        const bag = buffer(block);
        const filter = bag?.getItem(0)?.typeId;
        if (!filter) return;
        const face = block.permutation.getState("minecraft:block_face");
        const [dx,dy,dz] = intake[face];
        const {dimension,location:{x,y,z}} = block;
        if (!bag.getItem(1)) pull(safeGetBlock(dimension,x+dx,y+dy,z+dz),bag,filter);
        const stack = bag.getItem(1);
        if (stack?.typeId === filter)
            push(safeGetBlock(dimension,x-dx,y-dy,z-dz),bag,stack,face);
    } catch (error) {
        if (!["InvalidContainerError","ContainerRulesError","LocationInUnloadedChunkError",
            "LocationOutOfWorldBoundariesError"].includes(error.name)) throw error;
    }
}

system.beforeEvents.startup.subscribe(({blockComponentRegistry}) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:gold_flow",{onTick:tick});
});
