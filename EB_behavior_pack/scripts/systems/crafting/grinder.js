import { ItemStack, MolangVariableMap, system } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { safeGetBlock } from "../../lib/blocks.js";
import { ADJACENT_OFFSETS } from "../../lib/hell_core.js";
import { buffer, locked, transfer, variants } from "../../lib/copper_storage.js";
import { grindRecipe, detonates, unstable } from "../../lib/grinding.js";

const active = "enormousbedrock:grinding";
const normals = {
    north: [0,0,-1], south: [0,0,1], east: [1,0,0],
    west: [-1,0,0], up: [0,1,0], down: [0,-1,0]
};

function productsFor(input) {
    // Núcleo pesado e netherita resistem à moagem e voltam com os dados originais.
    if (unstable(input.typeId)) {
        const single = input.clone();
        single.amount = 1;
        return [single];
    }
    const products = [];
    for (const [id, count] of grindRecipe(input.typeId)) {
        let remaining = count;
        while (remaining > 0) {
            const stack = new ItemStack(id);
            stack.amount = Math.min(stack.maxAmount, remaining);
            remaining -= stack.amount;
            products.push(stack);
        }
    }
    return products;
}

function eject(dim, mouth, direction, stacks) {
    const drops = [];
    try {
        for (const stack of stacks) {
            const entity = dim.spawnItem(stack, mouth);
            drops.push(entity);
            // A pilha já foi entregue mesmo se o motor não aceitar o impulso.
            try { entity.applyImpulse(direction); } catch {}
        }
    } catch (error) {
        for (const entity of drops) if (entity.isValid) entity.remove();
        throw error;
    }
}

function detonate(block, input, rest, products, mouth, direction) {
    const dim = block.dimension;
    const center = block.center();
    const original = block.permutation;
    const { explosionRadius, breaksBlocks } = CONFIG.grinder;
    const range = 2 * explosionRadius + 2;
    const protectedDrops = [];
    let removed = false;
    try {
        // A API de explosão não oferece imunidade seletiva a itens. Afaste apenas
        // as entidades de item ao alcance e devolva as mesmas entidades após a onda.
        const sign = center.y + range + 2 < dim.heightRange.max ? 1 : -1;
        for (const entity of dim.getEntities({type:"minecraft:item",location:center,maxDistance:range})) {
            const location = entity.location;
            entity.teleport({...location,y:center.y + sign * (range + 1)});
            protectedDrops.push({entity,location});
        }
        buffer(block).setItem(0,undefined);
        // Remoção direta, sem a tabela de saque do triturador.
        block.setType("minecraft:air");
        removed = true;
        if (!dim.createExplosion(center, explosionRadius, {breaksBlocks, causesFire:false}))
            throw new Error("Explosion canceled");
    } catch (error) {
        if (removed) block.setPermutation(original);
        buffer(block).setItem(0,input);
        if (unloaded(error)) block.setPermutation(original.withState(active,"idle"));
        else console.warn("[grinder] " + error);
        return;
    } finally {
        for (const {entity,location} of protectedDrops) {
            try {
                if (entity.isValid) entity.teleport(location);
            } catch (error) {
                // Uma entidade descarregada não pode interromper a entrega das outras.
                console.warn("[grinder] " + error);
            }
        }
    }
    // Nunca exponha o produto ou o saldo da pilha à própria explosão.
    const stacks = rest ? [...products,rest] : products;
    try { eject(dim,mouth,direction,stacks); }
    catch {
        for (const stack of stacks) dim.spawnItem(stack,center);
    }
}

function pullFromHopper(block, bag) {
    if (!bag || bag.getItem(0)) return;
    const {x,y,z} = block.location;
    for (const offset of ADJACENT_OFFSETS) {
        const hopper = safeGetBlock(block.dimension,x+offset.x,y+offset.y,z+offset.z);
        if (!hopper) continue;
        if (hopper.typeId === "minecraft:hopper") {
            if (hopper.permutation.getState("toggle_bit") || hopper.getRedstonePower()) continue;
        } else if (!variants.has(hopper.typeId) || locked(hopper)) continue;
        if (transfer(buffer(hopper),bag)) return;
    }
}

