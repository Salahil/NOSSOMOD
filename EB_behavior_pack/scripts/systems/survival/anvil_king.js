import {world,system,BlockVolume,ItemStack,EntityDamageCause} from "@minecraft/server";

const ns="enormousbedrock:",king=ns+"anvil_king",phase="eb:king_phase";
const actors=new Map(),tools=["iron_shovel","iron_pickaxe","iron_axe","iron_hoe"];
const health=e=>e.getComponent("minecraft:health");
const rage=e=>e.getProperty(ns+"rage")===true;
const alive=p=>p.isValid && ["Survival","Adventure"].includes(p.getGameMode());
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function track({entity:e}){
    if(!e.isValid || e.typeId!==king || actors.has(e.id)) return;
    const action=e.getDynamicProperty(phase);
    if(!e.getDynamicProperty("eb:arena") && e.hasTag?.("eb_lixao_king")){
        const {x,y,z}=e.location;
        const home={x:Math.floor(x)+.5,y:Math.round(y),z:Math.floor(z)+.5};
        const key=arenaKey(Math.floor(x),home.y-1,Math.floor(z));
        if(world.getDynamicProperty(key)){e.remove();return;}
        e.setDynamicProperty("eb:arena",home);
        // O template não contém a vida atual de uma entidade já inicializada.
        // Restaurar uma única vez, nunca ao recarregar um combate em andamento.
        if(!action) health(e)?.resetToMaxValue();
        world.setDynamicProperty(key,true);
    }
    e.triggerEvent?.(ns+(action==="morte"?"collapse":"bar"));
    actors.set(e.id,{e,home:e.getDynamicProperty("eb:arena"),action,start:system.currentTick,next:0});
    if(action) e.playAnimation("animation.eb_anvil_king."+action);
    else e.triggerEvent(ns+"pursue");
}
world.afterEvents.entitySpawn.subscribe(track);
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>actors.delete(e.id));

function sound(e,name,pitch=1){
    e.dimension.playSound("enormousbedrock.king_"+name,e.location,{volume:1.6,pitch});
}
function act(s,action,now){
    const e=s.e;
    s.action=action;s.start=now;s.hit=false;
    e.triggerEvent(ns+"windup");
    if(action!=="martelada") e.setDynamicProperty(phase,action);
    e.playAnimation("animation.eb_anvil_king."+action,{controller:"eb_king_action"});
    if(action==="atrair"){
        s.secondPulse=false;
        e.setDynamicProperty("eb:absorbed",0);
        e.setDynamicProperty("eb:short",undefined);
        if(rage(e)) e.setDynamicProperty("eb:second_magnet",true);
        sound(e,"magnet");
    }
    if(action==="crescer") sound(e,"grow");
    if(action==="morte"){
        health(e).setCurrentValue(1);
        e.triggerEvent(ns+"collapse");
        sound(e,"wreck");
    }
}

world.beforeEvents.entityHurt.subscribe(ev=>{
    const e=ev.hurtEntity,s=actors.get(e.id);
    if(!s || ev.cancel || ev.damage<=0) return;
    if(s.action==="morte" || s.dying){ev.cancel=true;return;}
    if(rage(e)) ev.damage*=1.5;
    if(ev.damage<health(e).currentValue) return;
    ev.cancel=true;
    s.dying=true;
    system.run(()=>{if(e.isValid) act(s,"morte",system.currentTick);});
});
world.afterEvents.entityHurt.subscribe(({hurtEntity:e})=>{
    const s=actors.get(e.id);
    if(!s || !e.isValid || s.hurt>system.currentTick) return;
    sound(e,"hurt",.8+Math.random()*.35);
    s.hurt=system.currentTick+9;
});

