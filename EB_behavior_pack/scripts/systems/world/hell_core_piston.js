import { world, system, ItemStack } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { HELL_CORE_ID, ADJACENT_OFFSETS, PISTON_FACE_OFFSET, blockPosAdd } from "../../lib/hell_core.js";
import { safeGetBlock, setBlockId } from "../../lib/blocks.js";

const IMMOVABLE = new Set(CONFIG.pistonBuff.immovableBlocks);

function isPiston(block) {
    return block?.typeId === "minecraft:piston" || block?.typeId === "minecraft:sticky_piston";
}

function hasAdjacentHellCore(dimension, pos) {
    for (const off of ADJACENT_OFFSETS) {
        const adjPos = blockPosAdd(pos, off);
        const adjBlock = safeGetBlock(dimension, adjPos.x, adjPos.y, adjPos.z);
        if (adjBlock?.typeId === HELL_CORE_ID) return true;
    }
    return false;
}

// Quebra o bloco imóvel e dropa ele como item flutuando
function crushImmovableBlock(dimension, targetPos) {
    const targetBlock = safeGetBlock(dimension, targetPos.x, targetPos.y, targetPos.z);
    if (!targetBlock || !IMMOVABLE.has(targetBlock.typeId)) return false;

    const blockTypeId = targetBlock.typeId;

    // 1. Remove o bloco (substitui por ar)
    setBlockId(dimension, targetPos, "minecraft:air");

    // 2. Spawna o item do bloco (inclusive Bedrock!) no centro de onde ele estava
    const dropLoc = { x: targetPos.x + 0.5, y: targetPos.y + 0.5, z: targetPos.z + 0.5 };
    try {
        const itemStack = new ItemStack(blockTypeId, 1);
        dimension.spawnItem(itemStack, dropLoc);
    } catch (e) {
        console.warn("[HellCorePiston] Não foi possível criar ItemStack para: " + blockTypeId);
    }

    // 3. Efeitos visuais e sonoros de "trituração"
    try {
        dimension.spawnParticle("minecraft:huge_explosion_emitter", dropLoc);
        dimension.playSound("random.anvil_land", dropLoc, { pitch: 0.5, volume: 1.0 });
        dimension.playSound("mob.wither.break_block", dropLoc, { pitch: 0.8, volume: 1.0 });
    } catch {}

    return true;
}

// Tenta quebrar o bloco na frente do pistão (distância 1 ou 2, caso o braço estique)
function tryCrushFromPiston(dimension, pistonBlock) {
    const face = pistonBlock.permutation.getState("facing_direction");
    const dir = PISTON_FACE_OFFSET[face];
    if (!dir) return;

    // Checa colado no pistão (distância 1)
    const pos1 = blockPosAdd(pistonBlock.location, dir);
    if (crushImmovableBlock(dimension, pos1)) return;

    // Checa onde a cabeça do pistão alcança ao abrir (distância 2)
    const pos2 = blockPosAdd(pos1, dir);
    crushImmovableBlock(dimension, pos2);
}

// GATILHO 1: Pistão abriu (útil para máquinas de mineração com 1 bloco de espaço)
world.afterEvents.pistonActivate.subscribe((event) => {
    const { dimension, isExpanding, piston } = event;
    if (!isExpanding) return;

    const pistonBlock = piston?.block;
    if (!pistonBlock) return;

    if (!hasAdjacentHellCore(dimension, pistonBlock.location)) return;

    tryCrushFromPiston(dimension, pistonBlock);
});

// GATILHO 2: Jogador coloca o Hell Core ou um bloco de Redstone/Tocha do lado do pistão encostado na Bedrock
world.afterEvents.playerPlaceBlock.subscribe((event) => {
    const { block, dimension } = event;
    
    // Se colocou o próprio Hell Core ou um ativador de redstone
    const triggers = [HELL_CORE_ID, "minecraft:redstone_block", "minecraft:redstone_torch"];
    if (!triggers.includes(block.typeId)) return;

    for (const off of ADJACENT_OFFSETS) {
        const adjPos = blockPosAdd(block.location, off);
        const adjBlock = safeGetBlock(dimension, adjPos.x, adjPos.y, adjPos.z);

        if (isPiston(adjBlock) && hasAdjacentHellCore(dimension, adjPos)) {
            tryCrushFromPiston(dimension, adjBlock);
        }
    }
});

// GATILHO 3: Jogador aciona Alavanca ou Botão colado no pistão
world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    const { block } = event;
    if (!block) return;

    const id = block.typeId;
    if (id !== "minecraft:lever" && !id.includes("button")) return;

    const dimension = block.dimension;
    for (const off of ADJACENT_OFFSETS) {
        const adjPos = blockPosAdd(block.location, off);
        const adjBlock = safeGetBlock(dimension, adjPos.x, adjPos.y, adjPos.z);

        if (isPiston(adjBlock) && hasAdjacentHellCore(dimension, adjPos)) {
            system.runTimeout(() => {
                tryCrushFromPiston(dimension, adjBlock);
            }, 2);
        }
    }
});