import { CONFIG, getRuneById } from "../config.js";

const R = CONFIG.runes;
const tiers = new Map();
for (const [tier, pool] of Object.entries(CONFIG.runeForge.tiers)) {
    for (const { id } of pool) tiers.set(getRuneById(id).name, Number(tier));
}

const armor = ["helmet", "chestplate", "leggings", "boots"];
const ranged = ["bow", "crossbow"];
const blades = ["sword", "axe"];
const tools = [...blades, "pickaxe", "shovel", "hoe", "trident", "spear", "shears", "tool"];
const weapons = [...tools, ...ranged];
const rules = new Map();
function define(rune, types, effect) {
    for (const type of types) rules.set(type + "/" + rune.id, effect);
}

define(R.warrior, [...blades, "hoe", "pickaxe"], "eb.effect.heal");
define(R.warrior, armor, "eb.effect.defense");
define(R.guardian, ["shield"], "eb.effect.speed");
define(R.guardian, armor, "eb.effect.heart");
define(R.guardian, blades, "eb.effect.immobilize");
define(R.noble, weapons, "eb.effect.disarm");
define(R.noble, ["leggings", "boots"], "eb.effect.sprint");
define(R.tinker, ["arrow"], "eb.effect.reuse");
define(R.tinker, ranged, "eb.effect.blast");
define(R.tinker, ["shield"], "eb.effect.repair");
define(R.sorcerer, ["elytra"], "eb.effect.flight");
define(R.sorcerer, armor, "eb.effect.mana");
define(R.sorcerer, [...blades, ...ranged], "eb.effect.xp");
define(R.emperor, ["sword"], "eb.effect.courage");
define(R.emperor, ["helmet"], "eb.effect.repel");
define(R.emperor, ["pickaxe", "hoe"], "eb.effect.loot");
define(R.emperor, ["bow"], "eb.effect.draw");
define(R.immortal, ["arrow"], "eb.effect.execute");
define(R.immortal, armor, "eb.effect.hearts");
define(R.immortal, ["shield"], "eb.effect.regen");
define(R.devil, weapons, "eb.effect.greed");
define(R.devil, ["chestplate"], "eb.effect.revive");
define(R.devil, ["helmet"], "eb.effect.vision");

export function gearType(item) {
    if (!item || item.amount !== 1) return;
    const id = item.typeId.split(":")[1];
    if (item.typeId === "enormousbedrock:jackhammer") return "jackhammer";
    if (id === "mace") return "sword";
    if (["elytra", "shield", "arrow", "bow", "crossbow", "trident", "shears"].includes(id)) return id;
    const kind = id.match(/(?:^|_)(helmet|chestplate|leggings|boots|sword|axe|pickaxe|shovel|hoe|spear|mace|shield|bow|crossbow)$/)?.[1];
    if (kind) return kind === "mace" ? "sword" : kind;
    const slots = item.getComponent?.("minecraft:enchantable")?.slots ?? [];
    for (const [key, type] of Object.entries({ArmorHead:"helmet", ArmorTorso:"chestplate",
        ArmorLegs:"leggings", ArmorFeet:"boots", Sword:"sword", Axe:"axe", Pickaxe:"pickaxe",
        Hoe:"hoe", Shovel:"shovel", Spear:"spear", Bow:"bow", Crossbow:"crossbow"})) {
        if (slots.includes(key)) return type;
    }
    if (/(dagger|hammer|scythe)$/.test(id) || item.hasComponent?.("minecraft:digger")) return "tool";
}

export function runeEffect(type, rune) {
    return rules.get(type + "/" + rune.id);
}

export function tierOf(rune) {
    return tiers.get(rune.name);
}

// Reconheça tanto a inscrição antiga quanto a chave traduzida no cliente.
export function inscriptions(item) {
    return (item.getRawLore?.() ?? item.getLore()).map(line => {
        if (typeof line === "string") return line;
        if (line.translate?.startsWith("eb.lore.")) return getRuneById("enormousbedrock:" + line.translate.slice(8))?.name;
        return line.text;
    });
}

export function compatible(item, rune) {
    return Boolean(runeEffect(gearType(item), rune)) &&
        !inscriptions(item).some(line => tiers.get(line) === tierOf(rune));
}

// Itens antigos mantêm o texto. Apenas a primeira inscrição de cada grau vale.
export function hasRune(item, rune) {
    if (!item || !rune || !item.getLore) return false;
    const inscription = inscriptions(item).find(line => tiers.get(line) === tierOf(rune));
    return inscription === rune.name && Boolean(runeEffect(gearType(item), rune));
}

export function equipped(entity, slot) {
    return entity?.getComponent("equippable")?.getEquipment(slot);
}
