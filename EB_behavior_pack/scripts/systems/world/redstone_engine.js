import { system, world, GameMode } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";

const engine = "enormousbedrock:redstone_engine";
const phase = "enormousbedrock:phase";
const standby = "enormousbedrock:standby";
const rear = { north:[0,1], south:[0,-1], east:[-1,0], west:[1,0] };

// Só as grades recebem energia. Repetidores e comparadores têm saída horizontal.
function poweredInput(input, facing) {
    if (!input || input.isAir) return false;
    switch (input.typeId) {
        case "minecraft:redstone_block":
        case "minecraft:redstone_torch":
            return true;
        case "minecraft:lever":
            return input.permutation.getState("open_bit");
        case "minecraft:redstone_wire":
            return input.permutation.getState("redstone_signal") > 0;
        case "minecraft:powered_repeater":
        case "minecraft:powered_comparator":
            return !!facing && input.permutation.getState("minecraft:cardinal_direction") === facing;
        case "minecraft:unpowered_repeater":
        case "minecraft:unpowered_comparator":
        case "minecraft:unlit_redstone_torch":
            return false;
        default:
            return input.getRedstonePower() > 0;
    }
}

// Cada fase dura dois ticks. A lâmpada Bedrock leva seis para apagar.
const sequence = {idle:"high", high:"low", low:"low2", low2:"low3", low3:"low4", low4:"high"};

function tick({block}) {
    const perm = block.permutation;
    const facing = perm.getState("minecraft:cardinal_direction");
    const [dx,dz] = rear[facing];
    const {x,y,z} = block.location;
    const input = safeGetBlock(block.dimension,x+dx,y,z+dz);
    const powered = poweredInput(input,facing)
        || poweredInput(safeGetBlock(block.dimension,x,y+1,z),null)
        || poweredInput(safeGetBlock(block.dimension,x,y-1,z),null);
    const state = perm.getState(phase);
    const next = powered ? sequence[state] : "idle";
    if (state !== next) block.setPermutation(perm.withState(phase,next));
}

system.beforeEvents.startup.subscribe(({blockComponentRegistry}) => {
    blockComponentRegistry.registerCustomComponent(engine,{onTick:tick, onPlayerInteract:toggle});
});

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {player,block} = event;
    if (event.cancel || block.typeId !== engine || player.isSneaking) return;
    event.cancel = true;
    if (event.isFirstEvent) toggle(event);
});

const pending = new Set();
function toggle({player = undefined,block}) {
    if (!player || player.isSneaking || pending.has(player.id)) return;
    const id = player.id;
    pending.add(id);
    const {dimension,location:{x,y,z}} = block;
    system.run(() => {
        pending.delete(id);
        if (!player.isValid || player.dimension.id !== dimension.id || player.getGameMode() === GameMode.Spectator) return;
        const live = safeGetBlock(dimension,x,y,z);
        if (live?.typeId !== engine) return;
        const on = !live.permutation.getState(standby);
        live.setPermutation(live.permutation.withState(standby,on));
        player.onScreenDisplay.setActionBar({translate:on ? "eb.engine.on" : "eb.engine.off"});
    });
}
