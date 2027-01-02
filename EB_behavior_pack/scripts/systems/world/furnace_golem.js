import { ItemStack, system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { isCreative } from "../../lib/durability.js";

const FURNACE="enormousbedrock:furnace_golem", LIT="enormousbedrock:lit";
const coolants=new Set(["ice","packed_ice","blue_ice","frosted_ice","water_bucket",
    "powder_snow_bucket","snow","snow_layer","powder_snow"].map(id=>"minecraft:"+id));
const reserve="eb:lift_ticks";
const fuelTicks=new Map([["minecraft:coal",1200],["minecraft:coal_block",12000],["minecraft:lava_bucket",14400]]);
const fuels=new Set(["minecraft:flint_and_steel","minecraft:magma",...fuelTicks.keys()]);
const remaining=e=>Number(e.getDynamicProperty(reserve)??0);

world.afterEvents.playerPlaceBlock.subscribe(({block})=>{
    if(block.typeId!=="minecraft:carved_pumpkin") return;
    const {dimension,location:{x,y,z}}=block;
    const base=safeGetBlock(dimension,x,y-1,z);
    if(!base || !/^minecraft:(lit_)?(blast_)?furnace$/.test(base.typeId)) return;
    const inv=base.getComponent("minecraft:inventory")?.container;
    if(!inv || inv.emptySlotsCount!==inv.size) return;
    const top=block.permutation, bottom=base.permutation;
    try {
        block.setType("minecraft:air");
        base.setType("minecraft:air");
        dimension.spawnEntity(FURNACE,{x:x+.5,y:y-1,z:z+.5});
    } catch(err){
        base.setPermutation(bottom);
        block.setPermutation(top);
        throw err;
    }
});

function switchPower(target,lit){
    target.triggerEvent(lit?"eb:ignite":"eb:cool");
    if(lit) target.dimension.playSound("fire.ignite",target.location);
    else hiss(target);
}

function remainder(item){
    if(item.typeId.endsWith("_bucket")) return new ItemStack("minecraft:bucket");
    if(item.typeId==="minecraft:flint_and_steel"){
        const d=item.getComponent("minecraft:durability");
        if(!d || Math.random()*100>=d.getDamageChance(
            item.getComponent("minecraft:enchantable")?.getEnchantment("unbreaking")?.level ?? 0)) return item;
        if(d.damage+1>=d.maxDurability) return undefined;
        d.damage++;
        return item;
    }
    if(item.amount<=1) return undefined;
    item.amount--;
    return item;
}

world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
    const {target,player,itemStack}=event;
    if(event.cancel || target.typeId!==FURNACE || !itemStack) return;
    const id=itemStack.typeId, light=fuels.has(id);
    if(!light && !coolants.has(id)) return;
    event.cancel=true;
    const slot=player.selectedSlotIndex, ticks=fuelTicks.get(id);
    system.run(()=>{
        if(!target.isValid || !player.isValid || player.selectedSlotIndex!==slot ||
            target.dimension.id!==player.dimension.id || (!ticks && target.getProperty(LIT)===light) ||
            (light && target.isInWater)) return;
        const inv=player.getComponent("minecraft:inventory")?.container;
        const item=inv?.getItem(slot);
        if(item?.typeId!==id) return;
        if(!isCreative(player)) inv.setItem(slot,remainder(item));
        if(ticks){
            const total=remaining(target)+ticks;
            target.setDynamicProperty(reserve,total);
            player.onScreenDisplay.setActionBar({translate:"eb.furnace.fuel",with:[String(Math.ceil(total/20))]});
        }
        if(target.getProperty(LIT)!==light) switchPower(target,light);
    });
});

world.afterEvents.projectileHitEntity.subscribe(event=>{
    if(event.projectile.typeId!=="minecraft:snowball") return;
    const target=event.getEntityHit()?.entity;
    if(target?.isValid && target.typeId===FURNACE && target.getProperty(LIT)){
        target.playAnimation("animation.eb_furnace_golem.bufar");
        switchPower(target,false);
    }
});

const flights=new Map();
function hiss(e){
    e.dimension.playSound("enormousbedrock.furnace_hiss",e.location,{volume:1.6});
    const state=flights.get(e.id);
    if(state) state.hot=false;
}

export function fly(e,now){
    const hot=e.getProperty(LIT);
    let state=flights.get(e.id);
    if(!state){
        state={hot,rotor:0,fire:0};
        flights.set(e.id,state);
    }
    const v=e.getVelocity();
    if(!hot){
        state.lift=false;
        if(state.hot) hiss(e); // O sensor de água também desliga sem interação.
        if(!e.isOnGround && v.y>-.16) e.applyImpulse({x:0,y:-.18-Math.max(0,v.y),z:0});
        return;
    }
    state.hot=true;
    if(now>=state.fire){
        e.dimension.playSound("fire.fire",e.location,{volume:.48,pitch:1.13});
        state.fire=now+72;
    }
    if(now>=state.rotor){
        e.dimension.playSound("enormousbedrock.furnace_rotor",e.location,{volume:.66});
        state.rotor=now+20;
    }
    const fuel=remaining(e);
    if(state.lift!==(fuel>0)){
        state.lift=fuel>0;
        e.triggerEvent(state.lift?"eb:enable_lift":"eb:disable_lift");
    }
    const ground=e.dimension.getBlockFromRay(e.location,{x:0,y:-1,z:0},{maxDistance:1.99,includeLiquidBlocks:true});
    const altitude=ground ? e.location.y-(ground.block.location.y+ground.faceLocation.y) : Infinity;
    if(fuel>0 && altitude>1) e.setDynamicProperty(reserve,Math.max(0,fuel-4));
    if(!fuel && (altitude>1 || (altitude>.75 && v.y>0))){
        const descent=Math.min(.24,Math.max(.03,altitude-1)*.45);
        if(v.y>-descent) e.applyImpulse({x:0,y:-descent-v.y,z:0});
        if(altitude>1) return;
    }
    if(!e.getProperty("enormousbedrock:mobile")) return;
    if(e.getComponent("minecraft:rideable")?.getRiders().length) return;
    const p=e.dimension.getPlayers({location:e.location,closest:1})[0];
    const {x,y,z}=e.location;
    const dx=p?p.location.x-x:0, dz=p?p.location.z-z:0;
    const d=Math.hypot(dx,dz);
    const speed=Math.min(.19,Math.max(0,d-3.5)*.075);
    const dy=Math.min(p?p.location.y+.6-y:0,fuel?Infinity:1-altitude);
    const rise=Math.sign(dy)*Math.min(.14,Math.max(0,Math.abs(dy)-.5)*.12);
    if(d>4) e.lookAt(p.getHeadLocation());
    // Corrige o desvio aos poucos e freia ao chegar, sem interferir no piloto.
    const adjust=n=>Math.min(.15,Math.max(-.15,n*.85));
    const impulse={x:adjust(dx*speed/(d||1)-v.x),y:adjust(rise-v.y),z:adjust(dz*speed/(d||1)-v.z)};
    if(Math.hypot(impulse.x,impulse.y,impulse.z)>.012) e.applyImpulse(impulse);
}

system.runInterval(()=>{
    const seen=new Set();
    for(const id of ["overworld","nether","the_end"]){
        for(const e of world.getDimension(id).getEntities({type:FURNACE})){
            seen.add(e.id);
            fly(e,system.currentTick);
        }
    }
    for(const id of flights.keys()) if(!seen.has(id)) flights.delete(id);
},4);
