import { world, system, EntityDamageCause } from "@minecraft/server";
import { CONFIG } from "../config.js";
import { equipped, hasRune, gearType } from "../lib/rune_rules.js";
import { family, living, weaken, wear } from "../lib/rune_actions.js";
import { consumeMana } from "./mana.js";

const R = CONFIG.runes, B = CONFIG.runeBalance;
const shots = new Map(), arrows = new Map();
const ranged = item => ["bow", "crossbow"].includes(gearType(item));

function ammo(player) {
    const off = equipped(player, "Offhand");
    if (off?.typeId === "minecraft:arrow") return { slot:-1, item:off };
    const bag = player.getComponent("inventory").container;
    for (let slot = 0; slot < bag.size; ++slot) {
        const item = bag.getItem(slot);
        if (item?.typeId === "minecraft:arrow") return { slot, item };
    }
}

// Memorize antes do consumo. Uma rajada de besta paga só uma vez.
world.afterEvents.itemStartUse.subscribe(({source, itemStack}) => {
    if (!ranged(itemStack) && gearType(itemStack) !== "trident") return;
    shots.set(source.id, { weapon:itemStack, ammo:ranged(itemStack) ? ammo(source) : undefined, tick:system.currentTick });
});
world.afterEvents.itemCompleteUse.subscribe(({source, itemStack}) => {
    const shot = shots.get(source.id);
    if (shot && gearType(itemStack) === "crossbow") shot.loaded = true;
});
world.afterEvents.playerLeave.subscribe(({playerId}) => shots.delete(playerId));

function refund(player, {slot, item}) {
    const bag = player.getComponent("inventory").container;
    const current = slot < 0 ? equipped(player, "Offhand") : bag.getItem(slot);
    if (!current) {
        if (slot < 0) player.getComponent("equippable").setEquipment("Offhand", item);
        else bag.setItem(slot, item);
        return;
    }
    // Infinidade e criativo podem deixar a flecha original no inventário.
    const same = stack => stack?.typeId === item.typeId && stack.nameTag === item.nameTag &&
        stack.getLore().join("\n") === item.getLore().join("\n");
    if (same(equipped(player, "Offhand"))) return;
    for (let i = 0; i < bag.size; i++) if (same(bag.getItem(i))) return;
    const rest = bag.addItem(item);
    if (rest) player.dimension.spawnItem(rest, player.location);
}

export function weaponFor(projectile) {
    return arrows.get(projectile.id)?.weapon;
}
export function reused(projectile) {
    return arrows.get(projectile.id)?.reuse;
}

function track(entity, retry = true) {
    if (!entity.isValid || !(entity.typeId === "minecraft:arrow" || entity.typeId === "minecraft:thrown_trident")) return;
    const component = entity.getComponent("minecraft:projectile");
    const player = component?.owner;
    if (!player && retry) {
        system.run(() => track(entity, false));
        return;
    }
    if (player?.typeId !== "minecraft:player" || !player.isValid) return;
    let shot = shots.get(player.id);
    const hand = equipped(player, "Mainhand");
    if (!shot || (shot.fired !== undefined && shot.fired !== system.currentTick) ||
        (hand && hand.typeId !== shot.weapon.typeId)) {
        if (!ranged(hand)) return;
        shot = { weapon:hand, tick:system.currentTick };
        shots.set(player.id, shot);
    }
    const { weapon } = shot;
    if ((gearType(weapon) === "trident") !== (entity.typeId === "minecraft:thrown_trident")) return;
    if (shot.fired === undefined) {
        shot.fired = system.currentTick;
        shot.reuse = hasRune(shot.ammo?.item, R.tinker);
        if (shot.reuse) {
            shot.denied = !consumeMana(player, 1);
            system.run(() => { if (player.isValid) refund(player, shot.ammo); });
        }
        if (hasRune(weapon, R.devil)) wear(player, "Mainhand", B.extraWear, weapon);
    }
    if (shot.denied) {
        entity.remove();
        return;
    }
    if (!weapon.getDynamicProperty?.("enormousbedrock:temper") && !shot.reuse && !hasRune(shot.ammo?.item, R.immortal) &&
        ![R.tinker,R.noble,R.sorcerer,R.devil,R.emperor].some(rune => hasRune(weapon, rune))) return;
    arrows.set(entity.id, { ...shot, player, hit:false });
    if (hasRune(weapon, R.emperor)) {
        const {x,y,z} = player.getViewDirection();
        component.shoot({x:3*x,y:3*y,z:3*z});
    }
}
world.afterEvents.entitySpawn.subscribe(({entity}) => track(entity));

export function markImpact(projectile, target) {
    const shot = arrows.get(projectile.id);
    if (!shot || shot.hit || !living(target)) return;
    shot.hit = true;
    const { player, weapon, ammo } = shot;
    if (!player.isValid) return;
    const dim = target.dimension, location = target.location;
    if (hasRune(weapon, R.noble)) weaken(target);
    if (hasRune(weapon, R.tinker)) {
        dim.spawnParticle("minecraft:huge_explosion_emitter", location);
        dim.playSound("random.explode", location);
        for (const mob of dim.getEntities({location, maxDistance:B.explosionRadius})) {
            if (mob.id !== player.id && living(mob)) {
                mob.applyDamage(B.explosionDamage, {cause:EntityDamageCause.entityExplosion, damagingEntity:player});
            }
        }
    }
    if (hasRune(ammo?.item, R.immortal) && family(target, "undead")) {
        if (consumeMana(player, 10) && Math.random() < B.executeChance && target.isValid) target.kill();
    }
}
world.afterEvents.projectileHitEntity.subscribe(event => {
    markImpact(event.projectile, event.getEntityHit().entity);
});
world.afterEvents.projectileHitBlock.subscribe(({projectile}) => {
    const remove = reused(projectile);
    arrows.delete(projectile.id);
    if (remove && projectile.isValid) projectile.remove();
});
system.runInterval(() => {
    for (const [id, shot] of shots) {
        if (shot.fired !== undefined || (!shot.loaded && system.currentTick - shot.tick > 1200)) shots.delete(id);
    }
    for (const [id, shot] of arrows) if (system.currentTick - shot.fired > 1200) arrows.delete(id);
}, 100);
