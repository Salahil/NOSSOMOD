import { world, system, BlockVolume, ItemStack, CustomCommandParamType, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";
import { seedHash } from "../survival/moon_land.js";

import { castleSection, sectionBounds, guards } from "./cloud_castle.js";
import { registerGarden, populate } from "./sky_wildlife.js";

const cloud=192;
const flora=["azure_bluet","cornflower","oxeye_daisy","pink_tulip","lily_of_the_valley","poppy","dandelion"];
const jobs=new Map();
const key=(x,z)=>"eb:sky_"+x+"_"+z;
function random(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
// Monta o desenho em coordenadas locais. Cada célula recebe só o bloco final.
// Ilhotas laterais, lagos, posição do pavilhão e árvores de cada jardim.
const plans=[
    {disks:[[13,6,3,-2],[-12,-7,4,2]],ponds:[[-4,2],[2,5]],hall:[3,-3],trees:[[-5,0,-4],[6,0,3]]},
    {disks:[[-13,0,3,1],[13,0,3,1]],ponds:[[-5,0],[5,0]],hall:[0,0],trees:[[0,0,6],[0,0,-6]]},
    {disks:[[12,-7,4,3],[13,6,3,1],[-13,2,3,-2]],ponds:[[0,0],[0,-4],[0,4]],hall:[-5,0],trees:[[5,0,-4],[5,0,0],[5,0,4]]},
    {disks:[[-13,-7,3,2],[-13,7,3,2],[13,-7,3,-1],[13,7,3,-1]],ponds:[[0,-4],[-5,-1],[5,-1]],hall:[0,4],trees:[[-5,0,4],[5,0,4]]}
];
export function supplies(rand=Math.random){
    const items=[["lead",1],["cod",3+Math.floor(rand()*5)],["salmon",2+Math.floor(rand()*4)],["bone_meal",4+Math.floor(rand()*8)]]
        .map(([id,n])=>new ItemStack("minecraft:"+id,Number(n)));
    if(rand()<.5) items.push(new ItemStack("enormousbedrock:broken_totem"));
    return items;
}
export function garden(seed,variant=seed&3){
    const plan=plans[variant];
    const cells=new Map(),rand=random(seed);
    function set(x,y,z,id){cells.set(x+","+y+","+z,{x,y,z,id:"minecraft:"+id});}
    function disk(cx,cz,r,base){
        for(let x=-r-1;x<=r+1;x++) for(let z=-r-1;z<=r+1;z++){
            const d=Math.hypot(x,z);
            if(d>r+.7*Math.sin(x*.8)+.6*Math.cos(z)) continue;
            const depth=2+Math.floor((r-d)*.75+rand()*2);
            for(let y=depth;y>0;y--) set(cx+x,base-y,cz+z,y<3?"dirt":rand()<.23?"calcite":"stone");
            set(cx+x,base,cz+z,"grass_block");
            if(rand()<.44) set(cx+x,base+1,cz+z,flora[Math.floor(rand()*flora.length)]);
        }
    }
    disk(0,0,10,0);
    for(const [x,z,r,y] of plan.disks) disk(x,z,r,y);
    for(const [cx,cz] of plan.ponds){
        for(let x=-3;x<=3;x++) for(let z=-2;z<=2;z++){
            if(x*x+z*z*1.55>7) continue;
            set(cx+x,0,cz+z,"water");
            cells.delete((cx+x)+",1,"+(cz+z));
            if(rand()<.23 || (!x&&!z)) set(cx+x,1,cz+z,"waterlily");
        }
    }
    for(const b of [...cells.values()]){
        if(b.id!=="minecraft:water") continue;
        for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
            if(!cells.has([b.x+dx,0,b.z+dz].join(","))) set(b.x+dx,0,b.z+dz,"grass_block");
        }
    }
    for(const [x,y,z] of [...plan.trees,...plan.disks.map(([x,z,r,y])=>[x,y,z])]){
        for(let h=1;h<=5;h++) set(x,y+h,z,"oak_log");
        for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) for(let h=4;h<=6;h++){
            if((!i&&!j&&h<6) || i*i+j*j+(h-5)**2*2>7) continue;
            set(x+i,y+h,z+j,rand()<.48?"azalea_leaves_flowered":"azalea_leaves");
        }
    }
    const [gx,gz]=plan.hall;
    const arches=[[[7,-3],[-7,4],[-1,-7]], [[-4,-4],[4,-4],[-4,4],[4,4]], [[-4,-5],[-4,5]], [[-3,-6],[3,-6]]];
    for(const [x,z] of arches[variant]) for(let y=1;y<=4;y++) set(x,y,z,y===4?"quartz_bricks":"quartz_pillar");
    if(variant===1){
        for(let z=-4;z<=4;z++) for(const x of [-4,4]) set(x,5,z,"smooth_quartz");
        set(gx,2,gz,"chest");
    }
    if(variant===2) for(let x=-3;x<=3;x++){
        set(x,1,0,"smooth_quartz");
        if(x%2) for(const z of [-1,1]) set(x,1,z,"quartz_pillar");
    }
    for(let x=-3;x<=3;x++) for(let z=-3;z<=3;z++){
        const edge=Math.max(Math.abs(x),Math.abs(z));
        if(edge<=2){
            set(x+gx,1,z+gz,"smooth_quartz");
            if(Math.abs(x)===2 && Math.abs(z)===2) for(let y=2;y<=5;y++) set(x+gx,y,z+gz,"quartz_pillar");
        }
        if(Math.abs(x)+Math.abs(z)<=5) set(x+gx,6,z+gz,"quartz_bricks");
        if(edge<=2)set(x+gx,7,z+gz,"smooth_quartz");
        if(edge<=1)set(x+gx,8,z+gz,"quartz_bricks");
    }
    return [...cells.values()].sort((a,b)=>(a.id==="minecraft:water"?0.5:0)+a.y-b.y-(b.id==="minecraft:water"?0.5:0));
}
function ready(d,x,z,castle=false){
    const steps=castle?[-31,-15,1,17,31]:[-24,-8,8,24];
    for(const i of steps) for(const j of steps)
        if(!d.isChunkLoaded({x:x+i,y:cloud,z:z+j})) return false;
    return true;
}
function plan(d,x,z,variant=undefined){
    const id=key(x,z);
    const seed=seedHash(world.seed+"/"+x+"/"+z);
    const choice=variant??(seed%8===0?4:seed%4),castle=choice===4;
    if(jobs.has(id) || world.getDynamicProperty(id) || !ready(d,x,z,castle)) return false;
    for(const i of [-24,-12,0,12,24]) for(const j of [-24,-12,0,12,24]){
        const top=d.getTopmostBlock({x:x+i,z:z+j});
        if(top && top.y>=136) return false;
    }
    // A reserva cobre o projeto inteiro antes do primeiro bloco.
    for(let i=0;i<(castle?9:1);i++){
        const v=castle?sectionBounds(i):{x:-17,z:-13};
        for(const y of castle?[166]:[180,196]){
            const area=new BlockVolume({x:x+v.x,y,z:z+v.z},
                {x:x+v.x+(castle?20:34),y:y+(castle?63:15),z:z+v.z+(castle?20:26)});
            if(d.containsBlock(area,{excludeTypes:["minecraft:air"]})) return false;
        }
    }
    world.setDynamicProperty(id+"_shape",choice);
    world.setDynamicProperty(id,1);
    return resume(d,x,z,1);
}
function resume(d,x,z,cursor){
    const choice=world.getDynamicProperty(key(x,z)+"_shape"),castle=choice===4;
    const section=Math.floor((cursor-1)/100000);
    const blocks=castle?castleSection(section):garden(seedHash(world.seed+"/"+x+"/"+z),typeof choice==="number"?choice:undefined);
    jobs.set(key(x,z),{d,x,z,blocks,castle,section,i:(cursor-1)%100000});
    return true;
}
world.afterEvents.worldLoad.subscribe(()=>{
    const d=world.getDimension("overworld");
    for(const id of world.getDynamicPropertyIds()){
        const match=/^eb:sky_(-?\d+)_(-?\d+)$/.exec(id);
        if(!match) continue;
        const cursor=world.getDynamicProperty(id);
        if(typeof cursor==="number") resume(d,+match[1],+match[2],cursor);
    }
});
// Os templates já contêm o terreno e os baús. Só a fauna é inicializada pelo script.
export function discover(d,{x,y,z}){
    const id=key(x,z);
    if(!d.isChunkLoaded({x,y,z})) return;
    const base=d.getBlock({x,y:y-1,z})?.typeId;
    const castle=base==="minecraft:tuff_bricks";
    if(!castle && base!=="minecraft:quartz_bricks") return;
    const level=y+2;
    if(castle && d.getBlock({x,y:level,z})?.typeId!=="minecraft:sea_lantern") return;
    const known=world.getDynamicProperty(id);
    if(known!==undefined && known!==true) return;
    if(!known || world.getDynamicProperty(id+"_level")!==level){
        world.setDynamicProperty(id+"_shape",castle?4:0);
        world.setDynamicProperty(id+"_level",level);
        world.setDynamicProperty(id,true);
        registerGarden(x,z,level);
        populate(d,{x,y:level+4,z},world.getAbsoluteTime());
    }
    if(castle && !known) world.setDynamicProperty(id+"_guards",true);
    if(castle && world.getDynamicProperty(id+"_guards") &&
        [[0,13],[0,-13],[13,0],[-13,0]].every(([i,j])=>d.isChunkLoaded({x:x+i,y,z:z+j}))){
        guards(d,x,z,level);
        world.setDynamicProperty(id+"_guards",undefined);
    }
}
system.runInterval(()=>{
    const d=world.getDimension("overworld");
    const checked=new Set();
    for(const p of d.getPlayers()){
        const cx=Math.floor(p.location.x/16),cz=Math.floor(p.location.z/16);
        for(let i=cx-2;i<=cx+2;i++) for(let j=cz-2;j<=cz+2;j++){
            const x=i*16,z=j*16,id=x+","+z;
            if(checked.has(id) || !d.isChunkLoaded({x,y:190,z})) continue;
            checked.add(id);
            const slab=new BlockVolume({x,y:187,z},{x:x+15,y:193,z:z+15});
            for(const at of d.getBlocks(slab,{includeTypes:["minecraft:lodestone"]},true).getBlockLocationIterator())
                discover(d,at);
        }
    }
},100);
system.runInterval(()=>{
    for(const [id,job] of jobs){
        const {d,x,z,blocks}=job;
        if(!ready(d,x,z,job.castle)) continue;
        for(let n=0;n<100 && job.i<blocks.length;n++,job.i++){
            const b=blocks[job.i],at={x:x+b.x,y:cloud+b.y,z:z+b.z};
            const target=d.getBlock(at);
            if(target?.isAir || target?.typeId==="minecraft:flowing_water"){
                target.setType(b.id);
                if(b.id==="minecraft:chest"){
                    const bag=target.getComponent("minecraft:inventory")?.container;
                    const loot=supplies();
                    if(job.castle) loot.push(new ItemStack("enormousbedrock:golem_core"));
                    loot.forEach((item,n)=>bag?.setItem(9+n*2,item));
                }
            }
        }
        if(job.i===blocks.length){
            if(job.castle && job.section<8){
                const cursor=(job.section+1)*100000+1;
                world.setDynamicProperty(id,cursor);resume(d,x,z,cursor);
            }else{
                jobs.delete(id);world.setDynamicProperty(id,true);
                if(job.castle) guards(d,x,z);
                registerGarden(x,z);
                populate(d,{x,y:196,z},world.getAbsoluteTime(),true);
            }
        }else world.setDynamicProperty(id,job.section*100000+job.i+1);
        break;
    }
},1);
system.beforeEvents.startup.subscribe(({customCommandRegistry})=>{
    customCommandRegistry.registerCommand({name:"enormousbedrock:ilha_nuvens",description:"Gerar uma ilha de teste acima de terreno baixo e livre",
        permissionLevel:CommandPermissionLevel.GameDirectors,
        optionalParameters:[{name:"variante",type:CustomCommandParamType.Integer}]},({sourceEntity:p},n)=>{
        if(n!==undefined && (n<1 || n>5)) return {status:CustomCommandStatus.Failure,message:"Escolha de 1 a 5."};
        if(p?.typeId!=="minecraft:player") return {status:CustomCommandStatus.Failure};
        system.run(()=>{
            if(!p.isValid) return;
            const x=Math.floor(p.location.x),z=Math.floor(p.location.z);
            const ok=p.dimension.id==="minecraft:overworld" && plan(p.dimension,x,z,n===undefined?undefined:n-1);
            /** @type {import("@minecraft/server").Player} */(p).sendMessage(ok?"Ilha em formação em "+x+" 192 "+z+".":"Procure terreno baixo e livre na Superfície.");
        });
        return {status:CustomCommandStatus.Success};
    });
});