function unloaded(error) {
    return error?.name==="LocationInUnloadedChunkError" ||
        String(error).includes("LocationInUnloadedChunkError");
}

// O sinal pode chegar antes de a região da boca aceitar entidades.
// Nesse caso o próximo tick ainda deve poder processar a mesma subida.
function pulse({block, powerLevel}) {
    const dim=block.dimension;
    const powered = powerLevel > 0;
    const perm = block.permutation;
    if ((perm.getState(active) === "running") === powered) return;
    const [dx,dy,dz] = normals[block.permutation.getState("minecraft:block_face")];
    const {x,y,z} = block.center();
    const mouth = {x:x+dx*0.8, y:y+dy*0.8, z:z+dz*0.8};
    const direction = {x:dx*0.22, y:dy*0.22, z:dz*0.22};
    if (powered && dim.isChunkLoaded?.(mouth)===false) return;
    block.setPermutation(perm.withState(active, powered ? "running" : "idle"));
    if (!powered) return;
    const bag = buffer(block);
    pullFromHopper(block,bag);
    const input = bag?.getItem(0);
    if (!input) return;
    let products;
    try {
        products = input.typeId === "minecraft:lodestone" && block.typeId === "enormousbedrock:grinder"
            ? [] : productsFor(input);
    } catch (error) {
        // Mundos anteriores à bola de gelo mantêm o bloco de gelo na entrada.
        if (!input.typeId.endsWith("ice")) console.warn("[grinder] " + error);
        return;
    }
    const rest = input.amount > 1 ? input.clone() : undefined;
    if (rest) rest.amount--;
    if (detonates(input.typeId,block.typeId)) {
        detonate(block,input,rest,products,mouth,direction);
        return;
    }
    bag.setItem(0, rest);
    try {
        if (input.typeId === "minecraft:experience_bottle") {
            // O projétil vanilla concede o XP no impacto, sem criar um item coletável.
            const bottle = dim.spawnEntity("minecraft:xp_bottle",mouth);
            try { bottle.getComponent("minecraft:projectile").shoot({x:0,y:-0.5,z:0}); }
            catch (error) {
                if (bottle.isValid) bottle.remove();
                throw error;
            }
        } else eject(dim,mouth,direction,products);
    }
    catch (error) {
        bag.setItem(0,input);
        if (unloaded(error)) block.setPermutation(perm.withState(active,"idle"));
        else console.warn("[grinder] " + error);
        return;
    }
    const vars = new MolangVariableMap();
    vars.setVector3("variable.direction", direction);
    try { dim.playSound("block.grindstone.use", mouth, { volume: 0.55, pitch: 0.8 }); } catch {}
    try { dim.spawnParticle("minecraft:basic_crit_particle", mouth, vars); } catch {}
}

function update({block,powerLevel=undefined}) {
    try {
        if (!block.isValid || block.dimension.isChunkLoaded?.(block.location)===false) return;
        const level=powerLevel ?? block.getRedstonePower();
        if (level!==undefined) pulse({block,powerLevel:level});
    } catch (error) {
        if (!unloaded(error)) throw error;
    }
}

system.beforeEvents.startup.subscribe(({blockComponentRegistry}) => {
    blockComponentRegistry.registerCustomComponent("enormousbedrock:grinder_pulse", {
        beforeOnPlayerPlace(event) {
            if (!event.player) return;
            const {x,y,z} = event.player.getViewDirection();
            // A boca aponta contra o eixo predominante da mira.
            let face = z > 0 ? "north" : "south";
            if (Math.abs(x) > Math.abs(z)) face = x > 0 ? "west" : "east";
            if (Math.abs(y) > Math.max(Math.abs(x),Math.abs(z))) face = y > 0 ? "down" : "up";
            event.permutationToPlace = event.permutationToPlace.withState("minecraft:block_face",face);
        },
        onRedstoneUpdate:update,
        onTick:update
    });
});
