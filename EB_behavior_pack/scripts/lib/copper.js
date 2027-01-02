import { MolangVariableMap } from "@minecraft/server";

export const oil="enormousbedrock:oil", salt="enormousbedrock:salt";
export const stages=new Map();
for(const part of ["copper","cut_copper","cut_copper_slab","double_cut_copper_slab","cut_copper_stairs",
    "chiseled_copper","copper_grate","copper_bulb","copper_trapdoor","copper_door","copper_bars",
    "copper_chain","copper_lantern","copper_chest","lightning_rod","copper_golem_statue"]){
    const ids=[part==="copper"?"copper_block":part,"exposed_"+part,"weathered_"+part,"oxidized_"+part];
    ids.forEach((id,i)=>stages.set("minecraft:"+id,{
        next:i<3?"minecraft:"+ids[i+1]:undefined,
        last:"minecraft:"+ids[3],wax:"minecraft:waxed_"+(i===0?part:id)
    }));
}
export function waxParticles(dim,p,height=1){
    verdigris(dim,p,height,true);
}
export function verdigris(dim,p,height=1,gold=false){
    const vars=new MolangVariableMap();
    vars.setColorRGB("variable.color",gold?{red:1,green:.63,blue:.06}:{red:.12,green:.92,blue:.65});
    for(let i=0;i<26;i++){
        const a=i*2.4,x=Math.cos(a),z=Math.sin(a);
        vars.setVector3("variable.direction",{x,y:.36,z});
        dim.spawnParticle("minecraft:wax_particle",{x:p.x+(gold ? .78 : .56)*x,y:p.y+height*(i+.5)/26,z:p.z+(gold ? .78 : .56)*z},vars);
    }
}
export const rust="enormousbedrock:rust",wax="enormousbedrock:waxed";
export const copperMobs=new Map([["enormousbedrock:ancient_copper_soldier",3],
    ["enormousbedrock:copper_hopper_minecart",4]]);
