/** @returns {[string, number]} */
const vanilla = (id, count = 1) => ["minecraft:" + id, count];
const tools = { sword:2, axe:3, pickaxe:3, hoe:2, shovel:1, spear:1 };
const armor = { helmet:5, chestplate:8, leggings:7, boots:4 };
const metals = { iron:"iron", chainmail:"iron", golden:"gold", copper:"copper" };
const dyes = new Map();
for (const [color, flowers] of Object.entries({
    red:"poppy rose_bush red_tulip", orange:"orange_tulip torchflower open_eyeblossom",
    yellow:"dandelion golden_dandelion sunflower wildflowers", blue:"cornflower",
    light_blue:"blue_orchid", pink:"pink_tulip peony pink_petals cactus_flower",
    light_gray:"white_tulip oxeye_daisy azure_bluet", magenta:"allium lilac",
    white:"lily_of_the_valley", black:"wither_rose", gray:"closed_eyeblossom", cyan:"pitcher_plant"
})) {
    for (const flower of flowers.split(" ")) dyes.set(flower, color + "_dye");
}

const organics = new Set((
    "leaf_litter kelp dried_kelp cactus bamboo waterlily wheat beetroot nether_wart cocoa_beans pitcher_pod sea_pickle " +
    "moss_block moss_carpet pale_moss_block pale_moss_carpet azalea flowering_azalea sweet_berries glow_berries spore_blossom " +
    "pumpkin carved_pumpkin melon_block melon_slice glistering_melon_slice chorus_plant chorus_flower chorus_fruit apple carrot potato " +
    "poisonous_potato baked_potato bread egg cake cookie honey_bottle spider_eye rabbit_stew cooked_beef cooked_chicken " +
    "cooked_mutton cooked_porkchop cooked_rabbit cooked_salmon cooked_cod beetroot_soup mushroom_stew suspicious_stew " +
    "pumpkin_pie golden_apple enchanted_golden_apple golden_carrot dried_kelp_block red_mushroom_block brown_mushroom_block mushroom_stem"
).split(" "));
const rocks = /^(?:polished_|smooth_|mossy_|cobbled_|chiseled_|cracked_)*(?:stone|cobblestone|granite|andesite|diorite|blackstone|basalt|stonebrick)(?:_bricks?|_tiles?)?(?:_wall|_slab|_stairs)?$/;

const oil = new Set(["beef","porkchop","mutton","chicken","rabbit","cod","salmon","tropical_fish",
    "pufferfish","rotten_flesh","brown_mushroom","red_mushroom"]);
const minerals = new Map(Object.entries({
    iron_block:"iron_nugget", gold_block:"gold_nugget", copper_block:"copper_nugget",
    diamond_block:"diamond", emerald_block:"emerald", lapis_block:"lapis_lazuli",
    redstone_block:"redstone", coal_block:"coal"
}));
// Minério preservado com Toque Suave. O hospedeiro depende da variante.
const ores = new Map(Object.entries({
    iron:vanilla("raw_iron",2), gold:vanilla("raw_gold",2), copper:vanilla("raw_copper",8),
    diamond:vanilla("diamond",2), emerald:vanilla("emerald",2), coal:vanilla("coal",2),
    lapis:vanilla("lapis_lazuli",9), redstone:vanilla("redstone",6)
}));

