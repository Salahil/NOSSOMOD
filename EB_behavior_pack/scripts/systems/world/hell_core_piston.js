import { variants } from "../../lib/copper_storage.js";
import { world, ItemStack } from "@minecraft/server";
import { HELL_CORE_ID, PISTON_FACE_OFFSET, blockPosAdd, isBuffedPiston } from "../../lib/hell_core.js";
import { safeGetBlock, setBlockId } from "../../lib/blocks.js";
import { shatterAltar, RUNE_ALTAR_BLOCK_ID } from "../../lib/altar.js";

const HEADS = new Set(["minecraft:piston_arm_collision", "minecraft:sticky_piston_arm_collision"]);
const SKIP = new Set(["minecraft:air", "minecraft:moving_block", "minecraft:movingBlock",
    "minecraft:water", "minecraft:flowing_water", "minecraft:lava", "minecraft:flowing_lava",
    "minecraft:fire", "minecraft:soul_fire", HELL_CORE_ID, "enormousbedrock:runic_anvil"]);

export function isPiston(block) {
    return block?.typeId === "minecraft:piston" || block?.typeId === "minecraft:sticky_piston";
}

// O núcleo é a fonte. Um pistão travado por obsidiana não dispara pistonActivate.
export function crush(piston) {
    const dim = piston.dimension;
    const dir = PISTON_FACE_OFFSET[piston.permutation.getState("facing_direction")];
    if (!dir) return;
    let pos = blockPosAdd(piston.location, dir);
    let target = safeGetBlock(dim, pos.x, pos.y, pos.z);
    if (HEADS.has(target?.typeId)) {
        pos = blockPosAdd(pos, dir);
        target = safeGetBlock(dim, pos.x, pos.y, pos.z);
    }
    if (!target || variants.has(target.typeId) || SKIP.has(target.typeId) || HEADS.has(target.typeId)) return;
    if (target.typeId === RUNE_ALTAR_BLOCK_ID) {
        shatterAltar(dim, pos);
        return;
    }
    const original = target.permutation;
    let stack;
    try {
        // Não apague inventários ou blocos que não tenham forma de item.
        const inventory = target.getComponent("minecraft:inventory")?.container;
        if (inventory && inventory.emptySlotsCount !== inventory.size) return;
        stack = target.getItemStack(1, true) ?? new ItemStack(target.typeId, 1);
    } catch {
        return;
    }
    if (!setBlockId(dim, pos, "minecraft:air") ||
        safeGetBlock(dim, pos.x, pos.y, pos.z)?.typeId !== "minecraft:air") return;
    const center = { x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.5 };
    try {
        dim.spawnItem(stack, center);
    } catch (err) {
        target.setPermutation(original);
        console.warn("[Britadeira] Drop recusado, bloco restaurado:", err);
        return;
    }
    dim.playSound("random.anvil_land", center, { pitch: 0.65, volume: 0.6 });
}

world.afterEvents.pistonActivate.subscribe(({ dimension, isExpanding, piston }) => {
    const block = piston?.block;
    if (isExpanding && isPiston(block) && isBuffedPiston(dimension, block.location)) crush(block);
});
