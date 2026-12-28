import { ItemStack, system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { buffer } from "../../lib/copper_storage.js";

const cutter = "enormousbedrock:wood_cutter";
const selector = "enormousbedrock:cut_";
const families = new Map();
const oak = {door:"wooden_door", button:"wooden_button", pressure_plate:"wooden_pressure_plate",
    fence_gate:"fence_gate", trapdoor:"trapdoor"};
for (const wood of ["oak","spruce","birch","jungle","acacia","dark_oak","mangrove","cherry","pale_oak","crimson","warped","bamboo","poplar"]) {
    const nether = wood === "warped" || wood === "crimson";
    const types = wood === "bamboo" ? ["block"] : nether ? ["stem","hyphae"] : ["log","wood"];
    for (const type of types) {
        for (const prefix of ["","stripped_"]) families.set("minecraft:" + prefix + wood + "_" + type,wood);
    }
    families.set("minecraft:" + wood + "_planks",wood);
}

function recipes(input) {
    const wood = families.get(input);
    if (!wood) return [];
    const plank = input.endsWith("_planks");
    const n = wood === "bamboo" ? 2 : 4;
    const parts = {planks:n, slab:2*n, stairs:n, fence:n/2, fence_gate:1, door:n/2, trapdoor:1,
        pressure_plate:n/2, button:n, sign:n/2, hanging_sign:1, shelf:1};
    if (wood === "bamboo") Object.assign(parts,{mosaic:n,mosaic_slab:2*n,mosaic_stairs:n,raft:1,chest_raft:1});
    else if (wood !== "warped" && wood !== "crimson") Object.assign(parts,{boat:1,chest_boat:1});
    const result = [];
    for (const [part,count] of Object.entries(parts)) {
        if (plank && part === "planks") continue;
        const id = wood === "oak" && oak[part] || wood + "_" + part;
        result.push({
            product:new ItemStack("minecraft:" + id,plank ? Math.max(1,count/n) : count),
            count:plank ? Math.max(1,n/count) : 1
        });
    }
    const single = name => result.push({product:new ItemStack(name),count:1});
    if (!plank && !input.startsWith("minecraft:stripped_")) single(input.replace("minecraft:","minecraft:stripped_"));
    if (input.endsWith("_log") || input.endsWith("_stem")) {
        const bark = input.replace(/_log$/,"_wood").replace(/_stem$/,"_hyphae");
        single(bark);
        if (!input.startsWith("minecraft:stripped_")) single(bark.replace("minecraft:","minecraft:stripped_"));
    }
    return result;
}

export function cuts(input) {
    return recipes(input).map(entry => entry.product);
}

// A coleção container_items tem entrada, saída e 18 seletores sem valor de fabricação.
// Só a saída contém o produto real. Uma reserva cobre inclusive retirada parcial ou por funil.
const sessions = new Map();
const address = ({dimension,location:{x,y,z}}) => [dimension.id,x,y,z].join("/");
const isChoice = stack => stack?.typeId.startsWith(selector);
const choiceId = product => selector + product.typeId.slice(10);

// transferItem atualiza o servidor, mas no cliente 26.71 as pilhas podem
// permanecer invisíveis até a próxima interação. Grave pelo inventário do jogador.
function returnSlot(s,box,index) {
    const item = box.getItem(index);
    if (!item) return;
    const bag = s.player.isValid && s.player.getComponent("minecraft:inventory")?.container;
    if (bag) {
        const extra = bag.addItem(item);
        box.setItem(index,extra);
        if (!extra) {
            console.log(`[EB Cortador] espaço ${index} -> inventário, ${item.amount} x ${item.typeId}`);
            return;
        }
    }
    const rest = box.getItem(index);
    if (!rest) return;
    s.block.dimension.spawnItem(rest,s.block.center());
    box.setItem(index);
}

function sameStack(a,b) {
    return a && b && a.typeId === b.typeId && a.nameTag === b.nameTag;
}

function reconcile(s,box) {
    const output = box.getItem(1);
    if (!sameStack(output,s.remainder)) s.remainder = undefined;
    if (s.preview && (!sameStack(output,s.preview) || output.amount !== s.preview.amount)) {
        // As tábuas de uma retirada parcial também são uma entrada válida.
        // Deixe o restante na saída até que o jogador o retire.
        if (sameStack(output,s.preview)) s.remainder = output;
        s.preview = s.paid = undefined;
        s.block.dimension.playSound("use.wood",s.block.center());
    }
}

function release(s,box) {
    if (!s.paid) return;
    const input = box.getItem(0);
    const paid = s.paid;
    // Troque a prévia intacta pela própria reserva antes de movimentar a pilha.
    box.setItem(1,paid);
    s.paid = s.preview = undefined;
    if (!input) box.swapItems(1,0,box);
    else if (input.isStackableWith(paid) && input.amount + paid.amount <= input.maxAmount) {
        input.amount += paid.amount;
        box.setItem(0,input);
        box.setItem(1);
    } else returnSlot(s,box,1);
}

// Shift e a interface genérica do jogo podem colocar madeira em qualquer célula.
// Preserve a pilha, inclusive nome e metadados, e nunca fabrique só por depositar.
function routeDeposits(s,box) {
    let displaced = false;
    const input = box.getItem(0);
    if (input && !families.has(input.typeId)) {
        returnSlot(s,box,0);
        displaced = true;
    }
    for (let i=1;i<box.size;i++) {
        if (i === 1 && (s.preview || s.remainder)) continue;
        const item = box.getItem(i);
        if (!item || isChoice(item)) continue;
        if (i >= 2 && !s.paid && !box.getItem(0) && families.has(item.typeId)) {
            box.swapItems(i,0,box);
            console.log(`[EB Cortador] espaço ${i} -> entrada, ${item.amount} x ${item.typeId}`);
        } else returnSlot(s,box,i);
        displaced = true;
    }
    return displaced;
}

function offer(s,box,{product,count}) {
    const input = box.getItem(0);
    if (!input || box.getItem(1)) return;
    if (input.amount < count) return;
    const paid = input.clone();
    paid.amount = count;
    const rest = input.clone();
    if (input.amount > count) rest.amount -= count;
    box.setItem(0,input.amount === count ? undefined : rest);
    try {
        box.setItem(1,product);
    } catch (error) {
        box.setItem(0,input);
        throw error;
    }
    s.preview = product;
    s.paid = paid;
}

function removeChoice(player) {
    if (!player.isValid) return;
    const cursor = player.getComponent("minecraft:cursor_inventory");
    if (isChoice(cursor?.item)) {
        const id = cursor.item.typeId;
        cursor.clear();
        return id;
    }
}

function refresh(s,box) {
    reconcile(s,box);
    let picked = removeChoice(s.player) ?? s.picked;
    for (const index of [0,1]) {
        const misplaced = box.getItem(index);
        if (isChoice(misplaced)) {
            box.setItem(index);
            picked = misplaced.typeId;
        }
    }
    s.picked = undefined;
    if (routeDeposits(s,box)) {
        // Trocar madeira por um ícone no cursor não é um pedido de corte.
        picked = undefined;
        s.dirty = true;
    }
    const input = box.getItem(0);
    if (s.paid && input && !input.isStackableWith(s.paid)) {
        release(s,box);
        s.selected = undefined;
    }
    const id = input?.typeId ?? s.paid?.typeId;
    if (id !== s.id) {
        s.id = id;
        s.selected = undefined;
        s.list = recipes(id).map(entry => ({...entry,button:choiceId(entry.product)}));
        s.dirty = true;
    }
    const choice = picked && s.list.find(entry => entry.button === picked);
    if (choice && id) {
        release(s,box);
        s.selected = choice === s.selected ? undefined : choice;
    }
    if (s.selected && !s.paid) offer(s,box,s.selected);

    const available = (box.getItem(0)?.amount ?? 0) + (s.paid?.amount ?? 0);
    if (s.stock !== available) s.dirty = true;
    s.stock = available;
    if (!s.dirty && !picked && box.emptySlotsCount === s.empty) return;
    const visible = s.list.filter(entry => entry.count <= available);
    for (let i=2;i<box.size;i++) {
        const entry = visible[i-2];
        const target = entry?.button;
        const here = box.getItem(i);
        if (here?.typeId === target) continue;
        if (here && !isChoice(here)) continue;
        if (!target) {
            if (here) box.setItem(i);
            continue;
        }
        const icon = new ItemStack(target);
        icon.setLore([{rawtext:[{text:entry.product.amount + " × "},{translate:entry.product.localizationKey}]}]);
        box.setItem(i,icon);
    }
    if (s.dirty && id) console.log(`[EB Cortador] ${available} x ${id}, ${visible.length} cortes`);
    s.dirty = false;
    s.empty = box.emptySlotsCount;
}

function finish(s) {
    sessions.delete(s.key);
    removeChoice(s.player);
    if (!s.block.isValid || s.block.typeId !== cutter) return;
    const box = buffer(s.block);
    if (!box) return;
    reconcile(s,box);
    release(s,box);
    for (let i=0;i<box.size;i++) {
        const item = box.getItem(i);
        if (!item) continue;
        if (isChoice(item)) box.setItem(i);
        else returnSlot(s,box,i);
    }
}

function start(block,player) {
    if (block.typeId !== cutter || player?.typeId !== "minecraft:player") return;
    const key = address(block);
    if (sessions.has(key)) return;
    for (const previous of sessions.values()) if (previous.player.id === player.id) finish(previous);
    sessions.set(key,{key,block,player,list:[],dirty:true});
    console.log("[EB Cortador] sessão aberta");
}

// Os clientes 26.70+ fornecem os eventos de abertura e fechamento. Em versões
// anteriores a distância continua encerrando a sessão de um contêiner aberto.
const events = world.afterEvents;
events["blockContainerOpened"]?.subscribe(({block,openSource}) => start(block,openSource.entity));
events["blockContainerClosed"]?.subscribe(({block,closeSource}) => {
    const s = sessions.get(address(block));
    if (!s || (closeSource.entity && s.player.id !== closeSource.entity.id)) return;
    console.log("[EB Cortador] fechamento recebido");
    // Espere o cliente encerrar a transação do cursor antes de devolver as pilhas.
    s.closing = true;
    system.runTimeout(() => {
        if (sessions.get(s.key) === s) finish(s);
    },3);
});
world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {block,player} = event;
    if (event.cancel || block.typeId !== cutter || player.isSneaking) return;
    const current = sessions.get(address(block));
    if (current && (current.closing || current.player.id !== player.id)) {
        event.cancel = true;
        return;
    }
    if (events["blockContainerOpened"] || !event.isFirstEvent) return;
    const {dimension,location:{x,y,z}} = block;
    system.run(() => {
        const target = safeGetBlock(dimension,x,y,z);
        if (target && player.isValid) start(target,player);
    });
});

world.afterEvents.playerInventoryItemChange.subscribe(({player,itemStack,slot}) => {
    if (!isChoice(itemStack)) return;
    const bag = player.getComponent("minecraft:inventory")?.container;
    if (bag?.getItem(slot)?.typeId !== itemStack.typeId) return;
    bag.setItem(slot);
    for (const s of sessions.values()) if (s.player.id === player.id) s.picked = itemStack.typeId;
});
world.afterEvents.entitySpawn.subscribe(({entity}) => {
    if (entity.isValid && entity.typeId === "minecraft:item" && isChoice(entity.getComponent("minecraft:item")?.itemStack)) entity.remove();
});

system.runInterval(() => {
    for (const s of sessions.values()) {
        const {player,block} = s;
        if (!block.isValid || block.typeId !== cutter || !player.isValid || player.dimension.id !== block.dimension.id) {
            finish(s);
            continue;
        }
        const {x,y,z} = block.center();
        const p = player.location;
        if ((p.x-x)**2 + (p.y-y)**2 + (p.z-z)**2 > 64) {
            finish(s);
            continue;
        }
        const box = buffer(block);
        if (box && !s.closing) refresh(s,box);
    }
},1);