function hammer(s){
    const {e,dx,dz}=s,d=e.dimension,v=e.location;
    const at={x:v.x+dx*3,y:v.y+.6,z:v.z+dz*3};
    e.dimension.playSound("random.anvil_land",v,{volume:2,pitch:rage(e)?.73:.94});
    for(const p of d.getPlayers({location:at,maxDistance:3.2})){
        if(!alive(p)) continue;
        const head=p.getHeadLocation(),origin={...v,y:v.y+2};
        const ray={x:head.x-v.x,y:head.y-origin.y,z:head.z-v.z};
        const len=Math.hypot(ray.x,ray.y,ray.z);
        if(len>.2 && d.getBlockFromRay(origin,{x:ray.x/len,y:ray.y/len,z:ray.z/len},{maxDistance:len-.1})) continue;
        p.applyDamage(rage(e)?17:12,{cause:EntityDamageCause.entityAttack,damagingEntity:e});
    }
    if(!world.gameRules.doMobLoot || !d.isChunkLoaded(at)) return;
    for(let n=0;n<3 && !d.getBlock(at)?.isAir;n++) at.y++;
    if(!d.getBlock(at)?.isAir) return;
    const scrap=[new ItemStack(ns+"junk",5+Math.floor(Math.random()*6))];
    for(let i=0;i<3;i++){
        const tool=new ItemStack("minecraft:"+tools[Math.floor(Math.random()*tools.length)]);
        const durability=tool.getComponent("minecraft:durability");
        durability.damage=durability.maxDurability-1;
        scrap.push(tool);
    }
    for(const item of scrap){
        d.spawnItem(item,at).applyImpulse({x:Math.random()*.7-.35,y:.32,z:Math.random()*.7-.35});
    }
}

function shortCircuit(e){
    const s=actors.get(e.id);
    if(!s || s.dying || s.action!=="atrair") return false;
    e.setDynamicProperty("eb:short",true);
    e.dimension.playSound("random.fizz",e.location,{volume:2});
    sound(e,"hurt",.55);
    const h=health(e);
    if(h.currentValue<=100) act(s,"morte",system.currentTick);
    else h.setCurrentValue(h.currentValue-100);
    return true;
}

function pull(e,h){
    const v=e.location;
    const items=e.dimension.getEntities({type:"minecraft:item",location:v,maxDistance:26});
    for(const item of items){
        if(!item.isValid) continue;
        const a=item.location,x=v.x-a.x,y=v.y+1-a.y,z=v.z-a.z,len=Math.hypot(x,y,z);
        const stack=item.getComponent("minecraft:item")?.itemStack;
        if(!stack || (e.getDynamicProperty("eb:short") && stack.typeId!=="minecraft:water_bucket")) continue;
        if(len<3){
            if(stack.typeId==="minecraft:water_bucket"){
                if(shortCircuit(e)){
                    item.remove();
                    e.dimension.spawnItem(new ItemStack("minecraft:bucket"),v);
                }
                if(actors.get(e.id)?.action!=="atrair") return;
                continue;
            }
            const total=Number(e.getDynamicProperty("eb:absorbed")??0);
            const heal=Math.min(140-total,stack.amount*2,h.effectiveMax-h.currentValue);
            item.remove();
            if(heal<=0) continue;
            h.setCurrentValue(h.currentValue+heal);
            e.setDynamicProperty("eb:absorbed",total+heal);
        }else{
            const speed=item.getVelocity();
            item.applyImpulse({x:x/len*1.15-speed.x,y:y/len*1.15+.08-speed.y,z:z/len*1.15-speed.z});
        }
    }
}
function water(ev,p,e){
    const s=actors.get(e.id);
    if(!s || s.action!=="atrair" || ev.itemStack?.typeId!=="minecraft:water_bucket") return;
    ev.cancel=true;
    const slot=p.selectedSlotIndex;
    system.run(()=>{
        if(!p.isValid || !e.isValid || s.action!=="atrair") return;
        const bag=p.getComponent("minecraft:inventory").container;
        if(bag.getItem(slot)?.typeId!=="minecraft:water_bucket") return;
        if(shortCircuit(e) && p.getGameMode()!=="Creative") bag.setItem(slot,new ItemStack("minecraft:bucket"));
    });
}
world.beforeEvents.playerInteractWithEntity.subscribe(ev=>water(ev,ev.player,ev.target));
world.beforeEvents.itemUse.subscribe(ev=>{
    if(ev.itemStack?.typeId!=="minecraft:water_bucket") return;
    const p=ev.source,target=p.getEntitiesFromViewDirection({maxDistance:6})[0]?.entity;
    if(target?.typeId===king) water(ev,p,target);
});

