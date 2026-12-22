import { FormCancelationReason } from "@minecraft/server-ui";
import { getRuneById } from "../config.js";

// Os nomes de algumas texturas vanilla diferem dos IDs de item.
function vanillaIcon(item) {
    const [pack, id] = item.typeId.split(":");
    if (pack !== "minecraft") return;
    if (/^(elytra|trident|mace|arrow|shears|turtle_helmet)$/.test(id) ||
        /^(wooden|stone|copper|iron|golden|diamond|netherite)_(axe|sword|hoe|pickaxe|shovel)$/.test(id) ||
        /^(leather|copper|chainmail|iron|golden|diamond|netherite)_(helmet|chestplate|leggings|boots)$/.test(id)) {
        return id.replace(/^wooden_/, "wood_").replace(/^golden_/, "gold_");
    }
}

// Cada opção guarda o slot de origem. Nenhum item sai da mochila na prévia.
export function inventory(bag) {
    const entries = [];
    for (let slot = 0; slot < bag.size; slot++) {
        const item = bag.getItem(slot);
        if (item) entries.push({ slot, item });
    }
    return entries;
}

export function icon(item) {
    if (!item) return "";
    const rune = getRuneById(item.typeId);
    if (rune) return "textures/items/" + rune.id.split(":")[1];
    if (item.typeId === "minecraft:bow") return "textures/items/bow_standby";
    if (item.typeId === "minecraft:crossbow") return "textures/items/crossbow_standby";
    const sprite = vanillaIcon(item);
    return sprite ? "textures/items/" + sprite : "textures/ui/inventory_icon";
}

export function gearName(item) {
    if (item.nameTag) return { text: item.nameTag.slice(0, 32) };
    if (item.localizationKey) return { translate: item.localizationKey };
    const id = item.typeId.split(":")[1];
    if (["shield","bow","crossbow"].includes(id)) return { translate: "item." + id + ".name" };
    return vanillaIcon(item) ? { translate: "item." + id + ".name" } : { text: id.replace(/_/g, " ") };
}

// Os dois painéis reservam o botão 9 para o X. Esc/Voltar apenas redesenha.
// Se o cliente estiver ocupado, ceda a tela sem repetir pedidos de abertura.
export function stationSelection(reply) {
    if (reply.canceled) return reply.cancelationReason === FormCancelationReason.UserClosed ? -1 : undefined;
    const selection = reply.selection;
    return selection === 9 ? undefined : selection;
}
