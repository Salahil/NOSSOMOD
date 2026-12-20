import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { CONFIG, getRuneById } from "../../config.js";
import { HELL_CORE_ID } from "../../lib/hell_core.js";
import { safeGetBlock } from "../../lib/blocks.js";
import { icon, label, inventoryButtons, counts, inputButton, stillHeld, GRID_SIZE } from "../../lib/station_inventory.js";

const RUNIC_ANVIL = "enormousbedrock:runic_anvil";
const ANVILS = new Set(["minecraft:anvil", "minecraft:chipped_anvil", "minecraft:damaged_anvil"]);

export function awakenAnvil(block) {
    if (ANVILS.has(block.typeId)) block.setType(RUNIC_ANVIL);
}

function isGear(item) {
    if (!item || item.amount !== 1) return false;
    return item.hasComponent("minecraft:durability") || item.hasComponent("minecraft:wearable") ||
        item.hasComponent("minecraft:digger");
}

// Só ofereça combinações que têm efeito em combat, mana ou passive.
const { warrior, immortal, noble, tinker, sorcerer, guardian, emperor } = CONFIG.runes;
const matches = {
    helmet: [warrior, immortal, tinker, sorcerer],
    chestplate: [warrior, immortal, noble],
    leggings: [warrior, immortal, guardian],
    boots: [warrior, immortal, noble, tinker, emperor],
    elytra: [sorcerer],
    hand: [warrior, tinker]
};

function gearType(item) {
    if (!isGear(item)) return;
    if (item.typeId === "minecraft:elytra") return "elytra";
    // Armaduras de outros packs podem usar nomes próprios.
    const slots = item.getComponent?.("minecraft:enchantable")?.slots ?? [];
    if (slots.includes("ArmorHead")) return "helmet";
    if (slots.includes("ArmorTorso")) return "chestplate";
    if (slots.includes("ArmorLegs")) return "leggings";
    if (slots.includes("ArmorFeet")) return "boots";
    if (slots.some(slot => ["Sword", "Axe", "Pickaxe", "Hoe", "Shovel", "Spear"].includes(slot))) return "hand";
    const name = item.typeId.split(":")[1];
    const slot = name.match(/(?:^|_)(helmet|chestplate|leggings|boots)$/)?.[1];
    if (slot) return slot;
    if (/(?:^|_)(sword|axe|hoe|shovel|pickaxe|mace|trident|spear|dagger|hammer|scythe)$/.test(name)
        || item.hasComponent("minecraft:digger")) return "hand";
}

function compatible(item, rune) {
    const type = gearType(item);
    return type && matches[type].includes(rune) && !item.getLore().includes(rune.name);
}

const busy = new Set();

function canUse(player, block) {
    if (!player.isValid || !block.isValid || block.typeId !== RUNIC_ANVIL ||
        player.dimension.id !== block.dimension.id) return false;
    const { x, y, z } = block.location;
    const p = player.location;
    return Math.hypot(p.x - x - 0.5, p.y - y - 0.5, p.z - z - 0.5) <= 6 &&
        safeGetBlock(block.dimension, x, y - 1, z)?.typeId === HELL_CORE_ID;
}

