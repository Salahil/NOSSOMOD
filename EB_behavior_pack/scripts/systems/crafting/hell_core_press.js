// ============================================================================
// ARQUIVO: hell_core_press.js
// MECÂNICA: Ritual de Sacrifício de 5 Almas no Cálice de Obsidiana Chorona
// ============================================================================

import { system, world, ItemStack } from "@minecraft/server";
import { safeGetBlock, setBlockId } from "../../lib/blocks.js";
import { HELL_CORE_ID } from "../../lib/hell_core.js";

// Guarda o progresso de cada cálice ativo no mundo
// Chave: "dimId:x,y,z" -> Valor: { dimension, pos, souls: 1..5 }
const activeChalices = new Map();
const REQUIRED_SOULS = 5;

// As 5 posições que formam o cálice ao redor da lava central (4 lados + fundo)
const CHALICE_OFFSETS = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
    { x: 0, y: -1, z: 0 }
];

function posKey(dimId, pos) {
    return `${dimId}:${pos.x},${pos.y},${pos.z}`;
}

function isLava(block) {
    if (!block) return false;
    return block.typeId === "minecraft:lava" || block.typeId === "minecraft:flowing_lava";
}

function isCryingObsidian(block) {
    return block?.typeId === "minecraft:crying_obsidian";
}

// Verifica se o cálice está montado E se está no Deserto/Vale das Almas (Nether + cercado de Areia das Almas)
function isValidChaliceInSoulValley(dimension, pos) {
    // 1. Precisa estar no Nether
    if (dimension.id !== "minecraft:nether") return false;

    // 2. O centro precisa ser lava
    const center = safeGetBlock(dimension, pos.x, pos.y, pos.z);
    if (!isLava(center)) return false;

    // 3. As 4 bordas e o fundo precisam ser Obsidiana Chorona
    for (const off of CHALICE_OFFSETS) {
        const block = safeGetBlock(dimension, pos.x + off.x, pos.y + off.y, pos.z + off.z);
        if (!isCryingObsidian(block)) return false;
    }

    // 4. Verifica se está cercado por Areia das Almas / Terra das Almas (garante o bioma/ambiente)
    let soulBlocksCount = 0;
    for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
            for (let dy = -2; dy <= 1; dy++) {
                const b = safeGetBlock(dimension, pos.x + dx, pos.y + dy, pos.z + dz);
                if (b?.typeId === "minecraft:soul_sand" || b?.typeId === "minecraft:soul_soil") {
                    soulBlocksCount++;
                    if (soulBlocksCount >= 6) return true; // Achou areia de alma suficiente ao redor!
                }
            }
        }
    }

    return false;
}

function emitSouls(dimension, pos) {
    for (const off of CHALICE_OFFSETS) {
        // A alma do fundo emerge acima da lava.
        try {
            dimension.spawnParticle("enormousbedrock:soul", {
                x: pos.x + off.x + 0.5, y: pos.y + 1.08, z: pos.z + off.z + 0.5
            });
        } catch { /* Uma borda descarregada não deve silenciar as outras. */ }
    }
}

// Finaliza o ritual no 5º sacrifício
function completeChaliceRitual(dimension, pos, key) {
    activeChalices.delete(key);
    // Se o item não estiver registrado, preserve o cálice para uma nova tentativa.
    let reward;
    try {
        reward = new ItemStack(HELL_CORE_ID, 1);
    } catch (err) {
        console.error("[HellCoreRitual] Núcleo indisponível:", err);
        return;
    }
    const centerLoc = { x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.5 };

    // 1. Seca a lava do cálice na hora para não queimar o item
    if (!setBlockId(dimension, pos, "minecraft:air")) return;

    // 2. Esgota as 5 Obsidianas Choronas -> viram Obsidiana Normal
    for (const off of CHALICE_OFFSETS) {
        setBlockId(dimension, { x: pos.x + off.x, y: pos.y + off.y, z: pos.z + off.z }, "minecraft:obsidian");
    }

    // 3. Drena a Areia das Almas ao redor -> vira Terra das Almas (Soul Soil)
    for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
            for (let dy = -2; dy <= 2; dy++) {
                const checkPos = { x: pos.x + dx, y: pos.y + dy, z: pos.z + dz };
                const block = safeGetBlock(dimension, checkPos.x, checkPos.y, checkPos.z);
                if (block?.typeId === "minecraft:soul_sand") {
                    setBlockId(dimension, checkPos, "minecraft:soul_soil");
                }
            }
        }
    }

    // 4. Lasca o RAIO no cálice e solta o grito estridente de Ghast + morte de Wither
    try {
        dimension.spawnEntity("minecraft:lightning_bolt", centerLoc);
        dimension.playSound("mob.ghast.scream", centerLoc, { pitch: 0.5, volume: 2.0 });
        dimension.playSound("mob.wither.death", centerLoc, { pitch: 0.7, volume: 1.5 });
        dimension.createExplosion(centerLoc, 1, { breaksBlocks: false, causesFire: false });
    } catch (e) {
        console.error("[HellCoreRitual] Erro nos efeitos finais:", e);
    }

    // O item é resistente ao fogo. Preserve a chama para a coleta manual.
    system.runTimeout(() => {
        try {
            const center = safeGetBlock(dimension, pos.x, pos.y, pos.z);
            if (center?.typeId === "minecraft:air") {
                setBlockId(dimension, pos, "minecraft:fire");
            }
            dimension.spawnItem(reward, centerLoc);
            try { dimension.spawnParticle("minecraft:basic_smoke_particle", centerLoc); } catch {}
        } catch (err) {
            console.error("[HellCoreRitual] Erro ao entregar núcleo:", err);
        }
    }, 40);
}

