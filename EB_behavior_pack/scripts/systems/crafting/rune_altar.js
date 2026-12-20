// ============================================================================
// ARQUIVO: rune_altar.js (SUBSTITUI rune_altar, rune_altar_new, enchanting_runes, enchanting_ui e rune_bench)
// ============================================================================

import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { CONFIG } from "../../config.js";
import { HELL_CORE_ID, PISTON_FACE_OFFSET, blockPosAdd } from "../../lib/hell_core.js";
import { safeGetBlock, setBlockId } from "../../lib/blocks.js";
import { RUNE_ALTAR_BLOCK_ID, ENCHANT_BOOK_ID, activeAltars, altarKey, unregisterAltar, shatterAltar, playRend } from "../../lib/altar.js";
import { icon, inventoryButtons, counts, inputButton, stillHeld, GRID_SIZE } from "../../lib/station_inventory.js";

export { RUNE_ALTAR_BLOCK_ID };

const ENCHANT_TABLE_ID = "minecraft:enchanting_table";
const EMPTY_RUNE_ID = CONFIG.runeForge?.emptyRune || "enormousbedrock:empty_rune";
// Guarda as opções sorteadas para o jogador não ficar fechando e abrindo a janela de graça
const playerRollCache = new Map();

function hasHellCoreBelow(dim, loc) {
    const below = safeGetBlock(dim, loc.x, loc.y - 1, loc.z);
    return below?.typeId === HELL_CORE_ID;
}

function isAltarOrTable(block) {
    return block?.typeId === RUNE_ALTAR_BLOCK_ID || block?.typeId === ENCHANT_TABLE_ID;
}

function weightedPick(entries) {
    if (!entries || !entries.length) return null;
    const total = entries.reduce((acc, e) => acc + (e.weight ?? 1), 0);
    if (total <= 0) return null;
    let roll = Math.random() * total;
    for (const e of entries) {
        roll -= (e.weight ?? 1);
        if (roll <= 0) return e.id;
    }
    return entries[entries.length - 1]?.id ?? null;
}

function getRuneName(runeId) {
    const runeNames = {
        "enormousbedrock:warrior_rune": "Runa: Guerreiro",
        "enormousbedrock:emperor_rune": "Runa: Imperador",
        "enormousbedrock:tinker_rune": "Runa: Artífice",
        "enormousbedrock:noble_rune": "Runa: Nobre",
        "enormousbedrock:immortal_rune": "Runa: Imortal",
        "enormousbedrock:sorcerer_rune": "Runa: Feiticeiro",
        "enormousbedrock:guardian_rune": "Runa: Guardião",
        "enormousbedrock:devil_rune": "Runa: Diabo"
    };
    return runeNames[runeId] || runeId.split(":")[1] || "Runa Misteriosa";
}

function calculateTierCost(tier) {
    if (tier === 1) return 5;
    if (tier === 2) return 15;
    return 30;
}

function generateRuneOptions() {
    const options = [];
    const t1 = weightedPick(CONFIG.runeForge?.tiers?.[1]);
    const t2 = weightedPick(CONFIG.runeForge?.tiers?.[2]);
    const t3 = weightedPick(CONFIG.runeForge?.tiers?.[3]);

    if (t1) options.push({ tier: 1, runeId: t1, cost: calculateTierCost(1) });
    if (t2) options.push({ tier: 2, runeId: t2, cost: calculateTierCost(2) });
    if (t3) options.push({ tier: 3, runeId: t3, cost: calculateTierCost(3) });
    return options;
}

// Consome 1 unidade de um slot do inventário
function consumeOneFromSlot(container, slot) {
    const item = container.getItem(slot);
    if (!item) return;
    if (item.amount > 1) {
        item.amount -= 1;
        container.setItem(slot, item);
    } else {
        container.setItem(slot, undefined);
    }
}

