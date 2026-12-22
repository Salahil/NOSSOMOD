import { LiquidType } from "@minecraft/server";
import { CONFIG } from "../config.js";
import { safeGetBlock, WORLD_Y_MIN, WORLD_Y_MAX } from "./blocks.js";

const rules = CONFIG.soulBridge;
export const gate = "enormousbedrock:traveler_anchor";
export const foundation = "enormousbedrock:return_anchor";
const pillar = "enormousbedrock:soul_bridge_extender";
export const bridge = "enormousbedrock:soul_bridge_cap";
export const dimensions = ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"];

export function validTarget(point) {
    return dimensions.includes(point?.dimension) &&
        [point.x, point.z].every(v => Number.isSafeInteger(v) && Math.abs(v) < 30000000);
}

// Só percorre a sequência contínua de pilares na mesma coluna.
export function column(dim, {x,y,z}, start) {
    if (safeGetBlock(dim,x,y,z)?.typeId !== start) return;
    const step = start === bridge ? -1 : 1;
    for (let end = y + step; end >= WORLD_Y_MIN && end <= WORLD_Y_MAX; end += step) {
        const id = safeGetBlock(dim,x,end,z)?.typeId;
        if (id === pillar) continue;
        if (step < 0 ? id === foundation : id === bridge) {
            return {bottom: Math.min(y,end), top: Math.max(y,end), count: Math.abs(end-y)-1};
        }
        break;
    }
}

export const range = count => rules.baseRange + count * rules.extraRange;
export const distance = (a,b) => Math.hypot(Math.floor(a.x)-b.x, Math.floor(a.z)-b.z);
export function price(blocks, discounted = false) {
    const divisor = discounted ? rules.returnDivisor : 1;
    return Math.max(1, Math.ceil(blocks / (rules.blocksPerXP * divisor)));
}

// Inverte as três faixas da curva de experiência e interpola a barra parcial.
function totalAt(level) {
    if (level <= 16) return level * (level + 6);
    if (level <= 31) return (5 * level * level - 81 * level + 720) / 2;
    return (9 * level * level - 325 * level + 4440) / 2;
}
export function levels(xp) {
    let lo = 0, hi = 1;
    while (totalAt(hi) <= xp) hi *= 2;
    while (hi - lo > 1) {
        const mid = Math.floor((hi + lo) / 2);
        if (totalAt(mid) <= xp) lo = mid;
        else hi = mid;
    }
    return lo + (xp - totalAt(lo)) / (totalAt(hi) - totalAt(lo));
}

// A Fundação marca a referência. Procure primeiro no piso dela, depois nos desníveis.
const unsafeFloor = /(?:^|:|_)(?:lava|magma|cactus|fire|campfire|powder_snow|portal|wither_rose|pointed_dripstone|fence|wall|fence_gate|sweet_berry_bush)$/;
export function returnSpot(dim, target, top) {
    for (const dy of [0,1,-1,2,-2]) {
        const y = target.y + dy;
        for (const radius of [1,2]) {
            for (let dx=-radius; dx<=radius; dx++) {
                for (let dz=-radius; dz<=radius; dz++) {
                    if (Math.max(Math.abs(dx),Math.abs(dz)) !== radius) continue;
                    const x = target.x + dx, z = target.z + dz;
                    const floor = safeGetBlock(dim,x,y-1,z);
                    if (!floor || floor.isAir || floor.isLiquid || unsafeFloor.test(floor.typeId) ||
                        !floor.isLiquidBlocking(LiquidType.Water)) continue;
                    if (clearAbove(dim,{x,z},y-1)) return {x,y,z};
                }
            }
        }
    }
    if (clearAbove(dim,target,top)) return {x:target.x,y:top+1,z:target.z};
}

export function clearAbove(dim, {x,z}, y) {
    return [1,2].every(dy => safeGetBlock(dim,x,y+dy,z)?.isAir);
}

// Só a coluna de destino. O raio vem do céu, incluindo copas e líquidos.
function skySurface(dim,x,z,finalAttempt) {
    let top = finalAttempt ? undefined : dim.getBlockFromRay(
        {x:x+0.5,y:WORLD_Y_MAX-0.01,z:z+0.5}, {x:0,y:-1,z:0},
        {maxDistance:WORLD_Y_MAX-WORLD_Y_MIN,includeLiquidBlocks:true,includePassableBlocks:false}
    )?.block;
    // Se o raio ainda não retornar a superfície, confira a coluna uma única vez.
    // Uma leitura ausente nunca é tratada como ar.
    if (finalAttempt) {
        for (let y=WORLD_Y_MAX-1; y>=WORLD_Y_MIN; y--) {
            const block = safeGetBlock(dim,x,y,z);
            if (!block) return;
            if (!block.isAir) { top = block; break; }
        }
    }
    if (!top || top.isAir) return;
    // Vegetação, neve fina ou água acima do piso não devem impedir a chegada.
    for (let y=top.location.y+1; y<WORLD_Y_MAX-1; y++) {
        const feet = safeGetBlock(dim,x,y,z);
        if (!feet) return;
        if (feet.isAir) {
            const head = safeGetBlock(dim,x,y+1,z);
            if (!head) return;
            if (head.isAir) return y;
        }
    }
}

export function surface(dim, {x,z}, finalAttempt = false) {
    if (dim.id === dimensions[0]) return skySurface(dim,x,z,finalAttempt);
    if (dim.id === dimensions[1]) {
        // Sob o teto de rocha-mãe, escolha o piso mais alto com dois blocos de ar.
        let air = 0;
        for (let y = 127; y >= 0; y--) {
            const block = safeGetBlock(dim,x,y,z);
            if (!block) return;
            if (block.isAir) { air++; continue; }
            if (air >= 2 && !block.isLiquid &&
                !/^minecraft:(fire|soul_fire|magma|lava|flowing_lava|portal|wither_rose)$/.test(block.typeId))
                return y + 1;
            air = 0;
        }
        return;
    }
    const top = dim.getTopmostBlock({x,z});
    if (!top || top.isAir) {
        if (dim.id === dimensions[2] && clearAbove(dim,{x,z},63)) return 64;
        return;
    }
    if (top.isLiquid && !["minecraft:water","minecraft:flowing_water"].includes(top.typeId)) return;
    const y = top.location.y;
    if (clearAbove(dim,{x,z},y)) return y + 1;
}

export function transfer(player, dim, {x,z}, y, cost) {
    if (player.getTotalXp() < cost) return "xp";
    player.addExperience(-cost);
    let moved = false;
    try {
        moved = player.tryTeleport({x:x+0.5,y,z:z+0.5}, {dimension:dim,checkForBlocks:true,keepVelocity:false});
        return moved ? "arrived" : "failed";
    } finally {
        if (!moved) player.addExperience(cost);
    }
}
