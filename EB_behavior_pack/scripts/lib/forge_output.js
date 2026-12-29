import { ItemStack } from "@minecraft/server";
import { baseId, armor, attackBonus, wearPeriod } from "./temper.js";

// Só a migração de peças da 7.28.0 requer reconstruir o item.
function original(item) {
    const target=baseId(item);
    if (item.typeId===target) return item.clone();
    const output=new ItemStack(target);
    if (item.nameTag) output.nameTag=item.nameTag;
    output.keepOnDeath=item.keepOnDeath;
    output.lockMode=item.lockMode;
    output.setCanDestroy(item.getCanDestroy());
    output.setCanPlaceOn(item.getCanPlaceOn());
    for (const k of item.getDynamicPropertyIds()) output.setDynamicProperty(k,item.getDynamicProperty(k));
    const enchants=item.getComponent("minecraft:enchantable")?.getEnchantments();
    if (enchants?.length) output.getComponent("minecraft:enchantable").addEnchantments(enchants);
    const wear=item.getComponent("minecraft:durability");
    if (wear) {
        const native=output.getComponent("minecraft:durability");
        native.damage=Math.floor(wear.damage*native.maxDurability/wear.maxDurability);
    }
    output.setLore(item.getRawLore());
    return output;
}

export function forgeOutput(item,rank) {
    const output=original(item);
    const lines=output.getRawLore().filter(line=>typeof line==="string" ||
        !/^eb[.]forge[.](rank[1-5]|bonus[.].+)$/.test(line.translate ?? ""));
    const bonus=id=>lines.push({translate:"eb.forge.bonus."+id});
    lines.push({translate:`eb.forge.rank${rank}`});
    const defensive=armor(output);
    if (defensive) bonus(rank>=5 ? "resist20" : "resist5");
    else bonus("damage"+attackBonus(rank));
    const period=wearPeriod(output,rank);
    if (period && output.hasComponent("minecraft:durability")) bonus(period===2 ? "wear100" : "wear50");
    if (defensive) {
        if (rank>=3) bonus("ranged");
        if (rank>=4) bonus("physical");
    } else if (rank>=3) bonus(rank>=5 ? "push2" : "push1");
    output.setLore(lines);
    output.setDynamicProperty("enormousbedrock:temper_format",1);
    return output;
}
