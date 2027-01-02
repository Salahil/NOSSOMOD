import {announce} from "../../lib/notice.js";
import { world, system, ItemStack, GameMode, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { soften, appease, forgiven } from "./progression.js";
import { snapshot, restore, collectRelics, protect, deliver, heart } from "./moon_snapshot.js";
import { explore, build, realm, randomSite, sendHome } from "./moon_land.js";
import { frame, release, escapePoint } from "./moon_portal.js";
import { wander, claim, shadows, observe, hunt, dismiss, fear, miasma, ownerOf, beast, normalSpeed } from "./moon_hunt.js";

const EVENT="eb:moon", PLAYER="eb:moon_player", NEXT="eb:moon_next", OFF="eb:forgotten";
const TOTEM="enormousbedrock:nightmare_totem", PRIZE="eb:moon_prize";
const tr=key=>({translate:"eb.moon."+key});
const cfg=CONFIG.bloodMoon, busy=new Set(),states=new Map();
let pulse=0,event,ready=false,building=false;

const active=p=>event && states.get(p.id)?.id===event.id && !states.get(p.id).out;
const save=(p,s)=>{
    if(s) states.set(p.id,s);else states.delete(p.id);
    if(p.isValid) p.setDynamicProperty(PLAYER,s?JSON.stringify(s):undefined);
};
const persist=()=>world.setDynamicProperty(EVENT,event?JSON.stringify(event):undefined);
const effect=(p,id,n)=>p.addEffect(id,n,{showParticles:false});
function recover(p){
    const data=p.getDynamicProperty(PLAYER);
    if(data){
        const s=JSON.parse(String(data));
        s.retry=0;
        states.set(p.id,s);
    }
    return states.get(p.id);
}
function fog(p,enable){
    try{p.runCommand("fog @s remove eb_moon");}catch{/* sem névoa anterior */}
    if(enable) p.runCommand("fog @s push enormousbedrock:blood_moon eb_moon");
}
function clearDream(p){
    fog(p,false);
    if(p.getDynamicProperty("eb:moon_blind")){
        p.removeEffect("blindness");
        p.setDynamicProperty("eb:moon_blind",undefined);
    }
    miasma.clear(p);
    p.removeTag?.("enormousbedrock:miasma");
}
function veil(p){
    p.setDynamicProperty("eb:moon_blind",true);
    effect(p,"blindness",100);
    p.stopMusic?.();
}
function leave(p,s){
    if(busy.has(p.id) || s.awaitSpawn || s.retry>system.currentTick) return;
    busy.add(p.id);
    const finish=async()=>{
        dismiss(p.id);
        fear.clear(p);normalSpeed(p);
        clearDream(p);
        if(s.escaped && !s.destination){
            s.destination=await escapePoint(s.home,p.id);
            save(p,s);
        }
        if(s.snapshot && !s.relics){
            collectRelics(p,s);save(p,s);
        }
        if(s.snapshot && !await restore(p,s)) return;
        if((s.stage || s.transit || s.snapshot) && !await sendHome(p,s.destination?{...s,home:s.destination}:s)) throw Error("Sem retorno seguro");
        if(!p.isValid) return;
        world.setDynamicProperty("eb:moon_away_"+p.id,undefined);
        fog(p,false);
        if(s.snapshot){
            p.removeEffect("hunger");
            p.removeEffect("poison");
            p.extinguishFire();
        }
        if(s.prize){
            p.addExperience(cfg.xp);s.prize=false;
        }
        if(s.relics?.length) deliver(p,s);
        const key=s.snapshot;
        s.stage=undefined;
        save(p,event?.id===s.id?{id:s.id,out:true}:undefined);
        if(s.escaped) release();
        if(key) world.structureManager.delete(key);
    };
    finish().catch(error=>{s.retry=system.currentTick+100;report(error);
        if(p.isValid && !s.warned){p.sendMessage("Falha ao retornar do pesadelo. Nova tentativa em 5 segundos. "+error);s.warned=true;}}).finally(()=>busy.delete(p.id));
}
function report(error){console.warn("[EB] Reino do Pesadelo "+error);}
function finish(reward=false,completed=false){
    if(!event) return;
    const id=event.id;
    if(completed && !event.manual && world.getPlayers().some(p=>{
        const s=states.get(p.id);
        return s?.id===id && s.full && !s.dead && !s.out && s.stage;
    })) appease();
    event=undefined;persist();
    world.setDynamicProperty(NEXT,world.getAbsoluteTime()+cfg.cooldownDays*24000);
    for(const p of world.getPlayers()){
        const s=states.get(p.id);
        if(s?.id===id && !s.out){
            s.prize=reward;save(p,s);leave(p,s);
        }else if(reward) p.addExperience(cfg.xp);
    }
}
function enlist(p,full){
    const home={...p.location,dim:p.dimension.id};
    save(p,{id:event.id,home,rotation:p.getRotation?.(),full,dead:false,food:p.getComponent("minecraft:player.hunger")?.currentValue??20});
}
export function begin(manual=false){
    if(event || world.getDynamicProperty(OFF) || !world.getPlayers().length) return false;
    if(world.getPlayers().some(p=>{const s=states.get(p.id)??recover(p);return s && !s.out;})) return false;
    const start=Date.now();
    event={id:start,until:start+cfg.minutes*60000,manual};
    persist();
    for(const p of world.getPlayers()) if(!states.get(p.id)?.snapshot && !states.get(p.id)?.stage) enlist(p,true);
    return true;
}
function enter(p,s){
    if(building || busy.has(p.id)) return;
    building=true;busy.add(p.id);
    const visit=async()=>{
        if(!s.snapshot) await snapshot(p,s,save);
        if(!p.isValid || !s.snapshot || !active(p) || s.exit || s.awaitSpawn) return;
        const site=s.respawn || s.home.dim!=="minecraft:overworld" ? randomSite(p) : s.home;
        if(!site) throw Error("Nenhum local de pesadelo disponível");
        s.site=site;
        const join=(a,dim,pos)=>{
            if(!p.isValid || states.get(p.id)!==s || !active(p) || s.exit || s.awaitSpawn) return;
            s.stage=a;s.safe=pos;s.transit=false;s.respawn=false;save(p,s);
            try{
                p.camera?.fade({fadeColor:{red:.49,green:0,blue:.04},fadeTime:{fadeInTime:.25,holdTime:.65,fadeOutTime:.8}});
            }catch{/* Uma câmera de outro complemento não impede a viagem. */}
            protect(p);
            p.teleport(pos,{dimension:dim});
            if(s.taunt){s.taunt=false;speak(p,deathLines);save(p,s);}
            fog(p,true);veil(p);
            p.onScreenDisplay.setTitle(tr("title"),{fadeInDuration:10,stayDuration:36,fadeOutDuration:20});
        };
        await build(site,join);
    };
    visit().catch(error=>{
        report(error);
        s.exit=true;s.full=false;save(p,s);
        if(p.isValid) p.sendMessage("Reino do Pesadelo sem área segura disponível.");
    }).finally(()=>{building=false;busy.delete(p.id);});
}
const deathLines=["Ainda não terminei com você!","Você acha que terminei com você?","O pesadelo ainda chama seu nome!","Continue fugindo, presa!"];
const threats=["Eu sinto seu cheiro...","Posso ouvir os seus passos!","Seu coração tem um cheiro... delicioso!","Suas pegadas são muito irritantes!","Não olhe para trás."];
function speak(p,lines){
    p.sendMessage("§4<o pesadelo> §c"+lines[Math.floor(Math.random()*lines.length)]+"§r");
}
function tick(p){
    const s=states.get(p.id)??(event?recover(p):undefined);
    if(busy.has(p.id)) return;
    if(s?.awaitSpawn){
        if(!(p.getComponent("minecraft:health")?.currentValue>0)) return;
        respawn(p,s);
    }
    if(s && (s.id!==event?.id || s.exit)){
        if(s.out) save(p,undefined);else leave(p,s);
        return;
    }
    if(!event || s?.out) return;
    if(!s){enlist(p,false);return;}
    if(s.won && Date.now()>=s.won){s.exit=true;save(p,s);leave(p,s);return;}
    if(!s.stage?.terrain || p.dimension.id!==realm){
        enter(p,s);return;
    }
    if(p.getGameMode()===GameMode.Creative){
        p.setGameMode(GameMode.Survival);
        speak(p,["Não adianta trapacear!"]);
    }
    if(!s.eerie) s.eerie=system.currentTick+180;
    if(system.currentTick>=s.eerie){
        const angle=Math.random()*Math.PI*2;
        p.playSound("enormousbedrock.dream_eerie",{location:{x:p.location.x+7*Math.sin(angle),y:p.location.y+1,z:p.location.z+7*Math.cos(angle)},volume:1.2,pitch:.72+Math.random()*.45});
        s.eerie=system.currentTick+500+Math.floor(Math.random()*880);
    }
    if(p.isOnGround && system.currentTick>=(s.walkSound??0)){
        const speed=p.getVelocity();
        if(Math.hypot(speed.x,speed.z)>.06){
            p.playSound("enormousbedrock.dream_step",{volume:.35,pitch:1.05+Math.random()*.22});
            s.walkSound=system.currentTick+(p.isSprinting?7:10);
        }
    }
    if(!s.whisper || s.whisper<Date.now()){
        if(s.whisper) speak(p,threats);
        s.whisper=Date.now()+35000+Math.random()*55000;
    }
    if(!miasma.states.has(p.id)) miasma.apply(p,"moon",Math.max(1,Math.ceil((event.until-Date.now())/50)));
    if(pulse%40===0) veil(p);
    const region=Math.floor(p.location.x/16)+","+Math.floor(p.location.z/16);
    if(s.region!==region || pulse%100===0){explore(p.location);s.region=region;}
    if(p.location.y>=-64 && p.location.y<320 && p.dimension.getBlock(p.location)?.typeId==="minecraft:portal"){escape(p,s);return;}
    const food=p.getComponent("minecraft:player.hunger");
    if(food){
        s.food=Math.min(food.currentValue,s.food);
        if(food.currentValue>s.food) food.setCurrentValue(s.food);
    }
    if(!s.won) hunt(p,s,system.currentTick);
    if(pulse%40===0) save(p,s);
}
system.runInterval(()=>{
    pulse+=4;
    if(!ready){
        const saved=world.getDynamicProperty(EVENT);
        if(saved) event=JSON.parse(String(saved));
        for(const p of world.getPlayers()) recover(p);
        ready=true;
    }
    if(event && Date.now()>=event.until) finish(false,true);
    for(const p of world.getPlayers()){
        try{tick(p);}catch(error){
            const s=states.get(p.id);
            if(s){s.exit=true;s.full=false;}
            report(error);
        }
    }
    const allowed=!event && !world.getDynamicProperty(OFF) && world.getAbsoluteTime()>=Number(world.getDynamicProperty(NEXT)??0);
    observe(()=>{if(!event && !world.getDynamicProperty(OFF)) begin(!allowed);},
        allowed,!event && !world.getDynamicProperty(OFF));
    if(pulse%600===0 && allowed){
        const night=world.getTimeOfDay()>=13000 && world.getTimeOfDay()<23000;
        for(const p of world.getDimension("overworld").getPlayers()){
            if((night || p.location.y<50) && Math.random()<cfg.shadowChance) shadows(p,begin);
        }
    }
    if(pulse%20===0) wander(world.getPlayers().filter(p=>active(p) && p.dimension.id===realm && !states.get(p.id).exit));
    if(event && world.getPlayers().length && world.getPlayers().every(p=>states.get(p.id)?.out)) finish();
},4);
world.afterEvents.playerLeave.subscribe(({playerId})=>{
    dismiss(playerId);states.delete(playerId);
});
function respawn(p,s){
    dismiss(p.id);
    s.dead=true;s.taunt=true;s.respawn=true;s.transit=true;s.stage=undefined;s.safe=undefined;s.awaitSpawn=false;
    s.food=p.getComponent("minecraft:player.hunger")?.currentValue??20;
    save(p,s);
}
world.afterEvents.playerSpawn.subscribe(({player:p,initialSpawn})=>{
    normalSpeed(p);
    protect(p,false);
    world.setDynamicProperty("eb:moon_away_"+p.id,undefined);
    const s=recover(p);
    if(p.dimension.id!==realm || !s || s.out) clearDream(p);
    if(!s || s.out) return;
    if(!initialSpawn || s.awaitSpawn) respawn(p,s);
    if(initialSpawn){
        s.full=false;
        if(s.stage && p.dimension.id===realm){fog(p,true);veil(p);}
    }
    save(p,s);
});
world.afterEvents.playerDimensionChange.subscribe(({player:p,toDimension})=>{
    if(toDimension.id===realm) return;
    clearDream(p);
    const s=states.get(p.id);
    if(active(p) && s.stage && !s.awaitSpawn && !s.exit && !busy.has(p.id) && toDimension.id==="minecraft:nether") escape(p,s);
});
world.beforeEvents.entityHurt.subscribe(ev=>{
    const p=ev.hurtEntity;
    if(ev.cancel || p.typeId!=="minecraft:player" || !active(p)) return;
    const s=states.get(p.id);
    if(p.dimension.id===realm && (busy.has(p.id) || s.won)){ev.cancel=true;return;}
});
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>{
    if(!e.isValid || !event) return;
    if(e.typeId==="minecraft:player" && active(e)){
        const s=states.get(e.id);
        s.dead=true;s.awaitSpawn=true;dismiss(e.id);fear.clear(e);miasma.clear(e);save(e,s);
    }
    if(e.typeId!==beast || !e.hasTag("eb_night_actor")) return;
    const s=states.get(ownerOf(e));
    if(!s || s.id!==event.id || s.won) return;
    s.won=Date.now()+20000;
    const player=world.getPlayers().find(p=>p.id===ownerOf(e));
    if(player) save(player,s);
    const prize=new ItemStack(TOTEM);
    prize.setDynamicProperty(PRIZE,event.id);
    e.dimension.spawnItem(prize,e.location);
});
world.afterEvents.playerInventoryItemChange.subscribe(({itemStack:item,player,slot})=>{
    const dream=active(player) && player.dimension.id===realm && !states.get(player.id).exit;
    if(item && (item.typeId===heart || (dream && item.typeId===TOTEM)) && !item.keepOnDeath) protect(player,!!dream);
    if(!event || item?.typeId!==TOTEM || item.getDynamicProperty(PRIZE)!==event.id) return;
    const bag=player.getComponent("minecraft:inventory")?.container;
    if(slot>=0 && slot<bag.size){
        const copy=bag.getItem(slot);
        if(copy?.getDynamicProperty(PRIZE)===event.id){copy.setDynamicProperty(PRIZE,undefined);bag.setItem(slot,copy);}
    }
    finish(true,true);
});
function use(p){
    if(!p.isValid) return;
    const bag=p.getComponent("minecraft:inventory")?.container,slot=p.selectedSlotIndex;
    if(bag?.getItem(slot)?.typeId!==TOTEM) return;
    if(active(p)){
        const s=states.get(p.id);
        if(s.exit) return;
        s.exit=true;s.full=false;save(p,s);
        announce(tr("totem_exit"));
        return;
    }else if(!event && p.dimension.id==="minecraft:overworld" && !world.getDynamicProperty(OFF) && forgiven()){
        world.setDynamicProperty(OFF,true);announce(tr("forgotten"));
    }else{announce(tr("denied"));return;}
    bag.setItem(slot);
}
system.beforeEvents.startup.subscribe(({itemComponentRegistry,customCommandRegistry})=>{
    itemComponentRegistry.registerCustomComponent("enormousbedrock:nightmare",{onUse:({source})=>system.run(()=>use(source))});
    for(const name of ["pesadelo","pesadelo_fim"]){
        customCommandRegistry.registerCommand({name:"enormousbedrock:"+name,description:"Teste do Reino do Pesadelo",
            permissionLevel:CommandPermissionLevel.GameDirectors},()=>{
            system.run(()=>{
                if(name==="pesadelo"){
                    if(!begin(true)) world.sendMessage("Pesadelo indisponível. Confira se há uma sessão ativa, retorno pendente ou perdão permanente.");
                    return;
                }
                finish();
                for(const p of world.getPlayers()){
                    const s=states.get(p.id)??recover(p);
                    clearDream(p);
                    if(s && !s.out){
                        s.exit=true;s.retry=0;s.warned=false;
                        if(p.getComponent("minecraft:health")?.currentValue>0) s.awaitSpawn=false;
                        save(p,s);leave(p,s);
                    }
                }
            });
            return {status:CustomCommandStatus.Success};
        });
    }
});
function escape(p,s){
    if(!s || s.exit || !active(p)) return;
    s.exit=true;s.full=false;s.escaped=true;
    save(p,s);leave(p,s);
}
function rot(p){
    system.run(()=>{
        if(p.isValid && active(p)){effect(p,"poison",60);announce(tr("rot"));}
    });
}
world.beforeEvents.itemUse.subscribe(ev=>{
    const p=ev.source;
    if(!active(p) || p.dimension.id!==realm || ev.itemStack.typeId===TOTEM || ev.itemStack.typeId===heart) return;
    if(ev.itemStack.getComponent("minecraft:food")){
        ev.cancel=true;
        rot(p);
    }
});
world.beforeEvents.playerInteractWithBlock.subscribe(ev=>{
    const p=ev.player;
    if(!active(p) || p.dimension.id!==realm || !ev.isFirstEvent) return;
    const id=ev.itemStack?.typeId;
    if(id==="minecraft:flint_and_steel" || id==="minecraft:fire_charge"){
        const step={Up:"above",Down:"below",North:"north",South:"south",East:"east",West:"west"}[ev.blockFace];
        const loc=ev.block[step]?.()?.location;
        if(loc && frame(p.dimension,loc)){
            ev.cancel=true;
            system.run(()=>{if(p.isValid && p.dimension.id===realm) escape(p,states.get(p.id));});
            return;
        }
    }
    if(id===TOTEM){ev.cancel=true;system.run(()=>use(p));}
});

world.afterEvents.itemCompleteUse.subscribe(({source:p,itemStack})=>{
    if(itemStack?.typeId!==heart || p.typeId!=="minecraft:player") return;
    for(const id of ["weakness","slowness","hunger","mining_fatigue","wither"])
        p.addEffect(id,id==="wither"?400:1200,{amplifier:id==="mining_fatigue"?2:0});
    announce(tr("heart_relief"));
    soften();
});
world.beforeEvents.playerInteractWithEntity.subscribe(ev=>{
    const p=ev.player;
    if(!active(p) || p.dimension.id!==realm || states.get(p.id).exit || !claim(ev.target,p)) return;
    ev.cancel=true;
    system.runTimeout(()=>{
        if(!p.isValid || !active(p)) return;
        const s=states.get(p.id);
        s.exit=true;s.full=false;save(p,s);leave(p,s);
    },28);
});
