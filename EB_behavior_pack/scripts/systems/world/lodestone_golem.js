import { ItemStack, system, world } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { safeGetBlock } from "../../lib/blocks.js";

const TYPE="enormousbedrock:lodestone_golem", POSE="enormousbedrock:pose";
const PREFIX="eb:lodestone_", GOLD="minecraft:gold_block", BASE="minecraft:lodestone", HEAD="minecraft:carved_pumpkin";
const records=new Map();
const tr=key=>({translate:"eb.lodestone."+key});
const count=r=>(2*r+1)**2;
const chunk=n=>Math.floor(n/16);

function face(e,player){
    const dx=player.location.x-e.location.x,dz=player.location.z-e.location.z;
    if(dx || dz) e.setRotation({x:0,y:Math.atan2(-dx,dz)*180/Math.PI});
}

world.afterEvents.playerPlaceBlock.subscribe(({block,player})=>{
    if(block.typeId!==HEAD) return;
    const {dimension,location:{x,y,z}}=block;
    const base=safeGetBlock(dimension,x,y-1,z);
    const gold=safeGetBlock(dimension,x,y-2,z);
    if(base?.typeId!==BASE || gold?.typeId!==GOLD) return;
    let statue;
    const foot=gold.permutation;
    const top=block.permutation,bottom=base.permutation;
    try{
        block.setType("minecraft:air");
        base.setType("minecraft:air");
        gold.setType("minecraft:air");
        statue=dimension.spawnEntity(TYPE,{x:x+.5,y:y-2,z:z+.5});
    }catch(error){
        gold.setPermutation(foot);
        base.setPermutation(bottom);
        block.setPermutation(top);
        throw error;
    }
    if(statue.isValid && player.isValid) face(statue,player);
});

function save(s){
    const {id,dim,x,z,r,beams}=s;
    world.setDynamicProperty(PREFIX+id,JSON.stringify({dim,x,z,r,beams}));
}
function release(s){
    const manager=world.tickingAreaManager;
    if(manager.hasTickingArea(s.key)) manager.removeTickingArea(s.key);
    s.active=false;
}
function forget(s){
    records.delete(s.id);
    world.setDynamicProperty(PREFIX+s.id,undefined);
    release(s);
}
function register(id,data){
    const s={id,key:PREFIX+id,beams:1,...data,active:false,busy:false,menu:false,retry:0};
    records.set(id,s);
    return s;
}

// As áreas da API são temporárias. O registro do mundo permite iniciá-las
// mesmo quando ainda não há jogador nem entidade carregada na dimensão.
async function syncArea(s){
    if(s.busy || s.removing) return;
    s.busy=true;
    try{
        const {x,z,r,dim}=s;
        const manager=world.tickingAreaManager;
        release(s);
        const options={
            dimension:world.getDimension(dim),
            from:{x:16*(x-r),y:0,z:16*(z-r)},
            to:{x:16*(x+r)+15,y:0,z:16*(z+r)+15}
        };
        if(!manager.hasCapacity(options)) return;
        await manager.createTickingArea(s.key,options);
        if(records.get(s.id)!==s){release(s);return;}
        s.active=true;
        s.showUntil=system.currentTick+200;
        s.checkAfter=system.currentTick+100;
    }catch(error){
        console.warn("[EB] Magnetita "+s.id+" "+error);
    }finally{
        s.busy=false;
        s.retry=system.currentTick+200;
    }
}
function position(e){
    return {dim:e.dimension.id,x:chunk(e.location.x),z:chunk(e.location.z)};
}
function track(e){
    const p=position(e);
    let s=records.get(e.id);
    if(!s){
        const saved=world.getDynamicProperty(PREFIX+e.id);
        s=register(e.id,{r:0,...(saved ? JSON.parse(String(saved)) : {}),...p});
        save(s);
        syncArea(s);
    }else if(!s.busy && !s.removing && (s.x!==p.x || s.z!==p.z || s.dim!==p.dim)){
        Object.assign(s,p);
        save(s);
        syncArea(s);
    }
    return s;
}
world.afterEvents.worldLoad.subscribe(()=>{
    for(const key of world.getDynamicPropertyIds()){
        if(!key.startsWith(PREFIX)) continue;
        const id=key.slice(PREFIX.length);
        if(!records.has(id)) syncArea(register(id,JSON.parse(String(world.getDynamicProperty(key)))));
    }
});
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
    if(e.typeId!==TYPE) return;
    track(e);
    system.run(()=>{
        if(e.isValid) e.playAnimation("animation.eb_lodestone_golem.carregar");
    });
});
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
    if(e.typeId===TYPE) track(e);
});
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>{
    const s=records.get(e.id);
    if(s) forget(s);
});
// Se a física não arrastar a estátua, usa o desnível do líquido.
// Em fontes uniformes não há direção preferencial.
function drift(e){
    const {dimension:dim,location:{x,y,z}}=e;
    const block=safeGetBlock(dim,x,y,z);
    if(!block?.isLiquid) return;
    const v=e.getVelocity();
    if(Math.hypot(v.x,v.z)>.025) return;
    const depth=Number(block.permutation.getState("liquid_depth"))%8;
    let dx=0,dz=0;
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const side=safeGetBlock(dim,x+a,y,z+b);
        if(!side?.isLiquid || side.typeId.replace("flowing_","")!==block.typeId.replace("flowing_","")) continue;
        const slope=Number(side.permutation.getState("liquid_depth"))%8-depth;
        dx+=a*slope;
        dz+=b*slope;
    }
    const length=Math.hypot(dx,dz);
    if(length>0) e.applyImpulse({x:.09*dx/length,y:0,z:.09*dz/length});
}
function showCorners(e,s){
    if(!s.active || !s.beams || (s.beams===1 && system.currentTick>=s.showUntil) || system.currentTick<s.drawAt) return;
    s.drawAt=system.currentTick+20;
    const y=e.location.y;
    for(const x of [16*(s.x-s.r)+.08,16*(s.x+s.r+1)-.08]){
        for(const z of [16*(s.z-s.r)+.08,16*(s.z+s.r+1)-.08]){
            if(safeGetBlock(e.dimension,x,y,z))
                e.dimension.spawnParticle("enormousbedrock:lodestone_beam",{x,y,z});
        }
    }
}
system.runInterval(()=>{
    for(const s of records.values()){
        if(s.busy || s.removing) continue;
        const e=world.getEntity(s.id);
        if(e?.isValid && e.typeId===TYPE){track(e);drift(e);showCorners(e,s);}
        else if(s.active && system.currentTick>=s.checkAfter){forget(s);continue;}
        if(!s.active && system.currentTick>=s.retry) syncArea(s);
    }
},5);

