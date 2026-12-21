import { buffer, collect } from "../../lib/copper_storage.js";
import { CONFIG } from "../../config.js";

const { radius, pullStrength, collectHeight } = CONFIG.vacuumHopper;

function hopperIntakePos(hopperPos) {
    return {
        x: hopperPos.x + 0.5,
        y: hopperPos.copper ? hopperPos.y - collectHeight : hopperPos.y + 1 + collectHeight,
        z: hopperPos.z + 0.5
    };
}

function pullItemToward(itemEntity, target) {
    const loc = itemEntity.location;
    const dx = target.x - loc.x;
    const dy = target.y - loc.y;
    const dz = target.z - loc.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.12) return dist;

    const step = Math.min(pullStrength, dist * 0.4);
    itemEntity.teleport({
        x: loc.x + (dx / dist) * step,
        y: loc.y + (dy / dist) * step,
        z: loc.z + (dz / dist) * step
    });
    return dist;
}

function nearestHopperForItem(hoppers, itemLoc) {
    let bestHopper = null;
    let bestDist = radius + 1;

    for (const hopperPos of hoppers) {
        const hx = hopperPos.x + 0.5;
        const hy = hopperPos.y + 0.5;
        const hz = hopperPos.z + 0.5;
        const d = Math.sqrt(
            (itemLoc.x - hx) ** 2 + (itemLoc.y - hy) ** 2 + (itemLoc.z - hz) ** 2
        );
        if (d < bestDist) {
            bestDist = d;
            bestHopper = hopperPos;
        }
    }
    return bestHopper;
}

// Só consulta itens perto de núcleos com funil em contato direto.
export function vacuum(dim, corePos, hoppers) {
    const location = { x: corePos.x + 0.5, y: corePos.y + 0.5, z: corePos.z + 0.5 };
    for (const entity of dim.getEntities({ type: "minecraft:item", location, maxDistance: radius + 2 })) {
        const pos = nearestHopperForItem(hoppers, entity.location);
        if (!pos || pullItemToward(entity, hopperIntakePos(pos)) >= 1.2) continue;
        const block = dim.getBlock({x:pos.x, y:pos.y, z:pos.z});
        if (!block) continue;
        if (pos.copper) {
            if (entity.location.y >= pos.y) continue;
            const bag = buffer(block, true);
            if (bag) collect(entity, bag);
            continue;
        }
        const container = block.getComponent("minecraft:inventory")?.container;
        const stack = entity.getComponent("minecraft:item")?.itemStack;
        if (!container || !stack) continue;
        const rest = container.addItem(stack);
        if (rest && rest.amount === stack.amount) continue;
        const where = entity.location;
        entity.remove();
        if (rest) dim.spawnItem(rest, where);
    }
}