// Quantidades por unidade, descontando a produção em lote da bancada.
const salvage = new Map();
function recover(inputs, result, count = 1) {
    for (const id of inputs.split(" ")) salvage.set(id, vanilla(result,count));
}
recover("iron_ingot","iron_nugget",8);
recover("gold_ingot","gold_nugget",8);
recover("copper_ingot","copper_nugget",8);
recover("raw_iron_block","raw_iron",8);
recover("raw_gold_block","raw_gold",8);
recover("raw_copper_block","raw_copper",8);
recover("iron_door heavy_weighted_pressure_plate","iron_nugget",2);
recover("iron_bars bucket","iron_nugget",3);
recover("shield flint_and_steel piston sticky_piston stonecutter_block","iron_nugget");
recover("smithing_table","iron_nugget",2);
recover("blast_furnace","iron_nugget",5);
recover("iron_trapdoor compass","iron_nugget",4);
recover("hopper minecart chest_minecart","iron_nugget",5);
recover("iron_horse_armor iron_nautilus_armor cauldron","iron_nugget",7);
recover("hopper_minecart lodestone","iron_nugget",10);
recover("anvil chipped_anvil damaged_anvil","iron_nugget",31);
recover("iron_chain lantern soul_lantern","iron_nugget",7);
recover("rail","iron_nugget",3);
recover("detector_rail activator_rail","iron_nugget",8);
recover("golden_rail","gold_nugget",8);
recover("light_weighted_pressure_plate","gold_nugget",2);
recover("clock","gold_nugget",4);
recover("golden_horse_armor golden_nautilus_armor","gold_nugget",7);
recover("recovery_compass","iron_nugget",4);
recover("copper_horse_armor copper_nautilus_armor copper_chain copper_lantern","copper_nugget",7);
recover("copper_bars lightning_rod brush","copper_nugget",3);
recover("copper_door copper_torch spyglass","copper_nugget",2);
recover("copper_trapdoor","copper_nugget",4);
recover("copper_chest","copper_nugget",8);
recover("cut_copper cut_copper_stairs chiseled_copper copper_grate","copper_nugget",17);
recover("cut_copper_slab","copper_nugget",8);
recover("copper_bulb","copper_nugget",26);
recover("copper_golem_statue","copper_nugget",80);
recover("diamond_horse_armor diamond_nautilus_armor enchanting_table jukebox","diamond");
recover("redstone_lamp repeater comparator observer","redstone",2);
recover("daylight_detector","quartz",2);
recover("glowstone","glowstone_dust",3);
recover("sea_lantern","prismarine_crystals",4);
recover("hay_block","wheat_seeds",9);
recover("honeycomb_block","honeycomb",4);
recover("snow snow_block","snowball",4);
recover("snow_layer","snowball");
recover("ice packed_ice blue_ice frosted_ice","ice_ball",4);
recover("clay mud packed_mud terracotta","clay_ball",4);
recover("nether_wart_block warped_wart_block shroomlight","nether_wart",4);
recover("crimson_fungus warped_fungus","nether_wart");
recover("ladder wooden_door trapdoor fence_gate","stick",2);
recover("wooden_button wooden_pressure_plate","stick");
recover("amethyst_cluster budding_amethyst","amethyst_shard",4);
recover("small_amethyst_bud medium_amethyst_bud large_amethyst_bud","amethyst_shard");
recover("raw_iron","iron_nugget",8);
recover("raw_gold","gold_nugget",8);
recover("raw_copper","copper_nugget",8);
recover("mangrove_propagule","stick");
recover("bamboo_mosaic","stick",2);
recover("resin_block","resin_clump",8);
recover("resin_brick","resin_clump");
recover("resin_brick_slab","resin_clump",2);
recover("resin_bricks resin_brick_stairs resin_brick_wall chiseled_resin_bricks","resin_clump",4);

const jam = new Set(["minecraft:slime","minecraft:slime_block","minecraft:slime_ball",
    "minecraft:honey_block","minecraft:lodestone"]);
const indestructible = new Set(["minecraft:heavy_core","minecraft:mace","minecraft:obsidian",
    "minecraft:crying_obsidian","minecraft:bedrock","minecraft:reinforced_deepslate","minecraft:sculk_catalyst"]);
const litter = new Set(("fern large_fern short_grass tall_grass grass bush deadbush short_dry_grass tall_dry_grass " +
    "vine glow_lichen hanging_roots seagrass big_dripleaf small_dripleaf_block mangrove_roots " +
    "weeping_vines twisting_vines crimson_roots warped_roots nether_sprouts pale_hanging_moss firefly_bush").split(" "));

function materials(id) {
    const ore = /^(deepslate_)?(iron|gold|copper|diamond|emerald|coal|lapis|redstone)_ore$/.exec(id);
    if (ore) return [ores.get(ore[2]),vanilla(ore[1] ? "cobbled_deepslate" : "cobblestone")];
    if (id === "nether_gold_ore") return [vanilla("gold_nugget",8),vanilla("netherrack")];
    if (id === "quartz_ore" || id === "nether_quartz_ore") return [vanilla("quartz",2),vanilla("netherrack")];

    const base = id.replace(/^waxed_/,"").replace(/^(exposed|weathered|oxidized)_/,"");
    if (base === "copper") return [vanilla("copper_nugget",80)];
    const recovered = salvage.get(base);
    if (recovered) return [recovered];
    if (id === "sand" || id === "red_sand" || id === "experience_bottle" || /(?:^|_)potion$/.test(id)) return [];
    if (id === "slime" || id === "slime_block" || id === "slime_ball" || id === "honey_block") return [];
    if (id === "resin_clump") return [["enormousbedrock:oil",1]];
    if (litter.has(id)) return [vanilla("leaf_litter")];
    if (id.endsWith("_sapling")) return [vanilla("stick")];
    if (id.includes("coral")) return [vanilla("bone_meal")];
    if (id.endsWith("_wool")) return [vanilla("string",4)];
    if (id.endsWith("_carpet") && !id.includes("moss")) return [vanilla("string",2)];
    if (/^(?:oak|dark_oak|pale_oak|spruce|birch|jungle|acacia|mangrove|cherry|bamboo|warped|crimson)_(?:door|fence|fence_gate|planks|trapdoor|stairs|slab)$/.test(id))
        return [vanilla("stick",id.endsWith("_slab") ? 1 : 2)];
    if (id.includes("prismarine") && id !== "prismarine_crystals" && id !== "prismarine_shard") {
        return [vanilla("prismarine_shard",id.endsWith("_slab") ? 2 : 4)];
    }
    if (id.includes("deepslate")) return [vanilla(id === "cobbled_deepslate" ? "gravel" : "cobbled_deepslate")];
    if (/^(end_stone|end_brick)/.test(id) || /(?:^|_)glass(?:_pane)?$/.test(id) || id === "quartz") return [vanilla("sand")];
    if (id.includes("quartz")) return [vanilla("quartz",id.endsWith("_slab") ? 2 : 4)];
    if (id.endsWith("_concrete") || id.endsWith("_concrete_powder")) return [vanilla("sand"),vanilla("gravel")];
    if (id.endsWith("_terracotta") && !id.endsWith("_glazed_terracotta")) return [vanilla("clay_ball",4)];
}