async function menu(e,player,s){
    s.menu=true;
    try{
        const form=new ModalFormData().title({translate:"entity."+TYPE+".name"});
        if(!s.active) player.sendMessage(tr("inactive"));
        const answer=await form.slider(tr("radius"),0,2,{defaultValue:s.r,valueStep:1})
            .dropdown(tr("beams"),[tr("off"),tr("brief"),tr("always")],{defaultValueIndex:s.beams})
            .toggle(tr("remove"),{defaultValue:false}).submitButton(tr("apply")).show(player);
        if(!e.isValid || !player.isValid || answer.canceled || !answer.formValues) return;
        const [r,beams,remove]=answer.formValues;
        if(remove===true){
            s.removing=true;
            e.playAnimation("animation.eb_lodestone_golem.receber");
            system.runTimeout(()=>{
                if(!e.isValid){s.removing=false;return;}
                const {dimension,location}=e;
                e.remove();
                forget(s);
                for(const item of [GOLD,BASE,HEAD]) dimension.spawnItem(new ItemStack(item),location);
            },48);
            return;
        }
        if(typeof r!=="number" || typeof beams!=="number" || ![0,1,2].includes(r) || ![0,1,2].includes(beams)) return;
        if(r!==s.r){
            const manager=world.tickingAreaManager;
            if(s.busy || manager.chunkCount+count(r)-(s.active?count(s.r):0)>manager.maxChunkCount){
                player.sendMessage(tr("limit"));
                return;
            }
            s.r=r;
            e.playAnimation("animation.eb_lodestone_golem.carregar");
            syncArea(s);
        }
        s.beams=beams;
        s.showUntil=system.currentTick+200;
        s.drawAt=0;
        save(s);
    }catch(error){
        if(player.isValid) console.warn("[EB] Menu de magnetita "+error);
    }finally{
        s.menu=false;
    }
}
world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
    const {target:e,player}=event;
    if(event.cancel || e.typeId!==TYPE) return;
    event.cancel=true;
    const sneak=player.isSneaking;
    system.run(()=>{
        if(!e.isValid || !player.isValid || player.dimension.id!==e.dimension.id) return;
        const s=track(e);
        if(s.menu || s.removing || s.next>system.currentTick) return;
        s.next=system.currentTick+6;
        face(e,player);
        if(sneak) e.setProperty(POSE,(Number(e.getProperty(POSE))+1)%8);
        else menu(e,player,s);
    });
});
