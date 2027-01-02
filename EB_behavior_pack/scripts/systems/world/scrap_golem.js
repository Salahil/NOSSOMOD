import { world, system, EntityDamageCause } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { isCreative } from "../../lib/durability.js";

const SCRAP="enormousbedrock:scrap_golem", IRON="minecraft:iron_golem", COPPER="minecraft:copper_golem";
export const LIMIT=48;
export const BELL="enormousbedrock:bell_golem";
const junk="enormousbedrock:junk_block", pumpkin="minecraft:carved_pumpkin";
const soil=new Set(["grass_block","dirt","coarse_dirt","podzol","rooted_dirt","mud","sand","gravel","clay"]);
const flowers=["poppy","dandelion","cornflower","oxeye_daisy","azure_bluet"];
const brains=new Map(), angry=new Map();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const near=(e,range)=>({location:e.location,maxDistance:range});
const health=e=>e.getComponent("minecraft:health");
const wounded=e=>{
    const hp=health(e);
    return hp && hp.currentValue>0 && hp.currentValue<hp.effectiveMax;
};
const rust=e=>!e.getProperty("minecraft:is_waxed") &&
    ["exposed","weathered","oxidized"].includes(e.getProperty("minecraft:oxidation_level"));
const delay=()=>400+Math.floor(Math.random()*601);

const log=block=>/^minecraft:(?:[a-z_]+_log|(?:stripped_)?(?:warped|crimson)_stem)$/.test(block?.typeId);

export function assemble(block) {
    if(block.typeId!==pumpkin) return;
    const {dimension,location:{x,y,z}}=block;
    const at=(dx,dy,dz)=>safeGetBlock(dimension,x+dx,y+dy,z+dz);
    for(const [dx,dz] of [[1,0],[0,1]]){
        const base=at(0,-1,0);
        const depth=base?.typeId===junk?1:2;
        const parts=depth===1 ? [base,at(dx,0,dz),at(-dx,0,-dz)] :
            [base,at(0,-2,0),at(dx,-1,dz),at(-dx,-1,-dz)];
        const bell=depth===2;
        if(bell){
            if(base?.typeId!=="minecraft:bell" || !parts.slice(1).every(log)) continue;
        } else if(!parts.every(b=>b?.typeId===junk)) continue;
        if(!at(dx,-depth,dz)?.isAir || !at(-dx,-depth,-dz)?.isAir) continue;
        const removed=[];
        try {
            for(const b of [...parts,block]){
                const old=b.permutation;
                b.setType("minecraft:air");
                removed.push({b,old});
            }
            dimension.spawnEntity(bell?BELL:SCRAP,{x:x+.5,y:y-depth,z:z+.5});
        } catch(err){
            for(const {b,old} of removed.reverse()) b.setPermutation(old);
            throw err;
        }
        return;
    }
}
world.afterEvents.playerPlaceBlock.subscribe(({block})=>assemble(block));

// Golens antigos adotam o primeiro local carregado. A referência é persistente.
export function home(e) {
    const key=e.typeId===BELL?"eb:bell_home":"eb:scrap_home";
    let point=e.getDynamicProperty(key);
    if(!point || e.getDynamicProperty(key+"_dim")!==e.dimension.id){
        point=e.location;
        e.triggerEvent("eb:set_home");
        e.setDynamicProperty(key,point);
        e.setDynamicProperty(key+"_dim",e.dimension.id);
    }
    return point;
}
world.afterEvents.entitySpawn.subscribe(({entity})=>{
    if(entity.typeId===SCRAP || entity.typeId===BELL) home(entity);
});

function state(e) {
    if(!brains.has(e.id)) brains.set(e.id,{next:system.currentTick+delay(),busy:false});
    return brains.get(e.id);
}
function focus(e,s,busy){
    if(s.busy===busy) return;
    e.triggerEvent(busy?"eb:busy":"eb:free");
    s.busy=busy;
}
world.afterEvents.entityLoad.subscribe(({entity})=>{
    if(entity.typeId===SCRAP){
        brains.delete(entity.id);
        entity.triggerEvent("eb:free");
    }
});

export function approach(e,point,range,speed) {
    const {x,y,z}=e.location;
    const d=distance(e.location,point);
    if(d<.01) return true;
    e.lookAt({...point,y:point.y+1});
    if(d<=range) return true;
    const dx=(point.x-x)/d,dz=(point.z-z)/d;
    const front=safeGetBlock(e.dimension,x+dx,y,z+dz);
    if(e.isOnGround && front && !front.isLiquid && !front.typeId.endsWith(":fire")){
        // Os golens sobem um bloco pelo auto-step nativo. Evite reiniciar o salto contra paredes.
        e.applyImpulse({x:dx*speed,y:0,z:dz*speed});
    }
    return false;
}

world.afterEvents.entityHurt.subscribe(({hurtEntity:e,damageSource})=>{
    if(e.typeId!==SCRAP) return;
    const s=state(e);
    s.panic=system.currentTick+120;
    const attacker=damageSource.damagingEntity;
    if(!attacker?.isValid || attacker.typeId===IRON || attacker.typeId===SCRAP ||
        (attacker.typeId==="minecraft:player" && isCreative(attacker))) return;
    rally(e,attacker,16);
});