const dangerous = new Set(["minecraft:tnt","minecraft:tnt_minecart","minecraft:firework_rocket",
    "minecraft:firework_star","minecraft:fire_charge","minecraft:gunpowder"]);
export function unstable(id) {
    return indestructible.has(id) ||
        /^minecraft:netherite_(block|ingot|sword|spear|axe|pickaxe|shovel|hoe|helmet|chestplate|leggings|boots|horse_armor|nautilus_armor)$/.test(id);
}

function totem(id) {
    return id !== "enormousbedrock:broken_totem" &&
        (id.includes("totem") || id === "enormousbedrock:soul_stone");
}

export function detonates(id, machine) {
    return unstable(id) || (machine === "enormousbedrock:grinder" && (totem(id) || dangerous.has(id) || jam.has(id)));
}

// Cada par descreve uma pilha independente ejetada pelo mesmo pulso.
/** @returns {[string, number][]} */
export function grindRecipe(typeId) {
    if (unstable(typeId)) return [[typeId, 1]];
    if (totem(typeId))
        return [["enormousbedrock:broken_totem", 1]];
    const [pack, id] = typeId.split(":");
    if (pack === "enormousbedrock" && /^ancient_grudge_(potion|splash|lingering)$/.test(id)) return [];
    if (typeId === "enormousbedrock:copper_hopper_minecart") return [vanilla("copper_nugget",5),vanilla("iron_nugget",5)];
    if (pack === "enormousbedrock" && id.endsWith("copper_hopper")) return [vanilla("copper_nugget",5)];
    if (pack === "minecraft") {
        const special = materials(id);
        if (special) return special;
        if (oil.has(id)) return [["enormousbedrock:oil", 1]];
        if (id === "sugar_cane") return [vanilla("sugar", 2)];
        if (id === "bone_block") return [vanilla("bone_meal", 12)];
        if (id === "bone") return [vanilla("bone_meal", 4)];
        if (id === "bone_meal") return [];
        if (id === "amethyst_block") return [vanilla("amethyst_shard", 4)];
        if (id === "magma") return [vanilla("fire_charge")];
        const mineral = minerals.get(id);
        if (mineral) return [vanilla(mineral, mineral.endsWith("_nugget") ? 80 : 8)];
        const [material, piece, extra] = id.split("_");
        const cost = tools[piece] ?? armor[piece];
        if (!extra && typeof cost === "number") {
            const sticks = tools[piece] ? [vanilla("stick")] : [];
            if (material === "diamond") return [vanilla("diamond"), ...sticks];
            if (metals[material]) return [vanilla(metals[material] + "_nugget", cost), ...sticks];
            if (material === "wooden" || material === "stone") return sticks;
        }
        if (id === "shears") return [vanilla("iron_nugget", 2), vanilla("stick")];
        if (id.endsWith("_log") || /^(stripped_)?(warped|crimson)_stem$/.test(id)) return [vanilla("stick", 10)];
        if (id.endsWith("_leaves") || id === "azalea_leaves_flowered") return [vanilla("leaf_litter", 2)];
        if (dyes.has(id)) return [vanilla(dyes.get(id))];
        if (id === "stone") return [vanilla("cobblestone")];
        if (id === "gravel" || id.includes("sandstone")) return [vanilla("sand")];
        if (rocks.test(id)) return [vanilla("gravel")];
        if (organics.has(id) || /_(seeds|sapling|bush|vines|mushroom|tulip)$/.test(id)) return [];
    }
    return [["enormousbedrock:junk", 1]];
}
