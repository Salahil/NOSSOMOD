import { world, system } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { ideal, getToolKind, isCreative } from "../../lib/durability.js";

const D=CONFIG.durability;
const slots=["Head","Chest","Legs","Feet"];
const thermal=id=>id.includes("netherite_") ? 0 : D.heat*(id.includes("golden_")?3:1);
const blast=id=>id.includes("netherite_")?10:id.includes("diamond_")?16:
    /(?:iron|chainmail)_/.test(id)?24:id.includes("copper_")?30:36;

function wear(player,slot,amount){
    const equip=player.getComponent("equippable");
    const piece=equip?.getEquipment(slot);
    const d=piece?.getComponent("minecraft:durability");
    if(!d) return;
    const extra=amount(piece.typeId,piece);
    if(!extra) return;
    if(d.damage+extra>=d.maxDurability){
        equip.setEquipment(slot,undefined);
        player.playSound("random.break");
    }else{
        d.damage+=extra;
        equip.setEquipment(slot,piece);
    }
}
world.afterEvents.playerBreakBlock.subscribe(({player,itemStackAfterBreak:item,brokenBlockPermutation:block})=>{
    if(!item || isCreative(player)) return;
    const kind=getToolKind(item.typeId);
    if(kind && !ideal(block,kind))
        wear(player,"Mainhand",id=>id===item.typeId?D.wrongUseExtraDamage:0);
});

world.afterEvents.entityHurt.subscribe(({hurtEntity:p,damageSource:source})=>{
    if(p.typeId!=="minecraft:player" || !p.isValid || isCreative(p)) return;
    const id=source.damagingEntity?.typeId;
    const explosion=["entityExplosion","blockExplosion"].includes(source.cause);
    const fire=source.cause==="lava" || ["minecraft:ghast","minecraft:blaze","minecraft:magma_cube"].includes(id) ||
        ["minecraft:fireball","minecraft:small_fireball"].includes(source.damagingProjectile?.typeId);
    if(!explosion && !fire && id!=="minecraft:slime") return;
    for(const slot of slots) wear(p,slot,type=>(explosion?blast(type):0)+(fire?thermal(type):0)+
        (id==="minecraft:slime"?D.corrosion:0));
});

world.afterEvents.entityHitEntity.subscribe(({damagingEntity:p,hitEntity:target})=>{
    if(p.typeId!=="minecraft:player" || !p.isValid || isCreative(p)) return;
    const slime=target.typeId==="minecraft:slime";
    if(!slime && !["minecraft:magma_cube","minecraft:fireball"].includes(target.typeId)) return;
    wear(p,"Mainhand",id=>getToolKind(id) || /(?:trident|spear|mace|jackhammer|bow)$/.test(id)
        ? (slime?D.corrosion:thermal(id)) : 0);
});

let nextWater=D.waterInterval, waterCycles=0;
system.runInterval(()=>{
    const waterTick=system.currentTick>=nextWater;
    if(waterTick){ nextWater=system.currentTick+D.waterInterval; waterCycles++; }
    for(const p of world.getPlayers()){
        if(isCreative(p)) continue;
        const burning=(p.getComponent("onfire")?.onFireTicksRemaining??0)>0;
        const wet=p.isInWater && waterTick;
        if(!burning && !wet) continue;
        for(const slot of slots) wear(p,slot,id=>(burning?thermal(id):0)+
            (wet?(id.includes("copper_")?6:id.includes("iron_")?1:id.includes("netherite_") && waterCycles%4===0?1:0):0));
    }
},10);
