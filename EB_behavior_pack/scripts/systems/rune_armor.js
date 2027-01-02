import { world, system, EquipmentSlot } from "@minecraft/server";
import { CONFIG } from "../config.js";
import { equipped, hasRune } from "../lib/rune_rules.js";
import { status, wear } from "../lib/rune_actions.js";

const R = CONFIG.runes, B = CONFIG.runeBalance;
const deathKey = "eb_devil_return";
const pending = new Map();
const helmetUsers = new Set();

function health(player, armor) {
    const hearts = armor.reduce((n, item) => n + Number(hasRune(item, R.guardian)) +
        2 * Number(hasRune(item, R.immortal)), 0);
    let boost = player.getEffect("health_boost");
    const own = player.getDynamicProperty("eb_heart_bonus");
    if (hearts !== (own ?? 0)) {
        if (boost && own && hearts < own && Math.ceil(hearts / 2) !== Math.ceil(own / 2) &&
            boost.amplifier === Math.ceil(own / 2) - 1 && boost.duration >= 0 && boost.duration <= 200) {
            player.removeEffect("health_boost");
            boost = undefined;
        }
        player.setDynamicProperty("eb_heart_bonus", hearts || undefined);
    }
    if (!hearts) return;
    // O efeito vanilla cresce em pares de corações.
    const level = Math.ceil(hearts / 2) - 1;
    if (!boost || boost.amplifier < level || (boost.amplifier === level && boost.duration >= 0 && boost.duration <= 100))
        status(player, "health_boost", 200, level);
    const hp = player.getComponent("health");
    const limit = 20 + 2 * hearts;
    if (hp && hp.currentValue > limit && hp.effectiveMax === limit + 2)
        hp.setCurrentValue(limit);
}

let elapsed = 0;
// Renove só na segunda metade da janela, sem encurtar efeitos externos.
function sustain(player, id, amplifier = 0, duration = 200) {
    const old = player.getEffect(id);
    if (!old || old.amplifier < amplifier || (old.amplifier === amplifier &&
        old.duration >= 0 && old.duration <= duration - 100)) status(player,id,duration,amplifier);
}
function armorTick(player) {
    const head = equipped(player, "Head");
    const chest = equipped(player, "Chest");
    health(player, [head, chest, equipped(player, "Legs"), equipped(player, "Feet")]);
    for (const slot of ["Offhand", "Mainhand"]) {
        const shield = equipped(player, slot);
        if (shield?.typeId !== "minecraft:shield") continue;
        if (player.isSneaking) {
            if (hasRune(shield, R.guardian)) sustain(player, "speed");
            if (hasRune(shield, R.immortal)) sustain(player, "regeneration");
        }
        if (hasRune(shield, R.tinker) && elapsed % B.shieldRepairTicks === 0)
            wear(player, slot, -1, shield);
    }
    if (hasRune(head, R.devil)) {
        helmetUsers.add(player.id);
        sustain(player, "night_vision", 0, 320);
        sustain(player, "water_breathing");
        sustain(player, "strength", B.couragePower);
        if (elapsed % B.helmetWearTicks === 0) wear(player, "Head", 1, head);
    }
    if (!hasRune(head, R.devil) && helmetUsers.delete(player.id)) {
        const vision = player.getEffect("night_vision");
        if (vision?.amplifier === 0 && vision.duration <= 320) player.removeEffect("night_vision");
    }
    if (hasRune(head, R.emperor)) {
        const origin = player.location;
        for (const mob of player.dimension.getEntities({location:origin, maxDistance:8, families:["undead"], closest:16})) {
            const x = mob.location.x - origin.x, z = mob.location.z - origin.z;
            const d = Math.hypot(x,z) || 1;
            mob.applyImpulse({x:x/d*0.45, y:0.08, z:z/d*0.45});
        }
    }
}

system.runInterval(() => {
    elapsed += 5;
    for (const player of world.getPlayers()) if (player.isValid) armorTick(player);
}, 5);

// Antes da morte o slot ainda existe. Só a morte confirmada autoriza o retorno.
world.beforeEvents.entityHurt.subscribe(({ hurtEntity: p, cancel }) => {
    if (p.typeId !== "minecraft:player" || cancel) return;
    const chest = equipped(p, "Chest");
    if (!hasRune(chest, R.devil)) {
        pending.delete(p.id);
        return;
    }
    pending.set(p.id, { token:chest.getDynamicProperty("eb_chest_id"), tick:system.currentTick, location:p.location, dimension:p.dimension.id });
});
world.afterEvents.playerLeave.subscribe(({playerId}) => { pending.delete(playerId); helmetUsers.delete(playerId); });
world.afterEvents.entityDie.subscribe(({deadEntity:p}) => {
    const record = pending.get(p.id);
    pending.delete(p.id);
    if (record && record.dimension!=="enormousbedrock:blood_moon" && p.isValid && system.currentTick - record.tick <= 1)
        p.setDynamicProperty(deathKey, JSON.stringify(record));
});
world.afterEvents.playerSpawn.subscribe(({player}) => {
    const raw = player.getDynamicProperty(deathKey);
    if (!raw) return;
    player.setDynamicProperty(deathKey, undefined);
    const { location, dimension, token } = JSON.parse(String(raw));
    const eq = player.getComponent("equippable");
    const inventory = player.getComponent("inventory").container;
    const previous = equipped(player, "Chest");
    let item = previous, index = -1;
    // Reutilize a peça retida pelo jogo, inclusive com keepInventory.
    while (!hasRune(item, R.devil) || item.getDynamicProperty("eb_chest_id") !== token) {
        if (++index >= inventory.size) return;
        item = inventory.getItem(index);
    }
    const durability = item.getComponent("minecraft:durability");
    if (!durability) return;
    durability.damage = durability.maxDurability - 1;
    if (!eq.setEquipment(EquipmentSlot.Chest, item)) return;
    if (index >= 0) inventory.setItem(index, previous);
    player.teleport(location, {dimension:world.getDimension(dimension)});
});
