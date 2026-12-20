import { world, system } from "@minecraft/server";
import { CONFIG } from "../config.js";

export const flying = new Map();

// Loop de Regeneração e UI
system.runInterval(() => {
    for (const player of world.getPlayers()) {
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
    const helmet = player.getComponent("equippable")?.getEquipment("Head");
    const regen = helmet?.getLore()?.includes(CONFIG.runes.sorcerer.name) ? 2 : 1;
    addMana(player, regen);
}

function setMana(player, previous, value, max) {
    const current = Math.max(0, Math.min(Math.round(value * 100) / 100, max));
    if (current === previous) return;
    player.setDynamicProperty("mana_current", current);
    const filled = max > 0 ? Math.floor(current / max * 10) : 0;
    const bar = CONFIG.mana.symbol_full.repeat(filled) + CONFIG.mana.symbol_empty.repeat(10 - filled);
    player.onScreenDisplay.setActionBar(`§bMana: ${bar} §f(${current}/${max})`);
}

export function addMana(player, amount) {
    const current = player.getDynamicProperty("mana_current") ?? 0;
    const max = player.getDynamicProperty("mana_max") ?? CONFIG.mana.max_base;
    setMana(player, current, current + amount, max);
}

export function consumeMana(player, amount) {
    const current = player.getDynamicProperty("mana_current") ?? 0;
    if (amount < 0 || current < amount) return false;
    const max = player.getDynamicProperty("mana_max") ?? CONFIG.mana.max_base;
    setMana(player, current, current - amount, max);
    return true;
}