world.afterEvents.entityDie.subscribe((event) => {
    const { deadEntity } = event;
    let dimension, loc;
    try {
        if (!deadEntity?.isValid) return;
        const id = deadEntity.typeId;
        if (id === "minecraft:player" || id === "minecraft:item" || id === "minecraft:xp_bottle" ||
            !deadEntity.hasComponent("minecraft:health") || deadEntity.hasComponent("minecraft:projectile")) return;
        dimension = deadEntity.dimension;
        if (dimension.id !== "minecraft:nether") return;
        loc = deadEntity.location;
    } catch (err) {
        // A entidade pode desaparecer entre o evento e a leitura das coordenadas.
        if (err.name === "InvalidEntityError" || err.constructor?.name === "InvalidEntityError") return;
        throw err;
    }
    const basePos = { x: Math.floor(loc.x), y: Math.floor(loc.y), z: Math.floor(loc.z) };

    // Procura se o mob morreu dentro ou exatamente na borda da lava do cálice (raio de 1 bloco)
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
                const checkPos = { x: basePos.x + dx, y: basePos.y + dy, z: basePos.z + dz };

                if (isValidChaliceInSoulValley(dimension, checkPos)) {
                    const key = posKey(dimension.id, checkPos);
                    let chalice = activeChalices.get(key);

                    if (!chalice) {
                        chalice = { dimension, pos: checkPos, souls: 0, checkAt: system.currentTick + 20, beatAt: 0 };
                        activeChalices.set(key, chalice);
                    }

                    chalice.souls += 1;
                    chalice.beatAt = system.currentTick + Math.max(10, 50 - 10 * chalice.souls);
                    emitSouls(dimension, checkPos);
                    const centerLoc = { x: checkPos.x + 0.5, y: checkPos.y + 0.8, z: checkPos.z + 0.5 };

                    // Efeito de absorção da alma a cada morte
                    try {
                        dimension.playSound("particle.soul_escape", centerLoc, { pitch: 0.6 + (chalice.souls * 0.15), volume: 1.5 });
                        dimension.playSound("mob.ghast.affectionate_scream", centerLoc, { pitch: 0.5, volume: 1.0 });
                        for (let i = 0; i < 12; i++) {
                            dimension.spawnParticle("enormousbedrock:soul", centerLoc);
                        }

                        // Avisa os jogadores próximos quantas almas o cálice já bebeu
                        const players = dimension.getPlayers({ location: centerLoc, maxDistance: 12 });
                        for (const p of players) {
                            p.onScreenDisplay.setActionBar({rawtext:[{translate:"eb.chalice"},{text:` ${chalice.souls}/${REQUIRED_SOULS}`}]});
                        }
                    } catch {}

                    // Se chegou na 5ª alma, explode o clímax!
                    if (chalice.souls >= REQUIRED_SOULS) {
                        completeChaliceRitual(dimension, checkPos, key);
                    }
                    return;
                }
            }
        }
    }
});

// Relógios relativos ao sacrifício, independentes da fase de runInterval.
system.runInterval(() => {
    const now = system.currentTick;
    for (const [key, chalice] of activeChalices) {
        const { dimension, pos, souls } = chalice;
        if (now >= chalice.checkAt) {
            if (!isValidChaliceInSoulValley(dimension, pos)) {
                activeChalices.delete(key);
                continue;
            }
            chalice.checkAt = now + 20;
        }
        if (now < chalice.beatAt) continue;
        chalice.beatAt = now + Math.max(10, 50 - souls * 10);
        emitSouls(dimension, pos);
        try {
            const center = { x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.5 };
            dimension.playSound("mob.warden.heartbeat", center, { pitch: 0.6 + souls * 0.18, volume: 1.8 });
        } catch {}
    }
}, 5);
