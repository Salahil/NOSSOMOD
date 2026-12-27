import { BlockPermutation, EntityDamageCause, GameMode, ItemStack, system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";

const toggles = new Map();
for (const id of ["enormousbedrock:smokeless_campfire","enormousbedrock:smokeless_soul_campfire"]) {
    toggles.set(id,id + "_off");
    toggles.set(id + "_off",id);
}

// A caixa de colisão das quatro fogueiras tem 7/16 de bloco de altura.
system.runInterval(() => {
    for (const player of world.getPlayers()) {
        const {x,y,z} = player.location;
        if (Math.abs(y - Math.floor(y) - 7/16) > 0.01) continue;
        const block = safeGetBlock(player.dimension,x,y,z);
        if (block && toggles.has(block.typeId) && !block.typeId.endsWith("_off")) {
            player.applyDamage(1,{cause:EntityDamageCause.fire});
        }
    }
},10);

// Toque Suave pode soltar o próprio bloco oculto em vez de consultar a tabela.
world.afterEvents.entitySpawn.subscribe(({entity}) => {
    if (!entity.isValid || entity.typeId !== "minecraft:item") return;
    const stack = entity.getComponent("minecraft:item")?.itemStack;
    if (!stack || !toggles.has(stack.typeId)) return;
    const id = stack.typeId.includes("soul_") ? "minecraft:soul_campfire" : "minecraft:campfire";
    const drop = entity.dimension.spawnItem(new ItemStack(id,stack.amount),entity.location);
    try { entity.remove(); }
    catch (error) { drop.remove(); throw error; }
});

const oil = "enormousbedrock:oil";

export function oilTarget(id) {
    if (id === "minecraft:campfire") return "enormousbedrock:smokeless_campfire";
    if (id === "minecraft:soul_campfire") return "enormousbedrock:smokeless_soul_campfire";
    if (id === "minecraft:copper_block") return "minecraft:waxed_copper";
    if (!id.startsWith("minecraft:") || !id.includes("copper") || id.startsWith("minecraft:waxed_")) return;
    if (id.endsWith("_ore") || id === "minecraft:raw_copper_block" || id === "minecraft:copper_torch") return;
    return id.replace("minecraft:", "minecraft:waxed_");
}

function prepare(block, target) {
    const states = block.permutation.getAllStates();
    const fire = target.endsWith("campfire");
    const blocks = [block];
    if (target.endsWith("_door")) {
        const other = states.upper_block_bit ? block.below() : block.above();
        if (other?.typeId !== block.typeId) return;
        blocks.push(other);
    }
    const inventory = block.getComponent("minecraft:inventory")?.container;
    if (inventory && inventory.emptySlotsCount !== inventory.size) return;
    if (target.endsWith("_chest") && (!inventory || inventory.size !== 27)) return;
    if (fire && (states.extinguished || block.isWaterlogged)) return;
    return blocks.map(part => ({
        part, before:part.permutation,
        after:BlockPermutation.resolve(target,fire ?
            {"minecraft:cardinal_direction":states["minecraft:cardinal_direction"]} :
            part.permutation.getAllStates())
    }));
}

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const itemId = event.itemStack?.typeId;
    if (event.cancel || !itemId) return;
    const {block,player} = event;
    const {dimension,location:{x,y,z},typeId} = block;
    const toggle = toggles.get(typeId);
    if (toggle) {
        const ignite = itemId === "minecraft:flint_and_steel";
        if (!ignite && !itemId.endsWith("_shovel")) return;
        event.cancel = true;
        if (ignite !== typeId.endsWith("_off")) return;
    } else if (itemId !== oil) return;
    const target = toggle ?? oilTarget(typeId);
    if (!target) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    const slot = player.selectedSlotIndex;
    system.run(() => {
        if (!player.isValid || player.dimension.id !== dimension.id || player.selectedSlotIndex !== slot) return;
        const mode = player.getGameMode();
        if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
        const live = safeGetBlock(dimension,x,y,z);
        const bag = player.getComponent("minecraft:inventory")?.container;
        const held = bag?.getItem(slot);
        if (live?.typeId !== typeId || held?.typeId !== itemId) return;
        const changes = toggle ? [{
            part:live, before:live.permutation,
            after:BlockPermutation.resolve(target,live.permutation.getAllStates())
        }] : prepare(live,target);
        if (!changes) return;
        const done = [];
        try {
            for (const change of changes) {
                change.part.setPermutation(change.after);
                done.push(change);
            }
            if (mode === GameMode.Survival && toggle) {
                const durability = held.getComponent("minecraft:durability");
                if (durability) {
                    if (durability.damage + 1 >= durability.maxDurability) bag.setItem(slot,undefined);
                    else {
                        durability.damage++;
                        bag.setItem(slot,held);
                    }
                }
            } else if (mode === GameMode.Survival) {
                const rest = held.amount > 1 ? held.clone() : undefined;
                if (rest) rest.amount--;
                bag.setItem(slot,rest);
            }
        } catch (error) {
            for (const {part,before} of done.reverse()) part.setPermutation(before);
            throw error;
        }
        dimension.playSound(toggle ? "use.wood" : "copper.wax.on",live.center());
    });
});

world.afterEvents.itemCompleteUse.subscribe(({source,itemStack}) => {
    if (itemStack.typeId !== oil) return;
    source.addEffect("nausea", 200);
    source.addEffect("poison", 100);
});