export function rally(e,attacker,range){
    for(const iron of e.dimension.getEntities({...near(e,range),type:IRON})){
        if(distance(iron.location,attacker.location)>24) continue;
        const current=angry.get(iron.id);
        if(current?.attacker.id===attacker.id && current.until>system.currentTick) continue;
        angry.set(iron.id,{iron,attacker,until:system.currentTick+300,hit:0});
    }
}

function defend(now){
    for(const [id,a] of angry){
        const {iron,attacker}=a;
        if(now>=a.until || !iron.isValid || !attacker.isValid ||
            iron.dimension.id!==attacker.dimension.id || distance(iron.location,attacker.location)>24 ||
            (attacker.typeId==="minecraft:player" && isCreative(attacker))){
            angry.delete(id);
            continue;
        }
        if(!approach(iron,attacker.location,3,.45) || now<a.hit) continue;
        const head=iron.getHeadLocation(), target=attacker.getHeadLocation();
        const d=distance(head,target);
        if(d>.01 && iron.dimension.getBlockFromRay(head,{x:(target.x-head.x)/d,y:(target.y-head.y)/d,z:(target.z-head.z)/d},{maxDistance:d})) continue;
        a.hit=now+25;
        iron.playAnimation("animation.iron_golem.attack");
        attacker.applyDamage(12,{cause:EntityDamageCause.entityAttack,damagingEntity:iron});
    }
}

export function patient(e,type){
    const origin=home(e);
    return e.dimension.getEntities({...near(e,18),type}).filter(other=>other.id!==e.id &&
        distance(origin,other.location)<=LIMIT &&
        (type===COPPER?rust(other):wounded(other)))
        .sort((a,b)=>distance(e.location,a.location)-distance(e.location,b.location))[0];
}
function plantable(e,flower,expected=undefined) {
    const {dimension,location:{x,y,z}}=e;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const space=safeGetBlock(dimension,x+dx,y,z+dz);
        const ground=safeGetBlock(dimension,x+dx,y-1,z+dz);
        if(expected && (!space || distance(expected.location,space.location)!==0)) continue;
        if(!space?.isAir || !ground || ground.isWaterlogged) continue;
        const id=ground.typeId.split(":")[1];
        if(flower?["grass_block","dirt","podzol"].includes(id):soil.has(id)) return space;
    }
}
function finish(e,job) {
    const {target,space,action}=job;
    if(target){
        if(!target.isValid || target.dimension.id!==e.dimension.id || distance(e.location,target.location)>3.4) return;
        if(target.typeId===COPPER){
            if(rust(target)) target.triggerEvent("minecraft:remove_oxidation_layer");
        } else if(wounded(target)){
            const hp=health(target);
            hp.setCurrentValue(Math.min(hp.effectiveMax,hp.currentValue+15));
        }
    } else if(space?.isValid && space.isAir && distance(e.location,space.center())<3 &&
        plantable(e,action==="plantar",space)){
        if(action==="plantar"){
            if(world.gameRules.mobGriefing) space.setType("minecraft:"+flowers[Math.floor(Math.random()*flowers.length)]);
        } else if(world.gameRules.doMobLoot){
            const manager=world.getLootTableManager(), table=manager.getLootTable("entities/eb_scrap_dig");
            if(table) for(const item of manager.generateLootFromTable(table) ?? []) e.dimension.spawnItem(item,space.center());
        }
    }
}
function work(e,s,now){
    const origin=home(e);
    if(distance(origin,e.location)>LIMIT){
        s.job=undefined;
        focus(e,s,false);
        return; // A navegação nativa traça a volta, inclusive ao redor de obstáculos.
    }
    const iron=patient(e,IRON);
    const danger=s.panic>now || e.dimension.getEntities({...near(e,8),families:["monster"],closest:1}).length;
    if(!iron && danger){
        s.job=undefined;
        focus(e,s,false);
        return;
    }
    if(s.job && (!iron || s.job.target?.id===iron.id)){
        if(now>=s.job.end){
            finish(e,s.job);
            s.job=undefined;
            focus(e,s,false);
        }
        return;
    }
    const target=iron ?? patient(e,BELL) ?? patient(e,"enormousbedrock:chest_golem") ??
        patient(e,"enormousbedrock:furnace_golem") ?? patient(e,"enormousbedrock:clockmaker_golem") ??
        patient(e,SCRAP) ?? patient(e,COPPER);
    let action="consertar",space;
    s.job=undefined;
    if(target){
        focus(e,s,true);
        if(!approach(e,target.location,2.4,.29)) return;
    } else {
        focus(e,s,false);
        if(now<s.next) return;
        s.next=now+delay();
        const flower=world.gameRules.mobGriefing && Math.random()<.7;
        space=plantable(e,flower);
        if(!space) return;
        action=flower?"plantar":"cavucar";
        focus(e,s,true);
        e.lookAt(space.center());
    }
    s.job={action,target,space,end:now+({consertar:56,plantar:60,cavucar:48})[action]};
    e.playAnimation("animation.eb_scrap_golem."+action);
}
system.runInterval(()=>{
    const now=system.currentTick,seen=new Set();
    defend(now);
    for(const name of ["overworld","nether","the_end"]){
        for(const e of world.getDimension(name).getEntities({type:SCRAP})){
            seen.add(e.id);
            work(e,state(e),now);
        }
    }
    for(const id of brains.keys()) if(!seen.has(id)) brains.delete(id);
},5);
