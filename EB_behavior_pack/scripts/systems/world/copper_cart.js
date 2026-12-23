import { system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { gather, pull, pushUp } from "../../lib/copper_storage.js";

const CART = "enormousbedrock:copper_hopper_minecart";
const carts = new Map();
const track = ({entity}) => {
    if (entity.isValid && entity.typeId === CART) carts.set(entity.id, {entity, input:0, output:0});
};
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entitySpawn.subscribe(track);

// rail_direction do Bedrock. O comprimento de geometry.minecart.v1.8 fica no eixo X.
// A curva usa a tangente central. A rotação Z do modelo tem sinal oposto à subida.
const rails = new Set(["minecraft:rail", "minecraft:golden_rail", "minecraft:detector_rail", "minecraft:activator_rail"]);
const pose = [
    [90, 0], [0, 0],                      // norte-sul, leste-oeste
    [0, -45], [0, 45], [90, 45], [90, -45], // sobe a leste, oeste, norte, sul
    [-45, 0], [45, 0], [-45, 0], [45, 0]  // SE, SO, NO, NE
];

function orient(cart, rail) {
    const state = rail.permutation.getState("rail_direction");
    if (!Number.isInteger(state) || !pose[state] || state === cart.state) return;
    let [yaw, slope] = pose[state];
    // Os dois extremos são iguais. Preserve a frente mais próxima ao inverter a marcha.
    const previous = cart.yaw ?? cart.entity.getProperty("enormousbedrock:track_yaw") ?? 0;
    const delta = yaw - previous;
    if (Math.abs(delta) > 90) {
        yaw -= Math.sign(delta) * 180;
        slope = -slope;
    }
    if (yaw > 180) yaw -= 360;
    if (yaw < -180) yaw += 360;
    if (yaw !== previous) cart.entity.setProperty("enormousbedrock:track_yaw", yaw);
    if (slope !== cart.slope) cart.entity.setProperty("enormousbedrock:track_slope", slope);
    cart.yaw = yaw;
    cart.slope = slope;
    cart.state = state;
}

// O carrinho pode atravessar uma estação inteira em menos de oito ticks.
// Limite as transferências bem-sucedidas sem ignorar mudanças de célula.
function visit(cart, tick) {
    const {entity} = cart;
    const dim = entity.dimension;
    const pos = entity.location;
    const x = Math.floor(pos.x), y = Math.floor(pos.y), z = Math.floor(pos.z);
    let rail = safeGetBlock(dim,x,y,z);
    if (!rail) return;
    // No topo da rampa, os pés podem estar uma célula acima do trilho.
    if (!rails.has(rail.typeId)) {
        const below = safeGetBlock(dim,x,y-1,z);
        if (below && rails.has(below.typeId)) rail = below;
    }
    if (rails.has(rail.typeId)) orient(cart, rail);
    // A direção precisa de cada tick em curvas curtas. Mantenha o ritmo da automação.
    if (tick % 2 || (tick < cart.input && tick < cart.output)) return;
    if (rail.typeId === "minecraft:activator_rail" &&
        (rail.permutation.getState("rail_data_bit") || rail.getRedstonePower() > 0)) return;
    const bag = entity.getComponent("minecraft:inventory")?.container;
    if (!bag) return;
    if (tick >= cart.input && (gather(dim,x,y,z,bag) || pull(dim,x,y,z,bag))) cart.input = tick + 8;
    if (tick >= cart.output && bag.emptySlotsCount !== bag.size && pushUp(dim,x,y,z,bag))
        cart.output = tick + 8;
}

system.runInterval(() => {
    for (const [id, cart] of carts) {
        if (!cart.entity.isValid) {
            carts.delete(id);
            continue;
        }
        try { visit(cart, system.currentTick); }
        catch (error) {
            if (!["InvalidEntityError","InvalidContainerError","LocationInUnloadedChunkError","ContainerRulesError"].includes(error.name))
                throw error;
        }
    }
}, 1);
