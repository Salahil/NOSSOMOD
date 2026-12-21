import { variants, locked } from "../../lib/copper_storage.js";
import { system } from "@minecraft/server";
import { ADJACENT_OFFSETS, blockPosAdd } from "../../lib/hell_core.js";
import { safeGetBlock } from "../../lib/blocks.js";
import { awakenAnvil } from "../crafting/runes.js";
import { crush, isPiston } from "./hell_core_piston.js";
import { vacuum } from "./vacuum_hopper.js";

const LATERAL = ADJACENT_OFFSETS.filter(off => off.y === 0);

function tickCore({ block, dimension }) {
    const loc = block.location;
    const hoppers = [];
    for (const off of ADJACENT_OFFSETS) {
        const p = blockPosAdd(loc, off);
        const neighbor = safeGetBlock(dimension, p.x, p.y, p.z);
        if (!neighbor) continue;
        if (off.y === 1) awakenAnvil(neighbor);
        if (isPiston(neighbor)) crush(neighbor);
        if (neighbor.typeId === "minecraft:hopper") hoppers.push(p);
        if (variants.has(neighbor.typeId) && !locked(neighbor)) hoppers.push({...p, copper:true});
    }
    if (hoppers.length) vacuum(dimension, loc, hoppers);

    // Distribui as almas pelas faces laterais mesmo com um altar acima.
    let side = LATERAL[Math.floor(Math.random() * LATERAL.length)];
    if (Math.floor((loc.x + side.x) / 16) !== Math.floor(loc.x / 16) ||
        Math.floor((loc.z + side.z) / 16) !== Math.floor(loc.z / 16)) {
        side = { x: -side.x, y: 0, z: -side.z };
    }
    // A posição fica dentro do chunk do núcleo até nas bordas.
    const particle = {
        x: loc.x + 0.5 + side.x * 0.6,
        y: loc.y + 0.25 + Math.random() * 0.65,
        z: loc.z + 0.5 + side.z * 0.6
    };
    try {
        dimension.spawnParticle("enormousbedrock:soul", particle);
    } catch (err) {
        if (err.name !== "LocationInUnloadedChunkError" && err.constructor?.name !== "LocationInUnloadedChunkError") throw err;
    }
}

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:core_tick", { onTick: tickCore });
});
