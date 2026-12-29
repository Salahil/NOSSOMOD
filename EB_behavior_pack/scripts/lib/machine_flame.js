import { world, ItemStack, ItemLockMode } from "@minecraft/server";

// Mantém o ID antigo na posição bloqueada para migrar fornalhas já instaladas.
const unlit = "enormousbedrock:kiln_timer";
const lit = "enormousbedrock:kiln_flame";
export const indicators = [unlit,lit];
export function paintFlame(block,bag,active = false,timerSlot = 3) {
    if (bag.size <= timerSlot) return;
    const current = bag.getItem(timerSlot);
    const icon = active ? lit : unlit;
    if (current?.typeId === icon && current.lockMode === ItemLockMode.slot && current.amount === 1) return;
    const marker = new ItemStack(icon);
    marker.lockMode = ItemLockMode.slot;
    // Em caso de inserção externa, devolva a pilha intacta.
    if (current && !indicators.includes(current.typeId)) {
        const drop = block.dimension.spawnItem(current,block.center());
        try { bag.setItem(timerSlot,marker); }
        catch (error) { drop.remove(); throw error; }
    } else bag.setItem(timerSlot,marker);
}

function removeIndicatorDrop({entity}) {
    if (entity.isValid && entity.typeId === "minecraft:item" &&
        indicators.includes(entity.getComponent("minecraft:item")?.itemStack.typeId)) entity.remove();
}
world.afterEvents.entitySpawn.subscribe(removeIndicatorDrop);
world.afterEvents.entityLoad.subscribe(removeIndicatorDrop);
world.afterEvents.playerInventoryItemChange.subscribe(({player,itemStack,slot}) => {
    if (!indicators.includes(itemStack?.typeId)) return;
    const bag = player.getComponent("minecraft:inventory")?.container;
    if (bag && indicators.includes(bag.getItem(slot)?.typeId)) bag.setItem(slot);
}, {includeItems:indicators});