// Entrega o item forjado para o jogador (ou dropa se inventário estiver cheio)
function giveItemToPlayer(player, itemStack) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (container) {
        const leftover = container.addItem(itemStack);
        if (!leftover) return;
    }
    player.dimension.spawnItem(itemStack, player.location);
}

// Registra o altar na memória para efeitos e raios (sem precisar escanear o mapa!)
function registerAltar(dim, loc) {
    const key = altarKey(dim.id, loc);
    if (activeAltars.has(key)) return;

    activeAltars.set(key, {
        dim,
        loc: { x: loc.x, y: loc.y, z: loc.z },
        nextLightningTick: system.currentTick + 200
    });

    // Tenta spawnar a entidade do livro flutuante se você tiver ela no mod
    try {
        const existing = dim.getEntities({
            type: ENCHANT_BOOK_ID,
            location: { x: loc.x + 0.5, y: loc.y + 0.85, z: loc.z + 0.5 },
            maxDistance: 0.7
        });
        if (existing.length === 0) {
            dim.spawnEntity(ENCHANT_BOOK_ID, { x: loc.x + 0.5, y: loc.y + 0.85, z: loc.z + 0.5 });
        }
    } catch {}
}

// Abre a interface do Altar de Runas para o jogador
async function openRuneAltarMenu(player, dim, loc) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return;

    let options = playerRollCache.get(player.id);
    if (!options || options.length === 0) {
        options = generateRuneOptions();
        playerRollCache.set(player.id, options);
    }

    let currentRuneSlot, currentSoulSlot, chosen, pending;
    while (!chosen) {
        if (!stillHeld(container, pending)) return;
        const rune = currentRuneSlot === undefined ? undefined : container.getItem(currentRuneSlot);
        const sand = currentSoulSlot === undefined ? undefined : container.getItem(currentSoulSlot);
        if ((currentRuneSlot !== undefined && rune?.typeId !== EMPTY_RUNE_ID) ||
            (currentSoulSlot !== undefined && sand?.typeId !== "minecraft:soul_sand")) return;
        const form = new ActionFormData().title("§8Altar de Runas").body("");
        const cells = inventoryButtons(form, container, [currentRuneSlot, currentSoulSlot, pending?.index]);
        for (const opt of options) {
            const color = player.level >= opt.cost ? "§2" : "§4";
            form.button(rune && sand ? "§5§kRunas§r   " + color + opt.cost : "",
                rune && sand ? icon(rune) : "");
        }
        inputButton(form, rune, pending, 39);
        inputButton(form, sand, pending, 40);
        counts(form, cells);
        const res = await form.show(player);
        if (res.canceled || res.selection === undefined || !player.isValid || player.dimension.id !== dim.id) return;
        const p = player.location;
        if (Math.hypot(p.x - loc.x - 0.5, p.y - loc.y - 0.5, p.z - loc.z - 0.5) > CONFIG.runeForge.maxDistanceFromTable ||
            safeGetBlock(dim, loc.x, loc.y, loc.z)?.typeId !== RUNE_ALTAR_BLOCK_ID || !hasHellCoreBelow(dim, loc)) return;
        const cell = cells[res.selection];
        if (pending) {
            if (res.selection === pending.target) {
                if (res.selection === 39) currentRuneSlot = pending.index;
                else currentSoulSlot = pending.index;
                pending = undefined;
            } else if (cell) pending = undefined;
            continue;
        }
        if (res.selection === GRID_SIZE + 3 && rune) currentRuneSlot = undefined;
        else if (res.selection === GRID_SIZE + 4 && sand) currentSoulSlot = undefined;
        else if (cell?.item?.typeId === EMPTY_RUNE_ID && !rune) pending = { ...cell, target: 39 };
        else if (cell?.item?.typeId === "minecraft:soul_sand" && !sand) pending = { ...cell, target: 40 };
        else if (rune && sand) chosen = options[res.selection - GRID_SIZE];
    }
    if (container.getItem(currentRuneSlot)?.typeId !== EMPTY_RUNE_ID ||
        container.getItem(currentSoulSlot)?.typeId !== "minecraft:soul_sand") return;
    if (player.level < chosen.cost) {
        player.onScreenDisplay.setActionBar(`§cXP insuficiente! Precisa de ${chosen.cost} níveis.`);
        player.playSound("note.bass");
        return;
    }

    const reward = new ItemStack(chosen.runeId, 1);
    // Consome os níveis, a Runa Vazia e a Areia da Alma
    player.addLevels(-chosen.cost);
    consumeOneFromSlot(container, currentRuneSlot);
    consumeOneFromSlot(container, currentSoulSlot);

    // Entrega a Runa Forjada
    giveItemToPlayer(player, reward);

    // Sorteia novas opções para a próxima vez
    playerRollCache.set(player.id, generateRuneOptions());

    // Efeitos visuais e sonoros no altar
    const center = { x: loc.x + 0.5, y: loc.y + 1.0, z: loc.z + 0.5 };
    try {
        dim.playSound("block.enchanting_table.use", center, { pitch: 1.2, volume: 1.5 });
        for (let i = 0; i < 15; i++) {
            dim.spawnParticle("enormousbedrock:soul", {
                x: center.x + (Math.random() - 0.5),
                y: center.y + Math.random() * 0.8,
                z: center.z + (Math.random() - 0.5)
            });
        }
    } catch {}

    player.onScreenDisplay.setActionBar(`§a§lRuna Forjada: §d${getRuneName(chosen.runeId)}!`);

}

