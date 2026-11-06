// ============================================================================
// ARQUIVO: rune_altar.js (SUBSTITUI rune_altar, rune_altar_new, enchanting_runes, enchanting_ui e rune_bench)
// ============================================================================

import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { CONFIG } from "../../config.js";
import { HELL_CORE_ID } from "../../lib/hell_core.js";
import { safeGetBlock, setBlockId } from "../../lib/blocks.js";

export const RUNE_ALTAR_BLOCK_ID = "enormousbedrock:rune_altar";
const ENCHANT_TABLE_ID = "minecraft:enchanting_table";
const EMPTY_RUNE_ID = CONFIG.runeForge?.emptyRune || "enormousbedrock:empty_rune";
const ENCHANT_BOOK_ID = "enormousbedrock:enchant_book";

// Guarda apenas as coordenadas dos altares ativos (ZERO varredura de blocos no mapa!)
const activeAltars = new Map(); 
// Guarda as opções sorteadas para o jogador não ficar fechando e abrindo a janela de graça
const playerRollCache = new Map();

function altarKey(dimId, loc) {
    return `${dimId}:${loc.x},${loc.y},${loc.z}`;
}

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

// Procura um item no inventário do jogador
function findSlotWithItem(container, validIds) {
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && validIds.includes(item.typeId)) return i;
    }
    return -1;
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
            maxDistance: 1.2
        });
        if (existing.length === 0) {
            dim.spawnEntity(ENCHANT_BOOK_ID, { x: loc.x + 0.5, y: loc.y + 0.85, z: loc.z + 0.5 });
        }
    } catch {}
}

function unregisterAltar(dim, loc) {
    const key = altarKey(dim.id, loc);
    activeAltars.delete(key);
    try {
        const books = dim.getEntities({
            type: ENCHANT_BOOK_ID,
            location: { x: loc.x + 0.5, y: loc.y + 0.85, z: loc.z + 0.5 },
            maxDistance: 1.5
        });
        for (const b of books) b.remove();
    } catch {}
}

// Abre a interface do Altar de Runas para o jogador
function openRuneAltarMenu(player, dim, loc) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return;

    const runeSlot = findSlotWithItem(container, [EMPTY_RUNE_ID]);
    const soulSlot = findSlotWithItem(container, ["minecraft:soul_sand", "minecraft:soul_soil"]);

    let options = playerRollCache.get(player.id);
    if (!options || options.length === 0) {
        options = generateRuneOptions();
        playerRollCache.set(player.id, options);
    }

    const hasRuneText = runeSlot !== -1 ? "§a✔ Runa Vazia no inventário" : "§c✖ Falta: Runa Vazia";
    const hasSoulText = soulSlot !== -1 ? "§a✔ Areia/Terra da Alma no inventário" : "§c✖ Falta: Areia da Alma";

    const form = new ActionFormData()
        .title("§5§lAltar de Runas")
        .body(
            `§7Infundir poder infernal em uma Runa Vazia:\n\n` +
            `${hasRuneText}\n` +
            `${hasSoulText}\n` +
            `§bSeu Nível de XP atual: §f${player.level}\n\n` +
            `§7Escolha o Tier de infusão abaixo:`
        );

    for (const opt of options) {
        const canAfford = player.level >= opt.cost && runeSlot !== -1 && soulSlot !== -1;
        const color = canAfford ? "§a" : "§c";
        form.button(`§5Tier ${opt.tier} §8- §d${getRuneName(opt.runeId)}\n${color}Custo: ${opt.cost} Níveis de XP`);
    }

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined) return;

        const chosen = options[res.selection];
        if (!chosen) return;

        // Revalida o inventário na hora do clique (evita trapaça)
        const currentRuneSlot = findSlotWithItem(container, [EMPTY_RUNE_ID]);
        const currentSoulSlot = findSlotWithItem(container, ["minecraft:soul_sand", "minecraft:soul_soil"]);

        if (currentRuneSlot === -1) {
            player.onScreenDisplay.setActionBar("§cVocê precisa ter uma Runa Vazia no inventário!");
            player.playSound("note.bass");
            return;
        }
        if (currentSoulSlot === -1) {
            player.onScreenDisplay.setActionBar("§cVocê precisa de Areia da Alma ou Terra da Alma no inventário!");
            player.playSound("note.bass");
            return;
        }
        if (player.level < chosen.cost) {
            player.onScreenDisplay.setActionBar(`§cXP insuficiente! Precisa de ${chosen.cost} níveis.`);
            player.playSound("note.bass");
            return;
        }

        // Consome os níveis, a Runa Vazia e a Areia da Alma
        player.addLevels(-chosen.cost);
        consumeOneFromSlot(container, currentRuneSlot);
        consumeOneFromSlot(container, currentSoulSlot);

        // Entrega a Runa Forjada
        giveItemToPlayer(player, new ItemStack(chosen.runeId, 1));

        // Sorteia novas opções para a próxima vez
        playerRollCache.set(player.id, generateRuneOptions());

        // Efeitos visuais e sonoros no altar
        const center = { x: loc.x + 0.5, y: loc.y + 1.0, z: loc.z + 0.5 };
        try {
            dim.playSound("block.enchanting_table.use", center, { pitch: 1.2, volume: 1.5 });
            for (let i = 0; i < 15; i++) {
                dim.spawnParticle("minecraft:soul_particle", {
                    x: center.x + (Math.random() - 0.5),
                    y: center.y + Math.random() * 0.8,
                    z: center.z + (Math.random() - 0.5)
                });
            }
        } catch {}

        player.onScreenDisplay.setActionBar(`§a§lRuna Forjada: §d${getRuneName(chosen.runeId)}!`);
    });
}

