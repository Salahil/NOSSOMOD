import { defineStatus } from "../lib/status_effects.js";
import { world, system, EntityDamageCause } from "@minecraft/server";
import { CONFIG } from "../config.js";
import { equipped, gearType, hasRune } from "../lib/rune_rules.js";
import { weaken, weakened, family, living, status, wear, bonusDrop } from "../lib/rune_actions.js";
import { consumeMana, reserveDefense } from "./mana.js";
import { blockCategory, isCreative } from "../lib/durability.js";
import { weaponFor, markImpact } from "./rune_projectiles.js";

const R = CONFIG.runes, B = CONFIG.runeBalance;
const courage = defineStatus("enormousbedrock:coragem","eb.courage",{actionBar:false});
const brave = courage.states;

world.afterEvents.itemCompleteUse.subscribe(({source,itemStack})=>{
    if(itemStack.typeId!=="enormousbedrock:alcohol") return;
    status(source,"nausea",160);
    status(source,"slowness",160);
    courage.apply(source,"alcohol",1200);
    status(source,"strength",1200,B.couragePower);
});

world.beforeEvents.entityHurt.subscribe(event => {
    if (event.cancel || event.damage <= 0) return;
    const { hurtEntity: victim, damageSource: source } = event;
    const attacker = source.damagingEntity;
    if (attacker && (weakened.get(attacker.id) ?? 0) > system.currentTick) {
        event.cancel = true;
        return;
    }
    if (victim.typeId !== "minecraft:player") return;
    if (family(attacker, "undead") && hasRune(equipped(victim, "Head"), R.emperor)) {
        event.cancel = true;
        return;
    }
    const count = ["Head","Chest","Legs","Feet"].filter(s => hasRune(equipped(victim, s), R.warrior)).length;
    if (count) event.damage /= 2 ** reserveDefense(victim, count);
});

world.afterEvents.entityHurt.subscribe(({ hurtEntity: victim, damageSource: source }) => {
    if (!victim.isValid) return;
    if (source.damagingProjectile) markImpact(source.damagingProjectile, victim);
    if (victim.typeId === "minecraft:player" &&
        ["Legs", "Feet"].some(slot => hasRune(equipped(victim, slot), R.noble))) {
        status(victim, "speed", B.speedTicks, 1);
    }
});

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: player, hitEntity: target }) => {
    if (player.typeId !== "minecraft:player") return;
    const weapon = equipped(player, "Mainhand");
    if (hasRune(weapon, R.devil)) wear(player, "Mainhand", B.extraWear, weapon);
    if (!living(target)) return;
    if (hasRune(weapon, R.warrior) && target.typeId !== "minecraft:player") {
        const hp = player.getComponent("health");
        if (hp && hp.currentValue < hp.effectiveMax && consumeMana(player, 1)) {
            hp.setCurrentValue(Math.min(hp.currentValue + 1, hp.effectiveMax));
        }
    }
    if (hasRune(weapon, R.guardian)) status(target, "slowness", B.immobilizeTicks, 9);
    if (hasRune(weapon, R.noble)) weaken(target);
});

world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
    weakened.delete(deadEntity.id);
    courage.clear(deadEntity);
    const killer = damageSource.damagingEntity;
    if (killer?.typeId !== "minecraft:player" || !killer.isValid || deadEntity.typeId === "minecraft:player") return;
    const weapon = damageSource.damagingProjectile ? weaponFor(damageSource.damagingProjectile) :
        damageSource.cause === "entityAttack" ? equipped(killer, "Mainhand") : undefined;
    if (!weapon || isCreative(killer)) return;
    if (hasRune(weapon, R.sorcerer)) /** @type {import("@minecraft/server").Player} */ (killer).addExperience(B.bonusXP);
    if (hasRune(weapon, R.devil) && world.gameRules.doMobLoot !== false && deadEntity.isValid) {
        bonusDrop(deadEntity.dimension, deadEntity.location);
    }
});

function ideal(block, kind) {
    const id = block.type.id;
    if (block.hasTag?.("minecraft:is_" + kind + "_item_destructible")) return true;
    const category = blockCategory(id);
    if (kind === "pickaxe") return category === "stone" || /:(stone|deepslate|basalt|blackstone|end_stone|bricks|iron_bars|copper_block)$/.test(id);
    if (kind === "hoe") return category === "plant" || /:(hay_block|sponge|wet_sponge|sculk.*|.*wart_block|shroomlight|target)$/.test(id);
    if (kind === "axe") return category === "wood";
    if (kind === "shovel") return category === "dirt" || category === "sand";
    return (kind === "sword" || kind === "shears") && (id === "minecraft:web" || category === "plant");
}

// Inscrito após o desgaste normal. Use o item anterior inclusive no último uso.
world.afterEvents.playerBreakBlock.subscribe(({player, block, brokenBlockPermutation: old, itemStackBeforeBreak: tool}) => {
    if (!tool || isCreative(player)) return;
    const devil = hasRune(tool, R.devil);
    if (devil) wear(player, "Mainhand", B.extraWear, tool);
    if ((!devil && !hasRune(tool, R.emperor)) || !world.gameRules.doTileDrops || !ideal(old, gearType(tool))) return;
    const pos = block.center();
    if (devil) bonusDrop(block.dimension, pos);
    else {
        const drops = world.getLootTableManager().generateLootFromBlockPermutation(old, tool) ?? [];
        for (const stack of drops) block.dimension.spawnItem(stack, pos);
    }
});

world.beforeEvents.playerInteractWithEntity.subscribe(event => {
    if (event.cancel || !hasRune(event.itemStack, R.emperor) || gearType(event.itemStack) !== "sword") return;
    const { player, target } = event;
    if (!living(target)) return;
    event.cancel = true;
    system.run(() => {
        if (!player.isValid || !living(target)) return;
        const held = equipped(player, "Mainhand");
        if (gearType(held) !== "sword" || !hasRune(held, R.emperor)) return;
        courage.apply(target,"emperor",B.courageTicks);
        status(target, "strength", B.courageTicks, B.couragePower);
    });
});

// A API estável não expõe a troca de alvo da IA. Simule perseguição e ataque.
system.runInterval(() => {
    for (const [id, until] of weakened) if (until <= system.currentTick) weakened.delete(id);
    for (const [id,state] of brave) {
        if (courage.expire(state)) continue;
        const target = state.entity;
        if (target.typeId === "minecraft:player") continue;
        const mob = target.dimension.getEntities({location:target.location, maxDistance:12,
            families:["monster"], closest:2}).find(e => e.id !== id && !brave.has(e.id));
        if (!mob) continue;
        const dx = mob.location.x - target.location.x, dz = mob.location.z - target.location.z;
        const distance = Math.hypot(dx, dz);
        if (Math.hypot(distance, mob.location.y - target.location.y) <= 2.5) {
            mob.applyDamage(10, {cause:EntityDamageCause.entityAttack, damagingEntity:target});
        } else if (distance > 0) target.applyImpulse({x:dx/distance*0.45, y:0.15, z:dz/distance*0.45});
    }
}, 10);
