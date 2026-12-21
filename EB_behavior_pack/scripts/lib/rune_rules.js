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

define(R.warrior, [...blades, "hoe", "pickaxe"], "Cura meio coração por acerto por 1 de mana.");
define(R.warrior, armor, "Reduz o dano à metade por peça e 5 de mana.");
define(R.guardian, ["shield"], "Velocidade ao erguer o escudo.");
define(R.guardian, armor, "+1 coração máximo por peça.");
define(R.guardian, blades, "Imobiliza a criatura por 3 segundos.");
define(R.noble, weapons, "Impede ataques do alvo por 1,5 segundo.");
define(R.noble, ["leggings", "boots"], "Velocidade II por 3 s ao sofrer dano.");
define(R.tinker, ["arrow"], "Reutiliza a flecha por 1 de mana por disparo.");
define(R.tinker, ranged, "Explosão no impacto sem destruir blocos.");
define(R.tinker, ["shield"], "Repara 1 de durabilidade a cada 5 s.");
define(R.sorcerer, ["elytra"], "Voo livre por 1 de mana por segundo.");
define(R.sorcerer, armor, "+15 de mana máxima por peça.");
define(R.sorcerer, [...blades, ...ranged], "+5 XP ao derrotar uma criatura.");
define(R.emperor, ["sword"], "Interaja com um alvo para dar Coragem por 10 s.");
define(R.emperor, ["helmet"], "Afasta mortos-vivos e bloqueia seus ataques.");
define(R.emperor, ["pickaxe", "hoe"], "Gera um segundo saque no bloco adequado.");
define(R.emperor, ["bow"], "Dispara com potência máxima ao soltar.");
define(R.immortal, ["arrow"], "10 de mana por 25% de execução em mortos-vivos.");
define(R.immortal, armor, "+2 corações máximos por peça.");
define(R.immortal, ["shield"], "Regeneração ao erguer o escudo.");
define(R.devil, weapons, "15% de saque extra. Desgaste alto a cada uso.");
define(R.devil, ["chestplate"], "Renasce no local da morte. Resta 1 de durabilidade.");
define(R.devil, ["helmet"], "Visão noturna, respiração e Coragem. Perde durabilidade.");

export function gearType(item) {
    if (!item || item.amount !== 1) return;
    const id = item.typeId.split(":")[1];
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

export function compatible(item, rune) {
    return Boolean(runeEffect(gearType(item), rune)) &&
        !item.getLore().some(line => tiers.get(line) === tierOf(rune));
}

// Itens antigos mantêm o texto. Apenas a primeira inscrição de cada grau vale.
export function hasRune(item, rune) {
    if (!item || !rune || !item.getLore) return false;
    const inscription = item.getLore().find(line => tiers.get(line) === tierOf(rune));
    return inscription === rune.name && Boolean(runeEffect(gearType(item), rune));
}

export function equipped(entity, slot) {
    return entity?.getComponent("equippable")?.getEquipment(slot);
}
