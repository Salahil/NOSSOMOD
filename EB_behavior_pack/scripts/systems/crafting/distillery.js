import { oil, wax, rust, copperMobs, verdigris, waxParticles } from "../../lib/copper.js";
import { paintFlame, indicators } from "../../lib/machine_flame.js";
import { LiquidType, ItemStack, system, world } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { isCreative } from "../../lib/durability.js";

const full="enormousbedrock:full", salt="enormousbedrock:salt";
const cane=item=>["minecraft:reeds","minecraft:sugar_cane"].includes(item?.typeId);
const water=item=>item?.typeId==="minecraft:potion" &&
    /^(minecraft:)?water$/.test(item.getComponent("minecraft:potion")?.potionEffectType?.id);

function consume(item) {
    if (item.amount===1) return undefined;
    const rest=item.clone();
    rest.amount--;
    return rest;
}

// Quatro posições visíveis. O tamanho nativo separa a tela da Fornalha.
// Shift+clique e funis podem preencher até as posições fora da tela.
function sort(block,bag) {
    for(let i=0;i<bag.size;i++){
        const stack=bag.getItem(i);
        if(!stack || (i===4 && indicators.includes(stack.typeId))) continue;
        if(i===2 && stack.typeId==="enormousbedrock:alcohol" || i===3 && stack.typeId===salt) continue;
        const slot=water(stack)?0:cane(stack)?1:-1;
        if(i===slot) continue;
        if(slot>=0 && (!bag.getItem(slot) || (i===0 && water(bag.getItem(1))))) {
            bag.swapItems(i,slot,bag);
            continue;
        }
        const {x,y,z}=block.center();
        const drop=block.dimension.spawnItem(stack,{x,y:y+.7,z});
        try { bag.setItem(i); } catch(error) { drop.remove(); throw error; }
    }
}

const cycles=new Map();
const key=block=>block.dimension.id+":"+Object.values(block.location).join(",");
const sample=5, duration=200;
system.runInterval(()=>{
    for(const [id,cycle] of cycles) if(system.currentTick-cycle.last>200) cycles.delete(id);
},200);

export function distill({block}) {
    const bag=block.getComponent("minecraft:inventory")?.container;
    if(!bag) return;
    sort(block,bag);
    const inputs=[bag.getItem(0),bag.getItem(1)], prior=bag.getItem(3);
    const loaded=!!block.permutation.getState(full);
    const ready=water(inputs[0]) && cane(inputs[1]);
    const id=key(block);
    if(!ready && !loaded){
        cycles.delete(id);
        paintFlame(block,bag,false,4);
        return;
    }
    const crystal=new ItemStack(salt);
    const available=ready && !bag.getItem(2) &&
        (!prior || prior.amount<prior.maxAmount && prior.isStackableWith(crystal));
    const now=system.currentTick;
    const cycle=cycles.get(id) ?? {last:now,elapsed:0};
    if(available){
        cycle.elapsed+=Math.min(sample,now-cycle.last);
        cycle.last=now;
        cycles.set(id,cycle);
    } else cycles.delete(id);
    const run=available && cycle.elapsed>=duration;
    if(run){
        if(prior) crystal.amount+=prior.amount;
        const next=[consume(inputs[0]),consume(inputs[1]),new ItemStack("enormousbedrock:alcohol"),crystal];
        const before=[...inputs,undefined,prior];
        let i=0;
        try { for(;i<4;i++) bag.setItem(i,next[i]); }
        catch(error){ while(i>0){i--;bag.setItem(i,before[i]);} throw error; }
    }
    if(run) cycles.delete(id);
    const active=!!available && !run;
    paintFlame(block,bag,active,4);
    if(loaded!==active) block.setPermutation(block.permutation.withState(full,active));
}
system.beforeEvents.startup.subscribe(({blockComponentRegistry})=>{
    blockComponentRegistry.registerCustomComponent("enormousbedrock:distillery",{onTick:distill,onBreak:({block})=>{cycles.delete(key(block));}});
});

