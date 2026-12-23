import { BlockPermutation, GameMode, system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";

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
    if (event.cancel || event.itemStack?.typeId !== oil) return;
    const {block,player} = event;
    const {dimension,location:{x,y,z},typeId} = block;
    const target = oilTarget(typeId);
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
        if (live?.typeId !== typeId || held?.typeId !== oil) return;
        const changes = prepare(live,target);
        if (!changes) return;
        const done = [];
        try {
            for (const change of changes) {
                change.part.setPermutation(change.after);
                done.push(change);
            }
            if (mode === GameMode.Survival) {
                const rest = held.amount > 1 ? held.clone() : undefined;
                if (rest) rest.amount--;
                bag.setItem(slot,rest);
            }
        } catch (error) {
            for (const {part,before} of done.reverse()) part.setPermutation(before);
            throw error;
        }
        dimension.playSound("copper.wax.on",live.center());
    });
});

world.afterEvents.itemCompleteUse.subscribe(({source,itemStack}) => {
    if (itemStack.typeId !== oil) return;
    source.addEffect("nausea", 200);
    source.addEffect("poison", 100);
});