// Toque Suave pode ignorar a tabela de loot. Intercepte antes da coleta
// e confirme o tipo no tick de escrita para não destruir um bloco substituto.
world.beforeEvents.playerBreakBlock.subscribe(event => {
    if (event.cancel || event.block.typeId !== RUNE_ALTAR_BLOCK_ID) return;
    event.cancel = true;
    const { dimension, location } = event.block;
    system.run(() => shatterAltar(dimension, location));
});

// Algumas versões chegam a mover o bloco mesmo com movement_type "popped".
// Se o destino também tiver um núcleo, a falta de suporte não basta para detectá-lo.
world.afterEvents.pistonActivate.subscribe(({ piston, dimension, isExpanding }) => {
    if (!activeAltars.size) return;
    let facing, attached;
    try {
        facing = PISTON_FACE_OFFSET[piston.block.permutation.getState("facing_direction")];
        if (!facing) return;
        attached = piston.getAttachedBlocksLocations();
    } catch {
        // Um pistão descarregado não tem posições disponíveis para inspeção.
        return;
    }
    const dir = isExpanding ? facing : { x: -facing.x, y: -facing.y, z: -facing.z };
    for (const src of attached) {
        if (!activeAltars.has(altarKey(dimension.id, src))) continue;
        const dest = blockPosAdd(src, dir);
        if (activeAltars.has(altarKey(dimension.id, dest))) continue;
        system.runTimeout(() => {
            const previous = safeGetBlock(dimension, src.x, src.y, src.z);
            if (!previous || previous.typeId === RUNE_ALTAR_BLOCK_ID) return;
            unregisterAltar(dimension, src);
            shatterAltar(dimension, dest);
        }, 4);
    }
});

function syncAltar(block) {
    if (!isAltarOrTable(block)) return false;
    const dim = block.dimension;
    const loc = block.location;
    const base = safeGetBlock(dim, loc.x, loc.y - 1, loc.z);
    if (!base) return false;
    if (base.typeId !== HELL_CORE_ID) {
        if (block.typeId === RUNE_ALTAR_BLOCK_ID) shatterAltar(dim, loc);
        return false;
    }
    if (block.typeId === ENCHANT_TABLE_ID) {
        if (!setBlockId(dim, loc, RUNE_ALTAR_BLOCK_ID) || block.typeId !== RUNE_ALTAR_BLOCK_ID) return false;
        try {
            dim.playSound("enormousbedrock.altar_lament", block.center(), { volume: 0.55 });
        } catch {}
    }
    registerAltar(dim, loc);
    return true;
}

