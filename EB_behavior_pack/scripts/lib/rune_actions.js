import { ItemStack, GameMode, system } from "@minecraft/server";
import { CONFIG } from "../config.js";
import { equipped } from "./rune_rules.js";

const B = CONFIG.runeBalance;

export function family(entity, type) {
    return entity?.isValid && entity.getComponent("minecraft:type_family")?.hasTypeFamily(type);
}

export function living(entity) {
    return entity?.isValid && entity.typeId !== "minecraft:armor_stand" && !!entity.getComponent("health");
}

export function status(entity, effect, ticks, amplifier = 0) {
    entity.addEffect(effect, ticks, { amplifier, showParticles: false });
}

export function wear(player, slot, amount, expected) {
    if (player.getGameMode() === GameMode.Creative && amount > 0) return;
    const item = equipped(player, slot);
    if (!item || item.typeId !== expected.typeId || item.nameTag !== expected.nameTag ||
        item.getLore().join("\n") !== expected.getLore().join("\n")) return;
    const part = item.getComponent("minecraft:durability");
    if (!part || (amount < 0 && part.damage === 0)) return;
    const broken = part.damage + amount >= part.maxDurability;
    if (!broken) part.damage = Math.max(0, part.damage + amount);
    player.getComponent("equippable").setEquipment(slot, broken ? undefined : item);
}

export function bonusDrop(dim, location) {
    if (Math.random() >= B.devilChance) return;
    const id = B.bonusLoot[Math.floor(Math.random() * B.bonusLoot.length)];
    dim.spawnItem(new ItemStack("minecraft:" + id, 1), location);
}

export const weakened = new Map();
export function weaken(mob) {
    weakened.set(mob.id, system.currentTick + B.weaknessTicks);
    status(mob, "weakness", B.weaknessTicks, 9);
}