function treatment(e,id){
    if(id!==oil && id!==salt) return false;
    if(e.typeId==="minecraft:copper_golem") return !e.getProperty("minecraft:is_waxed") &&
        (id===oil || ["unoxidized","exposed","weathered"].includes(e.getProperty("minecraft:oxidation_level")));
    const max=copperMobs.get(e.typeId);
    return max && !e.getProperty(wax) && (id===oil || e.getProperty(rust)<max);
}
export const canOxidize=e=>treatment(e,salt);
world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
    const {player,target,itemStack}=event;
    const id=itemStack?.typeId;
    if(event.cancel || !treatment(target,id)) return;
    event.cancel=true;
    const slot=player.selectedSlotIndex;
    system.run(()=>{
        if(!player.isValid || !target.isValid || !treatment(target,id) || player.selectedSlotIndex!==slot) return;
        const bag=player.getComponent("minecraft:inventory")?.container;
        const stack=bag?.getItem(slot);
        if(stack?.typeId!==id) return;
        if(target.typeId==="minecraft:copper_golem")
            target.triggerEvent(id===oil?"minecraft:wax_on":"minecraft:oxidize_copper");
        else if(id===oil) target.setProperty(wax,true);
        else target.setProperty(rust,Number(target.getProperty(rust))+1);
        if(!isCreative(player)) bag.setItem(slot,consume(stack));
        if(id===salt) verdigris(target.dimension,target.location,target.typeId.includes("soldier")?4:1);
        else {
            waxParticles(target.dimension,target.location,target.typeId.includes("soldier")?4:1);
            target.dimension.playSound("copper.wax.on",target.location);
        }
    });
});

const normals={North:[0,0,-1],South:[0,0,1],West:[-1,0,0],East:[1,0,0],Up:[0,1,0],Down:[0,-1,0]};
const impacts=new Set();
function ignite(air,support){
    if(!air?.isAir || !support || support.isLiquid || support.isWaterlogged ||
        !support.isLiquidBlocking(LiquidType.Water)) return false;
    air.setType("minecraft:fire");
    return true;
}

export function impact(event) {
    const {projectile,dimension,location}=event;
    if(projectile.typeId!=="enormousbedrock:molotov_shot" || impacts.has(projectile.id)) return;
    const id=projectile.id, hit=event.getBlockHit?.(), direct=event.getEntityHit?.()?.entity;
    impacts.add(id);
    system.runTimeout(()=>impacts.delete(id),4);
    if(projectile.isValid) projectile.remove();
    dimension.playSound("random.glass",location);
    const {x,y,z}=location;
    if(direct?.isValid) direct.setOnFire(6);
    for(const mob of dimension.getEntities({location,maxDistance:2.5})){
        if(mob.isValid && mob.id!==direct?.id && mob.getComponent("minecraft:health")) mob.setOnFire(4);
    }
    const normal=normals[hit?.face];
    if(normal && !normal[1]){
        const [dx,,dz]=normal, wall=hit.block.location;
        // A célula vazia fica no lado atingido, inclusive nas faces negativas.
        for(let u=-2;u<=2;u++) for(let v=-2;v<=2;v++){
            if(u*u+v*v>4) continue;
            const a=wall.x+u*dz,b=wall.y+v,c=wall.z+u*dx;
            const air=safeGetBlock(dimension,a+dx,b,c+dz);
            if(ignite(air,safeGetBlock(dimension,a,b,c)))
                dimension.spawnParticle("minecraft:basic_flame_particle",air.center());
        }
    }
    const center=direct?.isValid ? direct.location : {x,y,z};
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++){
        if(i*i+j*j>4) continue;
        for(const h of [0,1,-1,-2]){
            const a=center.x+i,b=center.y+h,c=center.z+j;
            if(ignite(safeGetBlock(dimension,a,b,c),safeGetBlock(dimension,a,b-1,c))) break;
        }
    }
}
world.afterEvents.projectileHitBlock.subscribe(impact);
world.afterEvents.projectileHitEntity.subscribe(impact);