// INTERAÇÃO: Quando clica na Mesa de Encantamento ou no Altar de Runas sobre um Hell Core
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const { player, block, isFirstEvent } = event;
    if (!isFirstEvent || !player || !block || player.isSneaking) return;

    if (!isAltarOrTable(block)) return;

    const dim = block.dimension;
    const loc = block.location;

    if (!hasHellCoreBelow(dim, loc)) {
        if (block.typeId === RUNE_ALTAR_BLOCK_ID) {
            event.cancel = true;
            system.run(() => {
                player.onScreenDisplay.setActionBar("§cO Altar de Runas precisa de um Núcleo do Inferno (Hell Core) embaixo!");
            });
        }
        return;
    }

    // Cancela a abertura da mesa de encantamento vanilla e abre a nossa UI no tick seguinte!
    event.cancel = true;
    system.run(() => {
        if (block.typeId === ENCHANT_TABLE_ID) {
            try { setBlockId(dim, loc, RUNE_ALTAR_BLOCK_ID); } catch {}
        }
        registerAltar(dim, loc);
        openRuneAltarMenu(player, dim, loc);
    });
});

// COLOCAÇÃO DE BLOCO: Ativa automaticamente quando coloca Mesa sobre Hell Core (ou vice-versa)
world.afterEvents.playerPlaceBlock.subscribe((event) => {
    const { block, dimension } = event;
    const loc = block.location;

    if (isAltarOrTable(block) && hasHellCoreBelow(dimension, loc)) {
        if (block.typeId === ENCHANT_TABLE_ID) {
            try { setBlockId(dimension, loc, RUNE_ALTAR_BLOCK_ID); } catch {}
        }
        registerAltar(dimension, loc);
    } else if (block.typeId === HELL_CORE_ID) {
        const aboveLoc = { x: loc.x, y: loc.y + 1, z: loc.z };
        const aboveBlock = safeGetBlock(dimension, aboveLoc.x, aboveLoc.y, aboveLoc.z);
        if (isAltarOrTable(aboveBlock)) {
            if (aboveBlock.typeId === ENCHANT_TABLE_ID) {
                try { setBlockId(dimension, aboveLoc, RUNE_ALTAR_BLOCK_ID); } catch {}
            }
            registerAltar(dimension, aboveLoc);
        }
    }
});

// QUEBRA DE BLOCO: Remove o livro flutuante e limpa da memória
world.afterEvents.playerBreakBlock.subscribe((event) => {
    const { block, brokenBlockPermutation, dimension } = event;
    const brokenId = brokenBlockPermutation?.type?.id;
    const loc = block.location;

    if (brokenId === RUNE_ALTAR_BLOCK_ID || brokenId === ENCHANT_TABLE_ID) {
        unregisterAltar(dimension, loc);
    } else if (brokenId === HELL_CORE_ID) {
        const aboveLoc = { x: loc.x, y: loc.y + 1, z: loc.z };
        unregisterAltar(dimension, aboveLoc);
        const aboveBlock = safeGetBlock(dimension, aboveLoc.x, aboveLoc.y, aboveLoc.z);
        if (aboveBlock?.typeId === RUNE_ALTAR_BLOCK_ID) {
            try { setBlockId(dimension, aboveLoc, ENCHANT_TABLE_ID); } catch {}
        }
    }
});

// LOOP SUPER LEVE: Só processa os altares registrados em `activeAltars` (Zero scan de blocos!)
system.runInterval(() => {
    if (activeAltars.size === 0) return;

    const now = system.currentTick;
    const toRemove = [];

    for (const [key, altar] of activeAltars.entries()) {
        const { dim, loc } = altar;
        const block = safeGetBlock(dim, loc.x, loc.y, loc.z);

        // Se o bloco não existe mais ou tiraram o Hell Core debaixo, desativa
        if (!isAltarOrTable(block) || !hasHellCoreBelow(dim, loc)) {
            unregisterAltar(dim, loc);
            toRemove.push(key);
            continue;
        }

        // Partículas místicas saindo do altar
        try {
            dim.spawnParticle("enormousbedrock:rune_altar_particle", {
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

    for (const k of toRemove) activeAltars.delete(k);
}, 10); // Roda a cada 0.5s apenas nos altares existentes!