// O tick do bloco recupera altares de saves antigos e cobre remoção por comando.
system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:altar_tick", {
        onTick({ block }) {
            if (!activeAltars.has(altarKey(block.dimension.id, block.location))) syncAltar(block);
        }
    });
});

const menus = new Set();
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    playerRollCache.delete(playerId);
    menus.delete(playerId);
});

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const { player, block } = event;
    if (!event.isFirstEvent || player.isSneaking || !isAltarOrTable(block)) return;
    const dim = block.dimension;
    const loc = block.location;
    if (block.typeId === ENCHANT_TABLE_ID && !hasHellCoreBelow(dim, loc)) return;
    event.cancel = true;
    const id = player.id;
    if (menus.has(id)) return;
    menus.add(id);
    system.run(async () => {
        try {
            if (player.isValid && block.isValid && syncAltar(block)) await openRuneAltarMenu(player, dim, loc);
        } catch (err) {
            if (player.isValid) console.warn("[Altar] " + err);
        } finally {
            menus.delete(id);
        }
    });
});

world.afterEvents.playerPlaceBlock.subscribe(({ block, dimension }) => {
    const { x, y, z } = block.location;
    if (block.typeId === HELL_CORE_ID) syncAltar(safeGetBlock(dimension, x, y + 1, z));
    else if (isAltarOrTable(block)) syncAltar(block);
});

// QUEBRA DE BLOCO: Remove o livro flutuante e limpa da memória
world.afterEvents.playerBreakBlock.subscribe((event) => {
    const { block, brokenBlockPermutation, dimension } = event;
    const brokenId = brokenBlockPermutation?.type?.id;
    const loc = block.location;

    if (brokenId === RUNE_ALTAR_BLOCK_ID || brokenId === ENCHANT_TABLE_ID) {
        unregisterAltar(dimension, loc);
    } else if (brokenId === HELL_CORE_ID) {
        syncAltar(safeGetBlock(dimension, loc.x, loc.y + 1, loc.z));
    }
});

system.runInterval(() => {
    const now = system.currentTick;
    for (const [key, altar] of activeAltars) {
        const { dim, loc } = altar;
        const block = safeGetBlock(dim, loc.x, loc.y, loc.z);
        if (!block) {
            activeAltars.delete(key);
            continue;
        }
        if (block.typeId !== RUNE_ALTAR_BLOCK_ID) {
            // Pistões podem destruir diretamente a estação sem evento de mineração.
            unregisterAltar(dim, loc);
            playRend(dim, loc);
            continue;
        }
        if (!hasHellCoreBelow(dim, loc)) {
            syncAltar(block);
            continue;
        }

        // Partículas místicas saindo do altar
        try {
            dim.spawnParticle("enormousbedrock:soul", {
                x: loc.x + 0.5 + (Math.random() - 0.5),
                y: loc.y + 0.6 + Math.random(),
                z: loc.z + 0.5 + (Math.random() - 0.5)
            });
        } catch {}

        // Queda de raios periódicos perto do altar (respeitando o seu config)
        if (now >= altar.nextLightningTick) {
            const minSec = CONFIG.runeForge?.lightning?.minSeconds ?? 15;
            const maxSec = CONFIG.runeForge?.lightning?.maxSeconds ?? 35;
            const delay = Math.floor((minSec + Math.random() * (maxSec - minSec)) * 20);
            altar.nextLightningTick = now + delay;

            try {
                const strikePos = {
                    x: loc.x + Math.floor(Math.random() * 5 - 2) + 0.5,
                    y: loc.y + 1,
                    z: loc.z + Math.floor(Math.random() * 5 - 2) + 0.5
                };
                dim.spawnEntity("minecraft:lightning_bolt", strikePos);
            } catch {}
        }
    }
}, 10);
