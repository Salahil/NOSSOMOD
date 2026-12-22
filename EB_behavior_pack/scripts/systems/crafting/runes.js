import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { getRuneById } from "../../config.js";
import { HELL_CORE_ID } from "../../lib/hell_core.js";
import { safeGetBlock } from "../../lib/blocks.js";
import { icon, gearName, inventory, stationSelection } from "../../lib/station_inventory.js";

import { compatible, gearType, runeEffect, tierOf } from "../../lib/rune_rules.js";

const RUNIC_ANVIL = "enormousbedrock:runic_anvil";
const ANVILS = new Set(["minecraft:anvil", "minecraft:chipped_anvil", "minecraft:damaged_anvil"]);

export function awakenAnvil(block) {
    if (ANVILS.has(block.typeId)) block.setType(RUNIC_ANVIL);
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
    let held = player.selectedSlotIndex;
    let slot = held, gear, index, rune;
    while (true) {
        const items = inventory(bag);
        const equipment = items.filter(entry => gearType(entry.item));
        const selected = equipment.find(entry => entry.slot === slot) ?? equipment[0];
        gear = selected?.item;
        slot = selected?.slot;
        const runes = items.filter(entry => {
            const candidate = getRuneById(entry.item.typeId);
            return candidate && compatible(gear, candidate);
        });
        const material = runes.find(entry => entry.slot === index) ?? runes[0];
        index = material?.slot;
        rune = getRuneById(material?.item.typeId);
        const ready = gear && rune;
        const form = new ActionFormData().title("§0EB:A");
        form.button(gear ? { rawtext: [gearName(gear), { text: " §7#" + (slot + 1) }] } :
            { translate: "eb.no_gear" }, icon(gear));
        form.button(rune ? { rawtext: [{text:["", "I ", "II ", "III "][tierOf(rune)]}, {translate:"eb.rune." + rune.id.split(":")[1]}] } : { translate: "eb.no_match" }, icon(material?.item));
        form.button(ready ? {translate:runeEffect(gearType(gear), rune)} :
            gear ? { translate: "eb.compatible" } : { translate: "eb.bring" });
        form.button("", icon(gear)).button("", icon(material?.item));
        form.button(ready ? { translate: "eb.infuse" } : { translate: "eb.need" });
        form.button("", ready ? icon(gear) : "");
        form.button(ready ? { translate: "eb.cost" } : { translate: "eb.disabled" });
        form.button({rawtext:[{translate:"eb.gear"},{text:"  "+equipment.length+"     "},{translate:"eb.runes"},{text:"  "+runes.length}]});
        form.button("X");
        const action = stationSelection(await form.show(player));
        if (action === undefined || !canUse(player, block)) return;
        if (player.selectedSlotIndex !== held) {
            held = slot = player.selectedSlotIndex;
            index = undefined;
            continue;
        }
        if (action === 0 && equipment.length) {
            slot = equipment[(equipment.indexOf(selected) + 1) % equipment.length].slot;
            index = undefined;
        } else if (action === 1 && runes.length) {
            index = runes[(runes.indexOf(material) + 1) % runes.length].slot;
        } else if (action === 5 && ready) {
            applyInfusion(player, block, bag, slot, gear, index, rune);
        }
    }
}

function infuseItem(item, rune) {
    const result = item.clone();
    const inscription = {translate:"eb.lore." + rune.id.split(":")[1]};
    result.setLore([...(item.getRawLore?.() ?? item.getLore()), inscription]);
    if (gearType(result) === "chestplate" && rune.id === "enormousbedrock:devil_rune") {
        result.keepOnDeath = true;
        result.setDynamicProperty("eb_chest_id", system.currentTick + "-" + Math.random());
    }
    return result;
}

function applyInfusion(player, block, bag, slot, gear, index, rune) {
    const current = bag.getItem(slot);
    const ingredient = bag.getItem(index);
    if (!gearType(current) || current.typeId !== gear.typeId || current.nameTag !== gear.nameTag ||
        ingredient?.typeId !== rune.id || gearType(current) !== gearType(gear) || !compatible(current, rune)) return;
    const result = infuseItem(current, rune);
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
    player.onScreenDisplay.setActionBar({rawtext:[{translate:"eb.success"},{text:" "},{translate:"eb.lore."+rune.id.split(":")[1]}]});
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
            const result = infuseItem(gear.stack, def);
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
