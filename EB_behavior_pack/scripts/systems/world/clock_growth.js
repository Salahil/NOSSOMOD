import { BlockPermutation, BlockVolume, system } from "@minecraft/server";
import { safeGetBlock } from "../../lib/blocks.js";
import { stages, copperMobs, rust, wax } from "../../lib/copper.js";
import { variants, hopperId, buffer } from "../../lib/copper_storage.js";
import { changeVariant } from "./copper_hopper.js";

const R=15;
const crops=new Map(["wheat","carrots","potatoes","beetroot","pumpkin_stem","melon_stem"].map(k=>[k,7]));
crops.set("sweet_berry_bush",3);
const trees=["oak","dark_oak","pale_oak","spruce","birch","jungle","acacia","cherry"].map(k=>k+"_sapling");
const copper=new Map([...stages].filter(([,v])=>v.next).map(([k,v])=>[k.slice(10),v.last]));
const targets=[...crops.keys(),...trees,...copper.keys(),"mangrove_propagule","cocoa","nether_wart",
    "dirt","reeds","bamboo","bamboo_sapling","bee_nest","beehive","budding_amethyst"].map(k=>"minecraft:"+k);
for(const [id,v] of variants) if(!v.waxed && v.stage<4) targets.push(id);
const faces=[[1,0,0,"east"],[-1,0,0,"west"],[0,0,1,"south"],[0,0,-1,"north"],[0,1,0,"up"],[0,-1,0,"down"]];
const crystals=["air","small_amethyst_bud","medium_amethyst_bud","large_amethyst_bud","amethyst_cluster"];
const inside=(p,o)=>Math.hypot(p.x+.5-o.x,p.y+.5-o.y,p.z+.5-o.z)<=R;
function offset(b,x,y,z){
    const p=b.location;
    return safeGetBlock(b.dimension,p.x+x,p.y+y,p.z+z);
}
// Monta uma árvore compacta da própria espécie apenas se todo o volume couber.
// Carvalho escuro e pálido exigem as quatro mudas, como no crescimento normal.
function tree(b,id,origin){
    const kind=id.split(/_sapling|_propagule/)[0];
    const width=["dark_oak","pale_oak"].includes(kind)?2:1;
    const height=kind==="spruce"?7:kind==="birch"?6:5;
    const wood=[],leaves=[];
    for(let y=0;y<=height;y++){
        const radius=y===height?1:y>=height-3?2:0;
        for(let x=-radius;x<width+radius;x++) for(let z=-radius;z<width+radius;z++){
            const trunk=x>=0 && x<width && z>=0 && z<width && y<height;
            if(!trunk && (x===-radius || x===width+radius-1) && (z===-radius || z===width+radius-1)) continue;
            const part=offset(b,x,y,z);
            if(!part || !inside(part.location,origin) || (y===0 ? part.typeId!==b.typeId : !part.isAir)) return false;
            (trunk?wood:leaves).push(part);
        }
    }
    for(const p of wood) p.setType("minecraft:"+kind+"_log");
    for(const p of leaves) p.setType("minecraft:"+kind+"_leaves");
    return true;
}
function advance(b,key,max){
    const v=b.permutation.getState(key);
    if(typeof v!=="number" || v>=max) return false;
    b.setPermutation(b.permutation.withState(key,max));
    return true;
}
function crystal(b,origin){
    let changed=false;
    for(let i=0;i<6;i++){
        const [x,y,z,face]=faces[i];
        const side=offset(b,x,y,z);
        if(!side || !inside(side.location,origin) || side.isWaterlogged) continue;
        const stage=crystals.indexOf(side.typeId.slice(10));
        if(stage<0 || stage>=4 || (stage && side.permutation.getState("minecraft:block_face")!==face)) continue;
        side.setPermutation(BlockPermutation.resolve("minecraft:"+crystals[4],{"minecraft:block_face":face}));
        changed=true;
    }
    return changed;
}
function oxidize(b,id,origin){
    // Trocas de tipo não devem recriar inventários, separar portas ou apagar água.
    if(b.isWaterlogged) return false;
    if(id.endsWith("_chest")){
        const bag=b.getComponent("minecraft:inventory")?.container;
        if(!bag || bag.size!==27 || bag.emptySlotsCount!==27) return false;
    }
    const parts=[b];
    if(id.endsWith("_door")){
        if(b.permutation.getState("upper_block_bit")) return false;
        const top=offset(b,0,1,0);
        if(top?.typeId!==b.typeId || !inside(top.location,origin) || top.isWaterlogged) return false;
        parts.push(top);
    }
    const next=parts.map(p=>BlockPermutation.resolve(copper.get(id),p.permutation.getAllStates()));
    parts.forEach((p,i)=>p.setPermutation(next[i]));
    return true;
}
export function growBlock(b,origin){
    if(!inside(b.location,origin)) return false;
    const funnel=variants.get(b.typeId);
    if(funnel && !funnel.waxed && funnel.stage<4 && buffer(b)){
        changeVariant(b,hopperId(4,false));
        return true;
    }
    if(!b.typeId.startsWith("minecraft:")) return false;
    const id=b.typeId.slice(10);
    if(copper.has(id)) return oxidize(b,id,origin);
    if(id==="bee_nest" || id==="beehive") return advance(b,"honey_level",5);
    if(id==="budding_amethyst") return crystal(b,origin);
    if(id==="nether_wart") return advance(b,"age",3);
    if(id==="cocoa") return advance(b,"age",2);
    if(id==="dirt"){
        const top=offset(b,0,1,0);
        if(!top?.isAir || top.getLightLevel()<9) return false;
        if(!faces.slice(0,4).some(([x,,z])=>offset(b,x,0,z)?.typeId==="minecraft:grass_block")) return false;
        b.setType("minecraft:grass_block");
        return true;
    }
    if(id!=="reeds" && b.getLightLevel()<9) return false;
    if(crops.has(id)) return advance(b,"growth",crops.get(id));
    if(id==="mangrove_propagule") return b.permutation.getState("hanging") ? advance(b,"propagule_stage",4) : tree(b,id,origin);
    if(trees.includes(id)){
        if(tree(b,id,origin)) return true;
        if(b.permutation.getState("age_bit") || !offset(b,0,1,0)?.isAir) return false;
        // O próximo crescimento natural verifica o espaço e gera a árvore da espécie.
        b.setPermutation(b.permutation.withState("age_bit",true));
        return true;
    }
    if(!["bamboo_sapling","bamboo","reeds"].includes(id)) return false;
    const up=offset(b,0,1,0);
    if(!up?.isAir || !inside(up.location,origin)) return false;
    const cane=id==="reeds",limit=cane?3:16;
    let height=1;
    while(height<limit && offset(b,0,-height,0)?.typeId===b.typeId) height++;
    if(height>=limit) return false;
    if(!cane && id==="bamboo_sapling") b.setType("minecraft:bamboo");
    if(cane) b.setPermutation(b.permutation.withState("age",0));
    const column=[b];
    for(let i=1;i<=limit-height;i++){
        const part=offset(b,0,i,0);
        if(!part?.isAir || !inside(part.location,origin)) break;
        part.setType(b.typeId);
        column.push(part);
    }
    if(!cane) column.reverse().forEach((part,i)=>part.setPermutation(part.permutation
        .withState("bamboo_leaf_size",i<2?"large_leaves":i===2?"small_leaves":"no_leaves")));
    return true;
}
export function mature(e){
    const max=copperMobs.get(e.typeId);
    if(max && !e.getProperty(wax) && e.getProperty(rust)<max){
        e.setProperty(rust,max);
        return true;
    }
    if(e.typeId==="minecraft:copper_golem"){
        if(e.getProperty("minecraft:is_waxed") || e.getProperty("minecraft:oxidation_level")==="oxidized") return false;
        e.setProperty("minecraft:oxidation_level","weathered");
        system.runTimeout(()=>{
            if(e.isValid && !e.getProperty("minecraft:is_waxed") && e.getProperty("minecraft:oxidation_level")==="weathered")
                e.triggerEvent("minecraft:oxidize_copper");
        },2);
        return true;
    }
    if(!e.typeId.startsWith("minecraft:") || /zombie|husk|drowned|zoglin/.test(e.typeId) ||
        !e.hasComponent("minecraft:is_baby")) return false;
    const age=e.getComponent("minecraft:ageable");
    if(!age || age.duration<0 || !age.growUp?.eventName) return false;
    e.triggerEvent(age.growUp.eventName);
    return true;
}

export function* pulse(e){
    const origin=e.location,dim=e.dimension;
    let changes=0;
    for(const other of dim.getEntities({location:origin,maxDistance:R})){
        if(other.isValid && other.dimension.id===dim.id){
            const p=other.location;
            if(Math.hypot(p.x-origin.x,p.y-origin.y,p.z-origin.z)<=R && mature(other)) changes++;
        }
        yield changes;
    }
    const corner=n=>({x:Math.floor(origin.x)+n,z:Math.floor(origin.z)+n,
        y:Math.max(dim.heightRange.min,Math.min(dim.heightRange.max-1,Math.floor(origin.y)+n))});
    const volume=new BlockVolume(corner(-R),corner(R));
    const blocks=dim.getBlocks(volume,{includeTypes:targets},true);
    for(const p of blocks.getBlockLocationIterator()){
        if(!e.isValid || e.dimension.id!==dim.id) break;
        const b=safeGetBlock(dim,p.x,p.y,p.z);
        if(b && growBlock(b,origin)){
            changes++;
            if(b.typeId.endsWith("_log")) yield -1;
        }
        yield changes;
    }
    return changes;
}