export function tickKing(s,now){
    const e=s.e,h=health(e),age=now-s.start;
    if(!h || h.currentValue<=0) return;
    if(s.action==="morte"){
        if(age>=100){
            if(world.gameRules.doMobLoot) e.dimension.spawnItem(new ItemStack(ns+"machine_heart"),e.location);
            actors.delete(e.id);
            e.remove();
        }
        return;
    }
    if(s.home && (distance(s.home,e.location)>29 || Math.abs(s.home.y-e.location.y)>9)){
        e.tryTeleport(s.home,{checkForBlocks:true});
    }
    if(s.dying) return;
    if(!s.action && now>=(s.puff??0)){
        if(s.puff) sound(e,"puff",rage(e)?1.2:.95);
        s.puff=now+100+Math.floor(Math.random()*100);
    }
    if(!s.action && now>=(s.step??0)){
        if(s.foot && distance(s.foot,e.location)>.3) sound(e,rage(e)?"rage":"step",rage(e)?.96:.84);
        s.foot={...e.location};s.step=now+(rage(e)?9:16);
    }
    if(s.action==="atrair"){
        if(age>=100 && !s.secondPulse && !e.getDynamicProperty("eb:short")){s.secondPulse=true;sound(e,"magnet",.94);}
        if(age<200) pull(e,h);
        else if(!rage(e)) act(s,"crescer",now);
        else{
            e.setDynamicProperty(phase,undefined);
            s.action=undefined;s.next=now+10;
            e.triggerEvent(ns+"pursue");
        }
        return;
    }
    if(s.action==="crescer"){
        if(age>=64){
            e.triggerEvent(ns+"fury");
            e.setDynamicProperty(phase,undefined);
            s.action=undefined;s.next=now+10;
        }
        return;
    }
    if(rage(e) ? h.currentValue<h.effectiveMax/4 && !e.getDynamicProperty("eb:second_magnet")
               : h.currentValue<h.effectiveMax/2){
        act(s,"atrair",now);return;
    }
    if(s.action==="martelada"){
        if(!s.hit && age>=22){s.hit=true;hammer(s);}
        if(age>=48){
            s.action=undefined;s.next=now+(rage(e)?6:18);
            e.triggerEvent(ns+"pursue");
        }
        return;
    }
    if(now<s.next) return;
    const v=e.location;
    const p=e.dimension.getPlayers({location:v,maxDistance:5}).filter(alive)
        .sort((a,b)=>distance(v,a.location)-distance(v,b.location))[0];
    if(!p || Math.abs(v.y-p.location.y)>2.5) return;
    const a=p.location,yaw=Math.atan2(v.x-a.x,a.z-v.z);
    s.dx=-Math.sin(yaw);s.dz=Math.cos(yaw);
    e.setRotation({x:0,y:yaw*180/Math.PI});
    act(s,"martelada",now);
}
system.runInterval(()=>{
    for(const [id,s] of actors){
        if(!s.e.isValid){actors.delete(id);continue;}
        tickKing(s,system.currentTick);
    }
},2);

