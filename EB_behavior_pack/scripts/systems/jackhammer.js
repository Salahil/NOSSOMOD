import { EquipmentSlot, GameMode, system, world } from "@minecraft/server";
import { safeGetBlock } from "../lib/blocks.js";

const toolId = "enormousbedrock:jackhammer";
const main = EquipmentSlot.Mainhand;
const modes = [GameMode.Survival, GameMode.Creative];
const protectedBlocks = new Set([
    "air", "cave_air", "void_air", "water", "flowing_water", "lava", "flowing_lava",
    "bedrock", "invisible_bedrock", "barrier", "allow", "deny", "border_block",
    "command_block", "chain_command_block", "repeating_command_block", "structure_block",
    "structure_void", "jigsaw", "light_block", "portal", "end_portal", "end_portal_frame",
    "end_gateway", "unknown", "info_update",
    "moving_block", "piston_arm_collision", "sticky_piston_arm_collision",
    "trial_spawner", "vault", "netherreactor", "reserved6"
]);

// A API não informa se o clique abriria uma tela. Reconhecer também os
// inventários e as estações deste pack antes de cancelar a interação.
const interactive = new Set([
    "crafting_table", "enchanting_table", "smithing_table", "cartography_table",
    "grindstone", "loom", "stonecutter", "stonecutter_block",
    "brewing_stand", "crafter", "beacon", "lectern", "composter", "jukebox",
    "lever", "bell", "copper_golem_statue", "beehive", "bee_nest", "noteblock",
    "note_block", "daylight_detector", "daylight_detector_inverted", "standing_sign",
    "flower_pot", "decorated_pot", "chiseled_bookshelf", "respawn_anchor", "dragon_egg",
    "ender_chest", "cake", "bed", "cave_vines", "sweet_berry_bush", "candle",
    "unpowered_repeater", "powered_repeater", "unpowered_comparator", "powered_comparator",
    "forge", "redstone_engine", "rune_altar", "wood_cutter", "devils_furnace",
    "grinder", "powerful_grinder", "return_anchor", "traveler_anchor", "soul_bridge_cap"
]);
const useSuffix = /(?:^|_)(?:anvil|door|trapdoor|fence_gate|button|sign|bed|chest|shulker_box|candle|cake|shelf)$/;
const inventory = block => block.getComponent("minecraft:inventory")?.container;
function hasUse(block) {
    const id = block.typeId.split(":")[1];
    if (id === "iron_door" || id === "iron_trapdoor") return false;
    return interactive.has(id) || useSuffix.test(id) || !!inventory(block);
}

function eligible(block) {
    if (!block?.isValid || block.isAir || block.isLiquid) return false;
    const id = block.typeId.split(":")[1];
    return !protectedBlocks.has(id) && !/^light_block_\d+$/.test(id);
}

function charge(player, eq, tool, amount=1) {
    const durability = tool.getComponent("minecraft:durability");
    if (!durability || !amount) return;
    if (durability.damage + amount >= durability.maxDurability) {
        eq.setEquipment(main, undefined);
        player.playSound("random.break");
    } else {
        durability.damage+=amount;
        eq.setEquipment(main, tool);
    }
}

// Ataques já desgastam ferramentas pelo componente nativo. A mineração
// comum de um item personalizado precisa da cobrança explícita.
world.afterEvents.playerBreakBlock.subscribe(({player, itemStackBeforeBreak: before, itemStackAfterBreak: after}) => {
    if (before?.typeId !== toolId || player.getGameMode() !== GameMode.Survival) return;
    const eq = player.getComponent("minecraft:equippable");
    const held = eq?.getEquipment(main);
    if (held?.typeId !== toolId) return;
    const wear = item => item?.getComponent("minecraft:durability")?.damage;
    if (wear(after ?? held) > wear(before)) return;
    charge(player, eq, held);
});

function mine(block, tool, creative) {
    const {x,y,z} = block.location;
    const replacement = block.isWaterlogged ? "minecraft:water" : "minecraft:air";
    // O jogo deve cuidar do conteúdo dos recipientes e de estruturas em
    // duas partes. Não gerar uma segunda tabela de saque nesse caminho.
    if (inventory(block) || /(?:^|:|_)(?:bed|door|shulker_box|decorated_pot|jukebox|lectern)$/.test(block.typeId)) {
        return block.dimension.runCommand(`setblock ${x} ${y} ${z} ${replacement} destroy`).successCount > 0;
    }
    // Consultar o bloco ainda intacto com a própria ferramenta encantada.
    const loot = creative ? [] : world.getLootTableManager().generateLootFromBlock(block, tool);
    if (loot === undefined) return false;
    const center = block.center();
    block.setType(replacement);
    if (world.gameRules.doTileDrops) {
        for (const stack of loot) block.dimension.spawnItem(stack, center);
    }
    return true;
}

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {player, block, itemStack} = event;
    if (event.cancel || itemStack?.typeId !== toolId || !eligible(block)) return;
    const sneaking = player.isSneaking;
    if (!sneaking && hasUse(block)) return;
    if (!modes.includes(player.getGameMode())) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    const {dimension, typeId, location:{x,y,z}} = block;
    const slot = player.selectedSlotIndex;
    system.run(() => {
        if (!player.isValid || player.selectedSlotIndex !== slot || player.dimension.id !== dimension.id) return;
        const mode = player.getGameMode();
        if (!modes.includes(mode)) return;
        const eq = player.getComponent("minecraft:equippable");
        const held = eq?.getEquipment(main);
        if (held?.typeId !== toolId || safeGetBlock(dimension,x,y,z)?.typeId !== typeId) return;
        const creative = mode === GameMode.Creative;
        const dur=held.getComponent("minecraft:durability");
        const remaining=creative ? Infinity : Math.max(1,dur.maxDurability-dur.damage);
        let count = 0;
        // Só o alvo direto pode abrir uma interface. Minerar de cima
        // para baixo evita fazer a coluna de areia cair antes do corte.
        cut: for (let dy=1; dy>=-1; dy--) for (let dx=-1; dx<=1; dx++) for (let dz=-1; dz<=1; dz++) {
            const cell = safeGetBlock(dimension, x+dx, y+dy, z+dz);
            if (!eligible(cell)) continue;
            try {
                if (mine(cell, held, creative) && ++count>=remaining) break cut;
            } catch (error) {
                console.warn("Britadeira: " + error);
            }
        }
        if (!count) return;
        if (!creative) charge(player, eq, held, count);
        player.startItemCooldown("eb_jackhammer", 14);
        const pos = {x:x+.5,y:y+.5,z:z+.5};
        dimension.playSound("tile.piston.out", pos, {volume:1.25,pitch:.72});
        system.runTimeout(() => dimension.playSound("mob.irongolem.hit", pos, {volume:.85,pitch:1.25}), 2);
        system.runTimeout(() => dimension.playSound("tile.piston.in", pos, {volume:1,pitch:.92}), 5);
    });
});