async function showAnvil(player, block) {
    if (!canUse(player, block)) return;
    const bag = player.getComponent("minecraft:inventory")?.container;
    if (!bag) return;
    const held = player.selectedSlotIndex;
    let slot, gear, index, rune, pending;
    while (true) {
        if (!stillHeld(bag, pending)) return;
        const ingredient = index === undefined ? undefined : bag.getItem(index);
        if (rune && ingredient?.typeId !== rune.id) return;
        if (gear && (bag.getItem(slot)?.typeId !== gear.typeId || bag.getItem(slot)?.nameTag !== gear.nameTag)) return;
        const valid = gear && rune && compatible(gear, rune);
        const form = new ActionFormData().title("§8Bigorna Rúnica").body(gear ? label(gear) : "");
        const cells = inventoryButtons(form, bag, [slot, index, pending?.index]);
        inputButton(form, gear, pending, 36);
        inputButton(form, ingredient, pending, 37);
        form.button(valid ? rune.name : "", valid ? icon(gear) : "").button("").button("");
        counts(form, cells);
        const reply = await form.show(player);
        if (reply.canceled || reply.selection === undefined || !canUse(player, block) ||
            player.selectedSlotIndex !== held) return;
        const selected = reply.selection;
        if (pending) {
            if (selected === pending.target) {
                if (selected === 36) {
                    slot = pending.index;
                    gear = pending.item;
                } else {
                    index = pending.index;
                    rune = getRuneById(pending.item.typeId);
                }
                pending = undefined;
            } else if (selected < GRID_SIZE) pending = undefined;
            continue;
        }
        if (selected === 38 && valid) break;
        if (selected === 36) gear = slot = undefined;
        else if (selected === 37) rune = index = undefined;
        else {
            const cell = cells[selected];
            if (!cell?.item) continue;
            if (gearType(cell.item) && !gear) pending = { ...cell, target: 36 };
            else if (!rune && getRuneById(cell.item.typeId)) pending = { ...cell, target: 37 };
        }
    }
    const current = bag.getItem(slot);
    const ingredient = bag.getItem(index);
    if (!isGear(current) || current.typeId !== gear.typeId || current.nameTag !== gear.nameTag ||
        ingredient?.typeId !== rune.id || !compatible(current, rune)) return;
    const result = current.clone();
    result.setLore([...current.getLore(), rune.name]);
    const rest = ingredient.amount > 1 ? ingredient.clone() : undefined;
    if (rest) rest.amount--;
    bag.setItem(slot, result);
    try {
        bag.setItem(index, rest);
    } catch (err) {
        bag.setItem(slot, current);
        throw err;
    }
    block.dimension.playSound("block.anvil.use", block.location);
    player.onScreenDisplay.setActionBar("§aInfusão concluída! " + rune.name);
}

function interact({ player = undefined, block }) {
    if (!player || player.isSneaking || busy.has(player.id)) return;
    const id = player.id;
    busy.add(id);
    system.run(() => {
        showAnvil(player, block).catch(err => {
            if (player.isValid) console.warn("[Bigorna] " + err);
        }).finally(() => busy.delete(id));
    });
}

// Intercepta o uso antes de o jogo equipar a elytra ou armadura na mão.
world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    if (event.block.typeId !== RUNIC_ANVIL || event.player.isSneaking || event.cancel) return;
    event.cancel = true;
    if (event.isFirstEvent) interact(event);
});

function infuse(dim, loc) {
    const items = dim.getEntities({ type: "minecraft:item", location: loc, maxDistance: 1.2 })
        .filter(e => Math.abs(e.location.x - loc.x) <= 0.55 && Math.abs(e.location.z - loc.z) <= 0.55 &&
            e.location.y >= loc.y - 0.15)
        .map(entity => ({ entity, stack: entity.getComponent("minecraft:item")?.itemStack }));
    for (const rune of items) {
        const def = getRuneById(rune.stack?.typeId);
        if (!def) continue;
        for (const gear of items) {
            if (gear === rune || !compatible(gear.stack, def)) continue;
            const lore = gear.stack.getLore();
            const result = gear.stack.clone();
            result.setLore([...lore, def.name]);
            const created = [];
            try {
                created.push(dim.spawnItem(result, loc));
                if (rune.stack.amount > 1) {
                    const rest = rune.stack.clone();
                    rest.amount--;
                    created.push(dim.spawnItem(rest, loc));
                }
                gear.entity.remove();
                try {
                    rune.entity.remove();
                } catch (err) {
                    dim.spawnItem(gear.stack, loc);
                    throw err;
                }
            } catch (err) {
                for (const drop of created) drop.remove();
                throw err;
            }
            dim.playSound("block.anvil.use", loc);
            return;
        }
    }
}

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:anvil_tick", {
        onPlayerInteract: interact,
        onTick({ block, dimension }) {
            const { x, y, z } = block.location;
            const below = safeGetBlock(dimension, x, y - 1, z);
            if (!below) return;
            if (below.typeId !== HELL_CORE_ID) {
                block.setType("minecraft:anvil");
                return;
            }
            const loc = { x: x + 0.5, y: y + 1, z: z + 0.5 };
            infuse(dimension, loc);
            dimension.spawnParticle("enormousbedrock:soul", loc);
        }
    });
});
