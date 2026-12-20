import { getRuneById } from "../config.js";

// Os nomes de algumas texturas vanilla diferem dos IDs de item.
function vanillaIcon(item) {
    const [pack, id] = item.typeId.split(":");
    if (pack !== "minecraft") return;
    if (/^(elytra|trident|mace|turtle_helmet)$/.test(id) ||
        /^(wooden|stone|copper|iron|golden|diamond|netherite)_(axe|sword|hoe|pickaxe|shovel)$/.test(id) ||
        /^(leather|copper|chainmail|iron|golden|diamond|netherite)_(helmet|chestplate|leggings|boots)$/.test(id)) {
        return id.replace(/^wooden_/, "wood_").replace(/^golden_/, "gold_");
    }
}

const blocks = new Set(["soul_sand", "soul_soil", "piston", "sticky_piston", "mob_spawner",
    "enchanting_table", "anvil", "obsidian", "crying_obsidian", "dirt", "cobblestone",
    "stone", "redstone_block", "hell_core", "rune_altar"]);
// IDs clássicos de blocos conferidos em metadata/vanilladata_modules/mojang-items.json.
// O renderer do beacon usa o ID nos 16 bits superiores de #item_id_aux.
// Evite raw_id de ferramentas e de add-ons, que varia entre versões e packs.
const classicBlocks = {
    stone: 1, dirt: 3, cobblestone: 4, sticky_piston: 29, piston: 33, obsidian: 49,
    mob_spawner: 52, soul_sand: 88, enchanting_table: 116, anvil: 145, redstone_block: 152
};
const eggs = new Set(["fox", "chicken", "zombie", "skeleton", "pig", "cow", "sheep", "creeper", "wolf"]);
const keys = { lava_bucket: "bucketLava", water_bucket: "bucketWater", totem_of_undying: "totem",
    stone: "stone.stone", dirt: "dirt.default" };
const names = { empty_rune: "Runa vazia", golden_egg: "Ovo Dourado", morganite_fragment: "Fragmento de Morganita",
    broken_totem: "Totem Quebrado", totem_of_greed: "Totem da Ganância" };
const sprites = new Set(["totem", "empty_rune", "golden_egg", "morganite_fragment", "totem_of_greed", "broken_totem",
    "apple", "carrot", "name_tag", "rotten_flesh", "diamond", "emerald", "iron_ingot", "gold_ingot",
    "nether_star", "glowstone_dust", "stick", "bone", "egg", "arrow", "bread", "coal", "book_normal",
    "book_enchanted", "redstone_dust", "bucket_empty", "bucket_lava", "bucket_water"]);
const aliases = { totem_of_undying:"totem", book:"book_normal", enchanted_book:"book_enchanted", bucket:"bucket_empty",
    lava_bucket:"bucket_lava", water_bucket:"bucket_water", redstone:"redstone_dust" };

export function icon(item) {
    if (!item) return "";
    const [pack, id] = item.typeId.split(":");
    if (pack === "minecraft" && classicBlocks[id]) return String(classicBlocks[id] * 65536);
    const texture = vanillaIcon(item);
    if (texture) return "textures/items/" + texture;
    if (pack === "minecraft" || pack === "enormousbedrock") {
        if (blocks.has(id)) return "textures/ui/eb_blocks/" + id;
        if (id === "hopper") return "textures/items/hopper";
        if (id.endsWith("_spawn_egg") && eggs.has(id.slice(0, -10))) {
            return "textures/items/spawn_eggs/spawn_egg_" + id.slice(0, -10);
        }
        const sprite = aliases[id] || id;
        if (sprites.has(sprite) || getRuneById(item.typeId)) return "textures/items/" + sprite;
    }
    return "textures/ui/inventory_icon";
}

export function label(item) {
    if (!item) return "";
    if (item.nameTag) return item.nameTag;
    const [pack, id] = item.typeId.split(":");
    if (pack === "enormousbedrock") {
        return getRuneById(item.typeId)?.name || names[id] || { translate: "tile." + item.typeId + ".name" };
    }
    if (pack !== "minecraft") return id.replace(/_/g, " ");
    if (id.endsWith("_spawn_egg")) return { translate: "item.spawn_egg.entity." + id.slice(0, -10) + ".name" };
    const prefix = blocks.has(id) || id === "hopper" ? "tile." : "item.";
    return { translate: prefix + (keys[id] || id) + ".name" };
}

// 0–35 mochila, 36–40 estação, 41–76 quantidades. Nenhum prefixo no nome.
export const GRID_SIZE = 36;
export function inventoryButtons(form, bag, reserved = []) {
    const slots = [];
    for (let cell = 0; cell < GRID_SIZE; cell++) {
        const index = (cell + 9) % GRID_SIZE;
        const stack = index < bag.size ? bag.getItem(index) : undefined;
        const amount = stack ? stack.amount - Number(reserved.includes(index)) : 0;
        const item = amount ? stack : undefined;
        slots.push({ index, item, amount });
        form.button(label(item), icon(item));
    }
    return slots;
}

export function counts(form, slots) {
    for (const { amount } of slots) form.button(amount > 1 ? String(amount) : "");
}

// Seleção virtual. A confirmação é a única operação que altera o inventário.
export function inputButton(form, item, pending, target) {
    if (pending?.target === target) form.button("§7◇", icon(pending.item));
    else form.button(label(item), icon(item));
}

export function stillHeld(bag, pending) {
    if (!pending) return true;
    const current = bag.getItem(pending.index);
    return current?.typeId === pending.item.typeId && current.nameTag === pending.item.nameTag;
}
