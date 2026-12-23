import { GameMode, world, system } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";

const slabs = new Map([
    ["enormousbedrock:molten_junk_slab", "enormousbedrock:molten_junk"],
    ["enormousbedrock:molten_junk_brick_slab", "enormousbedrock:molten_junk_bricks"]
]);

function replacement(block, item, face) {
    if (item === "enormousbedrock:junk" && ["minecraft:dirt","minecraft:grass_block"].includes(block.typeId))
        return "enormousbedrock:infertile_dirt";
    if (item !== block.typeId || !slabs.has(item)) return;
    const top = block.permutation.getState("minecraft:vertical_half") === "top";
    if (face === (top ? "Down" : "Up")) return slabs.get(item);
}

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {block, player, itemStack, blockFace} = event;
    if (event.cancel || !itemStack) return;
    const id = itemStack.typeId;
    const target = replacement(block, id, blockFace);
    if (!target) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    const {dimension, location:{x,y,z}} = block;
    const slot = player.selectedSlotIndex;
    system.run(() => {
        if (!player.isValid || player.dimension.id !== dimension.id || player.selectedSlotIndex !== slot) return;
        const mode = player.getGameMode();
        if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
        const live = safeGetBlock(dimension,x,y,z);
        if (!live || replacement(live,id,blockFace) !== target) return;
        const bag = player.getComponent("minecraft:inventory")?.container;
        const held = bag?.getItem(slot);
        if (held?.typeId !== id) return;
        const consume = mode === GameMode.Survival;
        if (consume) {
            const rest = held.amount > 1 ? held.clone() : undefined;
            if (rest) rest.amount--;
            bag.setItem(slot,rest);
        }
        try { live.setType(target); }
        catch (error) {
            if (consume) bag.setItem(slot,held);
            throw error;
        }
    });
});

const wall = "enormousbedrock:molten_junk_brick_wall";
const offsets = [[0,-1],[0,1],[1,0],[-1,0]];
const links = /** @type {any} */ ("enormousbedrock:links");

// Aceite faces inteiras conhecidas. A conexão nativa também aceita plantas
// e blocos com caixas parciais, por isso não serve como teste de solidez.
const fullBlocks = /(?:^|_)(?:stone|cobblestone|dirt|podzol|sand|sandstone|gravel|granite|andesite|diorite|deepslate|basalt|blackstone|tuff|calcite|netherrack|bedrock|obsidian|bricks|planks|log|wood|stem|hyphae|wool|concrete|terracotta|ore|glass|ice|tiles|prismarine|nylium|block)$/;
function connects(neighbor) {
    if (!neighbor || neighbor.isAir || neighbor.isLiquid) return false;
    const id = neighbor.typeId;
    if (id === wall || id.endsWith("_wall") || id.endsWith("_fence_gate")) return true;
    if (id.startsWith("enormousbedrock:"))
        return /:(?:junk_block|infertile_dirt|(?:chiseled_)?molten_junk(?:_bricks)?|(?:powerful_)?grinder)$/.test(id);
    if (!id.startsWith("minecraft:")) return false;
    const name = id.slice(10);
    if (/^(?:small_dripleaf_block|pumpkin_stem|melon_stem|attached_.*_stem|grass|grass_block)$/.test(name)) return false;
    return fullBlocks.test(name) || name.includes("double") && name.endsWith("_slab");
}

// Recalcula cada peça por inteiro. Não reaproveita bits de uma junção anterior.
function updateWall(block) {
    if (block?.typeId !== wall) return;
    const {dimension,location:{x,y,z},permutation} = block;
    let mask = 0;
    offsets.forEach(([dx,dz],index) => {
        const other = safeGetBlock(dimension,x+dx,y,z+dz);
        if (connects(other)) mask |= 1 << index;
    });
    if (permutation.getState(links) !== mask)
        block.setPermutation(permutation.withState(links,mask));
}

function refreshWalls({block}) {
    const {dimension,location:{x,y,z}} = block;
    system.run(() => {
        updateWall(safeGetBlock(dimension,x,y,z));
        for (const [dx,dz] of offsets) updateWall(safeGetBlock(dimension,x+dx,y,z+dz));
    });
}

system.beforeEvents.startup.subscribe(({blockComponentRegistry}) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:wall_links", {
        onPlace:refreshWalls, onBreak:refreshWalls, onPlayerInteract:refreshWalls
    });
});

// Também recalcule a junção ao colocar ou remover um bloco comum.
function neighborChanged({block}) {
    const {dimension,location:{x,y,z}} = block;
    for (const [dx,dz] of offsets) {
        const other = safeGetBlock(dimension,x+dx,y,z+dz);
        if (other?.typeId === wall) system.run(() => { if (other.isValid) updateWall(other); });
    }
}
world.afterEvents.playerPlaceBlock.subscribe(neighborChanged);
world.afterEvents.playerBreakBlock.subscribe(neighborChanged);
world.afterEvents.blockExplode.subscribe(neighborChanged);