// O X no piso já existe nos lixões da versão 9.51. Não depende da orientação Jigsaw.
const arenaKey=(x,y,z)=>"eb:king_"+x+"_"+y+"_"+z;
export function awaken(d,{x,y,z}){
    const key=arenaKey(x,y,z);
    const old=world.getDynamicProperty(key);
    if(old && world.getDynamicProperty(key+"_dry2")) return;
    const block=(i,j,h=0)=>{
        const at={x:x+i,y:y+h,z:z+j};
        return d.isChunkLoaded(at)?d.getBlock(at)?.typeId:undefined;
    };
    for(const i of [-1,1]) for(const j of [-1,1]){
        if(block(i*3,j*3)!=="minecraft:waxed_exposed_copper_grate" ||
            block(i*4,j*4)!=="minecraft:waxed_exposed_cut_copper") return;
    }
    if(!world.getDynamicProperty(key+"_dry2") && !drying.has(key) &&
        [-30,30].every(i=>[-30,30].every(j=>d.isChunkLoaded({x:x+i,y,z:z+j})))){
        drying.add(key);
        system.runJob(drain(d,x,y,z,key));
    }
    if(old){
        for(const s of actors.values()){
            if(!s.home && s.e.isValid && s.e.dimension.id===d.id && distance(s.e.location,{x,z})<31){
                s.home={x:x+.5,y:y+1,z:z+.5};
                s.e.setDynamicProperty("eb:arena",s.home);
            }
        }
        return;
    }
    if(!world.gameRules.doMobSpawning) return;
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let h=1;h<=6;h++)
        if(block(i,j,h)!=="minecraft:air") return;
    const home={x:x+.5,y:y+1,z:z+.5};
    const e=d.spawnEntity(king,home);
    e.setDynamicProperty("eb:arena",home);
    const s=actors.get(e.id);
    if(s) s.home=home;
    world.setDynamicProperty(key,true);
}
// Migração única. Não troca recipientes, conteúdo, nem fontes de água visíveis.
const drying=new Set();
const floorTypes=new Set(["cobblestone","cracked_stone_bricks","cobbled_deepslate","tuff",
    "cracked_deepslate_bricks","gravel","coarse_dirt"].map(id=>"minecraft:"+id));
floorTypes.add(ns+"junk_block");
export function* drain(d,x,y,z,key){
    let complete=true;
    try{
        for(let i=-30;i<=30;i++) for(let j=-30;j<=30;j++){
            if(Math.abs(i)+Math.abs(j)>49) continue;
            if(!d.isChunkLoaded({x:x+i,y,z:z+j})){complete=false;continue;}
            for(let h=-2;h<=6;h++){
                const block=d.getBlock({x:x+i,y:y+h,z:z+j});
                if(!block) continue;
                // Ar com líquido residual pode não sinalizar isWaterlogged. Recriar
                // apenas o vazio sobre o piso rebaixado, sem tocar em água visível.
                if(block.isAir && (block.isWaterlogged ||
                    (h===0 && floorTypes.has(d.getBlock({x:x+i,y:y-1,z:z+j})?.typeId)))){
                    block.setType("minecraft:stone");
                    block.setType("minecraft:air");
                }else if(block.isWaterlogged && ["minecraft:chest","minecraft:barrel","minecraft:iron_bars","minecraft:waxed_exposed_copper_grate"].includes(block.typeId))
                    block.setWaterlogged(false);
            }
            yield;
        }
        if(complete) world.setDynamicProperty(key+"_dry2",true);
    }finally{drying.delete(key);}
}

// A arena atual já traz o Rei. Procurar o X apenas para migrar arenas antigas.
const scanned=new Map();
system.runInterval(()=>{
    const d=world.getDimension("overworld"),online=new Set();
    for(const p of d.getPlayers()){
        online.add(p.id);
        const {x,y,z}=p.location;
        const previous=scanned.get(p.id);
        if(previous && distance(previous,p.location)<12 && Math.abs(previous.y-y)<4 &&
            system.currentTick-previous.time<400) continue;
        scanned.set(p.id,{x,y,z,time:system.currentTick});
        let nearby=false;
        for(const {home,e} of actors.values()){
            if(!home || !e.isValid || e.dimension.id!==d.id || distance(home,p.location)>40) continue;
            nearby=true;
            awaken(d,{x:Math.floor(home.x),y:home.y-1,z:Math.floor(home.z)});
        }
        if(nearby) continue;
        const lo=Math.max(d.heightRange.min,Math.floor(y)-7),hi=Math.min(d.heightRange.max-7,Math.floor(y)+1);
        if(lo>hi) continue;
        const region=new BlockVolume({x:Math.floor(x)-28,y:lo,z:Math.floor(z)-28},
            {x:Math.floor(x)+28,y:hi,z:Math.floor(z)+28});
        const marks=d.getBlocks(region,{includeTypes:["minecraft:waxed_exposed_copper_grate"]},true);
        for(const at of marks.getBlockLocationIterator()) awaken(d,at);
    }
    for(const id of scanned.keys()) if(!online.has(id)) scanned.delete(id);
},60);
