import {noticeVisible} from "../lib/notice.js";
import { world, system } from "@minecraft/server";
import { CONFIG } from "../config.js";

import { equipped, hasRune } from "../lib/rune_rules.js";

export const flying = new Map();

// Loop de Regeneração e UI
system.runInterval(() => {
    for (const player of world.getPlayers()) {
        const pieces = ["Head", "Chest", "Legs", "Feet"].filter(slot => {
            const item = equipped(player, slot);
            return item?.typeId !== "minecraft:elytra" && hasRune(item, CONFIG.runes.sorcerer);
        }).length;
        const max = CONFIG.mana.max_base + 15 * pieces;
        if (player.getDynamicProperty("mana_max") !== max) {
            player.setDynamicProperty("mana_max", max);
            const current = player.getDynamicProperty("mana_current") ?? 0;
            if (Number(current) > max) setMana(player, current, max, max);
        }
        if (!flying.has(player.id)) updateMana(player);
    }
}, 20); // 1 segundo

// Ganha mana ao matar mobs
world.afterEvents.entityDie.subscribe((event) => {
    const attacker = event.damageSource?.damagingEntity;
    if (attacker?.typeId === "minecraft:player") {
        addMana(attacker, 5);
    }
});

function updateMana(player) {
    const current = player.getDynamicProperty("mana_current") ?? 0;
    const max = player.getDynamicProperty("mana_max") ?? CONFIG.mana.max_base;
    if (current === max) return;
    addMana(player, 1);
}

function setMana(player, previous, value, max) {
    const current = Math.max(0, Math.min(Math.round(value * 100) / 100, max));
    if (current === previous) return;
    player.setDynamicProperty("mana_current", current);
    const filled = max > 0 ? Math.floor(current / max * 10) : 0;
    const bar = CONFIG.mana.symbol_full.repeat(filled) + CONFIG.mana.symbol_empty.repeat(10 - filled);
    if(!noticeVisible()) player.onScreenDisplay.setActionBar({rawtext:[{translate:"eb.mana"},{text:` ${bar} §f(${current}/${max})`}]});
}

export function addMana(player, amount) {
    const current = player.getDynamicProperty("mana_current") ?? 0;
    const max = player.getDynamicProperty("mana_max") ?? CONFIG.mana.max_base;
    setMana(player, current, current + amount, max);
}

// Antes do dano a API restringe escrita. Reserve agora para que dois golpes
// no mesmo tick não gastem o mesmo saldo. Efetive a cobrança no próximo tick.
const reserved = new Map();
export function reserveDefense(player, pieces) {
    const held = reserved.get(player.id) ?? 0;
    const available = (player.getDynamicProperty("mana_current") ?? 0) - held;
    const paid = Math.max(0, Math.min(pieces, Math.floor(available / 5)));
    if (!paid) return 0;
    const id = player.id;
    reserved.set(id, held + paid * 5);
    if (!held) system.run(() => {
        const cost = reserved.get(id);
        reserved.delete(id);
        if (player.isValid && cost) addMana(player, -cost);
    });
    return paid;
}

export function consumeMana(player, amount) {
    const current = player.getDynamicProperty("mana_current") ?? 0;
    if (amount < 0 || current - (reserved.get(player.id) ?? 0) < amount) return false;
    const max = player.getDynamicProperty("mana_max") ?? CONFIG.mana.max_base;
    setMana(player, current, current - amount, max);
    return true;
}
