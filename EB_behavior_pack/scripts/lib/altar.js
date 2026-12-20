import { safeGetBlock, setBlockId } from "./blocks.js";

export const RUNE_ALTAR_BLOCK_ID = "enormousbedrock:rune_altar";
export const ENCHANT_BOOK_ID = "enormousbedrock:enchant_book";

// Guarda apenas as coordenadas dos altares ativos (ZERO varredura de blocos no mapa!)
export const activeAltars = new Map();

export function altarKey(dimId, loc) {
    return `${dimId}:${loc.x},${loc.y},${loc.z}`;
}

export function unregisterAltar(dim, loc) {
    const key = altarKey(dim.id, loc);
    activeAltars.delete(key);
    try {
        const books = dim.getEntities({
            type: ENCHANT_BOOK_ID,
            location: { x: loc.x + 0.5, y: loc.y + 0.85, z: loc.z + 0.5 },
            maxDistance: 0.7
        });
        for (const b of books) b.remove();
    } catch {}
}

export function shatterAltar(dim, loc) {
    const block = safeGetBlock(dim, loc.x, loc.y, loc.z);
    if (block?.typeId !== RUNE_ALTAR_BLOCK_ID) return;
    if (!setBlockId(dim, loc, "minecraft:air")) return;
    unregisterAltar(dim, loc);
    playRend(dim, loc);
}

export function playRend(dim, loc) {
    const center = { x: loc.x + 0.5, y: loc.y + 0.5, z: loc.z + 0.5 };
    try { dim.playSound("enormousbedrock.soul_rend", center, { volume: 0.52 }); } catch {}
    try { dim.spawnParticle("enormousbedrock:soul", center); } catch {}
}
