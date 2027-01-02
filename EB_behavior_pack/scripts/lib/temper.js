export const key = "enormousbedrock:temper";
export const ranks = ["0","I","II","III","IV","V"];
export const baseId = item => item?.typeId.replace(/^enormousbedrock:tempered_[245]_/, "minecraft:") ?? "";
export function material(item) {
    const id=baseId(item);
    if (/^minecraft:(mace|shield|trident)$/.test(id)) return id.slice(10);
    const match=/^minecraft:(copper|iron|golden|diamond|netherite|chainmail)_(sword|axe|pickaxe|hoe|shovel|spear|helmet|chestplate|leggings|boots|horse_armor)$/.exec(id);
    if (!match) return;
    return match[1]==="chainmail" ? "iron" : match[1]==="golden" ? "gold" : match[1];
}
export const level = item => material(item) || item?.getDynamicProperty?.("enormousbedrock:temper_format")===1 ? Number(item?.getDynamicProperty?.(key) ?? 0) : 0;
export const armor = item => /_(helmet|chestplate|leggings|boots|horse_armor)$|:shield$/.test(baseId(item));
// Bônus totais compartilhados pelo combate e pela descrição.
export const attackBonus = rank => rank>=5 ? 5 : rank>=3 ? 3 : rank>=1 ? 1 : 0;
export const wearPeriod = (item,rank) => rank<2 ? 0 : armor(item) && rank>=5 ? 2 : 3;
const local = new Set(["oil","ancient_grudge_potion","ancient_grudge_lingering","golem_core","soul_ashes"]);
function need(id, amount=1) {
    return {id,amount,typeId:(local.has(id) ? "enormousbedrock:" : "minecraft:")+id};
}

export function recipe(m, rank) {
    if (!m || rank<0 || rank>=5) return [];
    const n=need, oil=amount=>n("oil",amount), elixir=n("ancient_grudge_potion");
    if (["shield","trident","mace"].includes(m)) return [
        [n("raw_iron",2),oil(3)], [n("gold_ingot",3),oil(3)],
        [n("potion"),n("obsidian")], [elixir],
        m==="mace" ? [n("heavy_core"),n("soul_sand")] : [n("nether_star")]
    ][rank];
    const unit=m==="diamond" ? m : m+"_ingot", block=n(m+"_block");
    if (rank===0) return [n(unit),oil(2)];
    if (rank===1) return [n(unit,3),oil(3)];
    if (rank===2) return [block,oil(3),n("resin_clump")];
    if (m==="diamond") return rank===3 ? [block,n("amethyst_block",3)] :
        [n("blue_ice"),n("ancient_grudge_lingering")];
    if (m==="netherite") return rank===3 ? [block,n("dragon_breath")] :
        [n("nether_star"),n("golem_core"),n("soul_ashes")];
    return rank===3 ? [block,n("raw_"+m+"_block"),elixir] :
        [n("amethyst_block"),n("crying_obsidian"),elixir];
}

// O mesmo plano alimenta a prévia e a conferência imediatamente antes da cobrança.
export function plan(all, costs) {
    const changes=[];
    const rows=costs.map(cost=>{
        let remaining=cost.amount;
        for (const {slot,item} of all) {
            if (item.typeId!==cost.typeId) continue;
            if (cost.id==="potion" && !/^(minecraft:)?(long_|strong_)?strength$/.test(
                item.getComponent("minecraft:potion")?.potionEffectType?.id)) continue;
            const take=Math.min(item.amount,remaining);
            changes.push({slot,item,take});
            remaining-=take;
            if (!remaining) break;
        }
        return {...cost,remaining};
    });
    return {changes,rows,complete:rows.length>0 && rows.every(row=>!row.remaining)};
}
