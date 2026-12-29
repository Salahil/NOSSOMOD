import { world, system, GameMode, ItemStack, EntityDamageCause } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { safeGetBlock } from "../../lib/blocks.js";
import { inventory, gearName } from "../../lib/station_inventory.js";
import { key, ranks, material, level, recipe, plan, baseId } from "../../lib/temper.js";
import { forgeOutput } from "../../lib/forge_output.js";

const forge = "enormousbedrock:forge";
const lit = /** @type {any} */ ("enormousbedrock:lit");
const busy = new Set();

function ready(block) {
    const {dimension,location:{x,y,z}} = block;
    let water=false, anvil=false;
    for (const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
        const near = safeGetBlock(dimension,x+a,y+b,z+c);
        if (!near) continue;
        // Aceitar intacta ou com desgaste intermediário.
        if (near.typeId==="minecraft:anvil" || near.typeId==="minecraft:chipped_anvil") anvil=true;
        if (near.typeId==="minecraft:cauldron" && near.permutation.getState("cauldron_liquid")==="water"
            && near.permutation.getState("fill_level")===6) water=true;
    }
    return [!!block.permutation.getState(lit),water,anvil];
}

function live(player, block) {
    if (!player.isValid || !block.isValid || block.typeId!==forge ||
        player.dimension.id!==block.dimension.id || player.getGameMode()===GameMode.Spectator) return false;
    const {x,y,z}=block.center(), p=player.location;
    return Math.hypot(x-p.x,y-p.y,z-p.z)<=6;
}

const tr = id => ({translate:"eb.forge."+id});
function temper(bag, slot, item, changes, rank) {
    const output=forgeOutput(item,rank+1);
    output.setDynamicProperty(key,rank+1);
    output.setDynamicProperty("enormousbedrock:temper_id",system.currentTick+"-"+Math.random());
    const paid=[];
    try {
        for (const change of changes) {
            const rest=change.item.clone();
            const last=change.take===rest.amount;
            if (!last) rest.amount-=change.take;
            bag.setItem(change.slot,last ? undefined : rest);
            paid.push(change);
        }
        bag.setItem(slot,output);
    } catch (error) {
        for (const change of paid) bag.setItem(change.slot,change.item);
        throw error;
    }
}

function price(rows) {
    if (!rows.length) return "—";
    const rawtext=[];
    for (const [i,row] of rows.entries()) {
        rawtext.push({text:(i ? "\n" : "")+(row.remaining ? "§c" : "§a")+row.amount+" × "},tr(row.id));
    }
    return {rawtext};
}

function forgeIcon(piece) {
    if (!piece) return "";
    if (piece.typeId==="minecraft:shield") return "textures/ui/forge_shield";
    return "textures/items/"+baseId(piece).slice(10).replace(/^golden_/,"gold_");
}

async function show(player,block) {
    let slot=player.selectedSlotIndex;
    let first=true;
    while (live(player,block)) {
        const bag=player.getComponent("minecraft:inventory")?.container;
        if (!bag) return;
        const all=inventory(bag);
        const options=all.filter(e=>material(e.item));
        // Atualizar também peças V que já não passam pela cobrança.
        if (first) {
            first=false;
            for (const entry of options) {
                const old=entry.item;
                if (!level(old) || old.getDynamicProperty("enormousbedrock:temper_format")===1) continue;
                try {
                    const updated=forgeOutput(old,level(old));
                    bag.setItem(entry.slot,updated);
                    entry.item=updated;
                } catch (error) {
                    console.warn("Forja: preservada peça antiga "+old.typeId+" "+error);
                }
            }
        }
        const index=Math.max(0,options.findIndex(e=>e.slot===slot));
        const piece=options[index]?.item;
        if (piece) slot=options[index].slot;
        const rank=level(piece), costs=recipe(material(piece),rank);
        const preview=plan(all,costs);
        const conditions=ready(block);
        const status=["heat","water","anvil"].flatMap((name,i)=>[
            {text:conditions[i] ? "§a+ " : "§c- "},tr(name),{text:"   "}]);
        const action=!piece ? "empty" : rank>=5 ? "max" : !conditions.every(Boolean) ? "setup" :
            !preview.complete ? "missing" : "temper";
        const form=new ActionFormData().title("§0EB:F")
            .button("<").button(">").button(tr(action))
            .button(piece ? gearName(piece) : tr("empty"),forgeIcon(piece))
            .button({rawtext:[tr("level"),{text:"  "+ranks[rank]+" / V"}]})
            .button(price(preview.rows))
            .button({rawtext:status}).button("X");
        const reply=await form.show(player);
        if (reply.canceled || !live(player,block)) return;
        const pick=reply.selection;
        if ((pick===0 || pick===1) && options.length) {
            slot=options[(index+(pick===0?-1:1)+options.length)%options.length].slot;
            continue;
        }
        if (pick===undefined || pick>=7) return;
        if (pick!==2 || action!=="temper") continue;
        const now=bag.getItem(slot);
        if (!now || now.typeId!==piece.typeId || now.nameTag!==piece.nameTag ||
            level(now)!==rank || !ready(block).every(Boolean)) continue;
        const payment=plan(inventory(bag),costs);
        if (!payment.complete) continue;
        temper(bag,slot,now,payment.changes,rank);
        block.dimension.playSound("block.anvil.use",block.center());
    }
}

world.beforeEvents.playerInteractWithBlock.subscribe(event=>{
    const {block,player}=event;
    if (event.cancel || block.typeId!==forge) return;
    const id=event.itemStack?.typeId;
    const lava=id==="minecraft:lava_bucket", water=id==="minecraft:water_bucket";
    if (player.isSneaking && !lava && !water) return;
    event.cancel=true;
    if (!event.isFirstEvent || busy.has(player.id)) return;
    const who=player.id, slot=player.selectedSlotIndex;
    busy.add(who);
    system.run(async()=>{
        try {
            if (!live(player,block)) return;
            if (!lava && !water) return await show(player,block);
            const bag=player.getComponent("minecraft:inventory")?.container;
            const held=bag?.getItem(slot);
            if (held?.typeId!==id || player.selectedSlotIndex!==slot || block.permutation.getState(lit)===lava) return;
            const creative=player.getGameMode()===GameMode.Creative;
            const next=block.permutation.withState(lit,lava);
            if (!creative) bag.setItem(slot,new ItemStack("minecraft:bucket"));
            try { block.setPermutation(next); }
            catch (error) { if (!creative) bag.setItem(slot,held); throw error; }
            block.dimension.playSound(lava?"bucket.empty_lava":"random.fizz",block.center());
        } finally { busy.delete(who); }
    });
});

system.beforeEvents.startup.subscribe(({blockComponentRegistry})=>{
    blockComponentRegistry.registerCustomComponent(forge,{onTick({block}) {
        if (!block.permutation.getState(lit)) return;
        const {x,y,z}=block.location;
        for (const entity of block.dimension.getEntities({location:block.center(),maxDistance:1.3})) {
            if (!entity.getComponent("minecraft:health")) continue;
            const p=entity.location;
            if (Math.abs(p.x-x-.5)>.375 || Math.abs(p.z-z-.5)>.375 ||
                p.y<y+0.68 || p.y>=y+1) continue;
            if (entity.typeId==="minecraft:player" &&
                [GameMode.Creative,GameMode.Spectator].includes(/** @type {import("@minecraft/server").Player} */ (entity).getGameMode())) continue;
            entity.applyDamage(4,{cause:EntityDamageCause.lava});
            if (entity.isValid) entity.setOnFire(8);
        }
    }});
});
