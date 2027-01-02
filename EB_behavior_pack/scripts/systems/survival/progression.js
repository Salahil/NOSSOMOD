import {announce} from "../../lib/notice.js";
import { world, system, ItemStack, EnchantmentTypes, EquipmentSlot, CommandPermissionLevel, CustomCommandStatus, CustomCommandParamType } from "@minecraft/server";
import { CONFIG } from "../../config.js";
import { forgeOutput } from "../../lib/forge_output.js";
import { key, attackBonus } from "../../lib/temper.js";
import { gearType, compatible, hasRune } from "../../lib/rune_rules.js";
import { family, weaken, status } from "../../lib/rune_actions.js";

const MARK="enormousbedrock:enemy_gear", SETTINGS="eb:enemy_scaling";
const R=CONFIG.runes, slots=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Mainhand,EquipmentSlot.Offhand];
function settings(){
    const cfg=JSON.parse(String(world.getDynamicProperty(SETTINGS)??"{}"));
    if(!cfg.v15){
        if(cfg.rank!==undefined) cfg.rank*=3;
        if(cfg.quality!==undefined) cfg.quality*=3;
        cfg.v15=true;
    }
    return cfg;
}
export function scaling(day=world.getDay(),overrides=settings()){
    const peace=world.getDynamicProperty("eb:forgotten")===true;
    const offset=JSON.parse(String(world.getDynamicProperty("eb:mercy")??"{}"));
    const days=Math.max(0,day-(offset.day??0));
    const age=offset.day===undefined?day:offset.age+days;
    const normal=day<=160?20+day*1.125:200+Math.floor((day-160)/10);
    const raw=offset.day===undefined?normal:offset.bonus+normal-offset.base;
    const bonus=peace?0:overrides.bonus??Math.max(0,raw);
    const chance=peace?0:overrides.chance??Math.min(100,age*100/199);
    const quality=peace?0:overrides.quality??Math.min(15,Math.ceil(age*15/199));
    const rank=peace?0:overrides.rank??Math.min(15,Math.floor(age*15/199));
    const drop=overrides.drop??Math.max(0,25*(1-age/199));
    return {bonus,damage:100+bonus,chance,quality,rank,drop,normal,age};
}
export function soften(){
    const day=world.getDay(),s=scaling(day,{});
    const bonus=s.bonus*.85,age=Math.min(199,s.age)*.85;
    world.setDynamicProperty("eb:mercy",JSON.stringify({
        day,base:s.normal,bonus:bonus<=1?0:bonus,age:age*100/199<=1?0:age
    }));
}
export function appease(){
    const day=world.getDay(),s=scaling(day,{});
    // Arredondar o resíduo abaixo de um ciclo de calmaria evita um piso inalcançável.
    const half=value=>value/2<CONFIG.bloodMoon.cooldownDays+1?0:value/2;
    world.setDynamicProperty("eb:mercy",JSON.stringify({day,base:s.normal,age:half(Math.min(199,s.age)),bonus:half(s.bonus)}));
}
export function forgiven(){
    const s=scaling();
    return s.bonus<=1 && s.chance<=1 && s.rank===0;
}
const lastDay="eb:scaling_day";
system.runInterval(()=>{
    const day=world.getDay(),previous=world.getDynamicProperty(lastDay);
    if(previous===day) return;
    world.setDynamicProperty(lastDay,day);
    if(typeof previous==="number" && scaling(day).bonus>scaling(previous).bonus)
        announce({translate:"eb.world.hate"});
},20);

const marked=item=>item?.getDynamicProperty(MARK);
const tagged=item=>item?.getLore?.()[0]?.endsWith(marker)===true;
const blocked=item=>marked(item)===true || tagged(item);
const armorParts=["helmet","chestplate","leggings","boots"];
const wielders=new Map([
    ...["zombie","frostbite","zombie_villager","zombie_villager_v2","husk","drowned","zombie_pigman","wither_skeleton","piglin"]
        .map(id=>[id,"sword"]),
    ["skeleton","bow"],
    ["stray","bow"],["bogged","bow"],["parched","bow"],["pillager","crossbow"],["vindicator","axe"],["piglin_brute","axe"]
].map(([id,type])=>["minecraft:"+id,type]));
const alternatives={
    armor:[["fire_protection",4],["projectile_protection",4]],
    sword:[["knockback",2],["fire_aspect",2]],
    axe:[["smite",5],["bane_of_arthropods",5]],
    bow:[["punch",2],["flame",1]],
    crossbow:[["piercing",4],["multishot",1]]
};
function enchant(item,type,rank,variant){
    const comp=item.getComponent("minecraft:enchantable");
    if(!comp) return;
    const category=armorParts.includes(type)?"armor":type;
    const standard={armor:"protection",bow:"power",crossbow:"quick_charge",sword:"sharpness",axe:"sharpness"};
    const [id,cap]=variant?alternatives[category][variant-1]:[standard[category],5];
    const kind=EnchantmentTypes.get(id);
    if(!kind) return;
    const entry={type:kind,level:Math.min(rank,kind.maxLevel,cap)};
    if(comp.canAddEnchantment(entry)) comp.addEnchantment(entry);
}
const PROFILE="eb:mob_loadout", marker="§0EB:mob";
const paths=["armor.head","armor.chest","armor.legs","armor.feet","weapon.mainhand"];
const standard=["golden","copper","chainmail","iron","diamond"];
export function outfit(type,quality){
    if(!wielders.has(type) || quality<=0) return [];
    const pool=type.includes("piglin") || type==="minecraft:zombie_pigman"?["leather","golden","netherite"]:
        type==="minecraft:wither_skeleton"?["leather","chainmail"]:
        ["minecraft:pillager","minecraft:vindicator"].includes(type)?["leather","chainmail","iron"]:standard;
    const first=Math.floor(Math.random()*4),weapon=wielders.get(type),parts=[];
    const count=Math.min(5,Math.floor((quality-1)/3)+1);
    for(let n=0;n<count;n++){
        const i=n===4?4:(first+n)%4;
        const index=Math.floor((quality-1)*pool.length/15);
        const metal=pool[Math.max(0,index-(quality<15 && Math.random()<(15-quality)/30?1:0))];
        const id=i<4?metal+"_"+armorParts[i]:["bow","crossbow"].includes(weapon)?weapon:
            (metal==="chainmail" || metal==="leather"?"stone":metal)+"_"+weapon;
        parts.push({i,id});
    }
    return parts;
}
function rollRunes(id,rank){
    if(!rank) return [];
    const item=new ItemStack("minecraft:"+id),choices=Object.keys(R),picked=[];
    while(choices.length && picked.length<Math.ceil(rank/2)){
        const name=choices.splice(Math.floor(Math.random()*choices.length),1)[0];
        if(!compatible(item,R[name])) continue;
        picked.push(name);
        item.setLore([...item.getRawLore(),{translate:"eb.lore."+R[name].id.split(":")[1]}]);
    }
    return picked;
}

function makeItem({id,rank,runes,variant=0},enemy=true){
    const item=new ItemStack("minecraft:"+id);
    if(enemy) item.setDynamicProperty(MARK,true);
    if(!rank) return item;
    const type=gearType(item);
    enchant(item,type,rank,variant);
    const selected=runes?runes.map(name=>R[name]):[R.guardian,R.warrior,R.noble,R.immortal,R.emperor];
    for(const rune of selected){
        if(rune && compatible(item,rune)) item.setLore([...item.getRawLore(),{translate:"eb.lore."+rune.id.split(":")[1]}]);
    }
    const forged=forgeOutput(item,rank);
    forged.setDynamicProperty(key,rank);
    if(enemy) forged.setDynamicProperty(MARK,true);
    return forged;
}
const profile=e=>wielders.has(e?.typeId)?JSON.parse(String(e.getDynamicProperty?.(PROFILE)??"[]")):[];
// Usado somente para consultas de combate. As cópias de saque são criadas separadamente.
const templates=new Map();
const templateKey=p=>p.id+"_"+p.rank+"_"+(p.variant??0)+"_"+(p.runes??[]).join("-");
function prepare(parts){
    for(const entry of parts){
        const id=templateKey(entry);
        if(!templates.has(id)) templates.set(id,makeItem(entry));
    }
}
function equipment(e,i){
    const actual=e.getComponent("minecraft:equippable")?.getEquipment(slots[i]);
    if(actual && !tagged(actual)) return actual;
    const entry=profile(e).find(part=>part.i===i);
    return entry?templates.get(templateKey(entry)):actual;
}
function viaTable(e,part){
    const cmd="loot replace entity @s slot."+paths[part.i]+" 0 1 loot \"eb_gear/"+part.id+"_"+part.rank+(part.variant?"_v"+part.variant:"")+"\"";
    try{
        return e.runCommand(cmd).successCount>0;
    }catch(error){
        if(e.isValid) console.warn("[EB] "+e.typeId+" "+part.id+" "+error);
        return false;
    }
}
function install(e,part){
    const eq=e.getComponent("minecraft:equippable"),slot=slots[part.i];
    if(eq){
        const current=eq.getEquipment(slot);
        if(current && (marked(current)||tagged(current))) return true;
        if(current && (current.nameTag || current.getRawLore().length || current.getDynamicPropertyIds().length)) return false;
        const item=makeItem(part);
        try{
            if(eq.setEquipment(slot,item)!==false && marked(eq.getEquipment(slot))) return true;
        }catch{
            if(!e.isValid) return false;
        }
    }
    // Algumas entidades só expõem os espaços por comando.
    return viaTable(e,part);
}
function barding(rider,quality){
    const horse=rider.getComponent("minecraft:riding")?.entityRidingOn;
    if(!horse?.isValid || !["minecraft:zombie_horse","minecraft:skeleton_horse"].includes(horse.typeId)) return;
    if(horse.getDynamicProperty("eb:barding")) return;
    const metal=["leather","copper","golden","iron","diamond"][Math.floor((quality-1)/3)];
    const id=metal+"_horse_armor";
    if(horse.typeId==="minecraft:skeleton_horse") horse.triggerEvent("enormousbedrock:barding");
    system.run(()=>{
        if(!horse.isValid || !rider.isValid || rider.getComponent("minecraft:riding")?.entityRidingOn?.id!==horse.id) return;
        const bag=horse.getComponent("minecraft:inventory")?.container;
        if(bag && bag.size>1){
            if(bag.getItem(1)) return;
            const item=new ItemStack("minecraft:"+id);
            item.setDynamicProperty(MARK,true);
            bag.setItem(1,item);
        }else{
            const cmd='loot replace entity @s slot.armor.body 0 1 loot "eb_gear/'+id+'"';
            if(!horse.runCommand(cmd).successCount) return;
        }
        horse.setDynamicProperty("eb:barding",true);
    });
}
export function improve(e,{quality,rank,drop}){
    barding(e,quality);
    const parts=[];
    for(const gear of outfit(e.typeId,quality)){
        const level=Math.floor(rank/3)+(Math.random()<rank%3/3?1:0);
        const part={...gear,rank:level,drop,variant:level?Math.floor(Math.random()*3):0,runes:rollRunes(gear.id,level)};
        if(install(e,part)) parts.push(part);
    }
    e.setDynamicProperty?.(PROFILE,JSON.stringify(parts));
    const current=e.getComponent("minecraft:equippable");
    prepare(parts.filter(p=>!marked(current?.getEquipment(slots[p.i]))));
    // Revalida depois que o jogo termina de aplicar o equipamento inicial do ovo.
    system.runTimeout(()=>{
        if(!e.isValid) return;
        const eq=e.getComponent("minecraft:equippable");
        barding(e,quality);
        if(!eq) return;
        for(const part of parts){
            const item=eq.getEquipment(slots[part.i]);
            if(!marked(item) && !tagged(item) && !item?.nameTag && !item?.getRawLore().length){
                if(viaTable(e,part)) prepare([part]);
            }
        }
    },5);
}
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>{
    if(!e.isValid || !wielders.has(e.typeId) || world.gameRules.doMobLoot===false) return;
    for(const part of profile(e)){
        if(Math.random()*100<part.drop) e.dimension.spawnItem(makeItem(part,false),e.location);
    }
});
function discard(e){
    if(e.isValid && e.typeId==="minecraft:item" && blocked(e.getComponent("minecraft:item")?.itemStack)) e.remove();
}
world.afterEvents.entityLoad.subscribe(({entity})=>{
    if(!entity.isValid) return;
    discard(entity);
    if(entity.isValid && wielders.has(entity.typeId)) prepare(profile(entity));
});
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
    if(!e.isValid) return;
    if(e.typeId==="minecraft:item"){discard(e);return;}
    if(!wielders.has(e.typeId)) return;
    const cfg=scaling();
    if(!cfg.quality || Math.random()*100>=cfg.chance) return;
    system.runTimeout(()=>{if(e.isValid) improve(e,cfg);},3);
});
world.afterEvents.playerInventoryItemChange.subscribe(({player,itemStack,slot})=>{
    if(!blocked(itemStack)) return;
    const bag=player.getComponent("minecraft:inventory")?.container;
    if(bag && slot>=0 && slot<bag.size && blocked(bag.getItem(slot))) bag.setItem(slot);
});

world.beforeEvents.entityHurt.subscribe(event=>{
    if(event.cancel || event.damage<=0) return;
    const victim=event.hurtEntity,source=event.damageSource;
    if(victim.typeId==="minecraft:player"){
        if(!["entityAttack","entityExplosion","projectile","sonicBoom","ramAttack","charging","maceSmash","magic","selfDestruct"].includes(source.cause)) return;
        const attacker=source.damagingProjectile?.getComponent("minecraft:projectile")?.owner??source.damagingEntity;
        if(!attacker?.isValid || attacker.typeId==="enormousbedrock:wendigo" || attacker.typeId==="minecraft:player" ||
            !(family(attacker,"monster") || attacker.getComponent("minecraft:health"))) return;
        const weapon=equipment(attacker,4);
        // O sistema de têmpera já soma o bônus corpo a corpo.
        if(marked(weapon) && (source.damagingProjectile || !marked(attacker.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)))) event.damage+=attackBonus(Number(weapon.getDynamicProperty(key)));
        const before=event.damage;
        event.damage*=scaling().damage/100;
        if(settings().bonus!==undefined){
            const after=event.damage,attackerId=attacker.typeId;
            system.run(()=>{
                if(victim.isValid) /** @type {import("@minecraft/server").Player} */ (victim).onScreenDisplay.setActionBar(
                    attackerId+" "+before.toFixed(2)+" → "+after.toFixed(2)+" HP");
            });
        }
    }else if(family(victim,"monster")){
        let defense=0,resistance=0;
        const eq=victim.getComponent("minecraft:equippable");
        for(let i=0;i<4;i++){
            const piece=equipment(victim,i);
            if(marked(piece) && !marked(eq?.getEquipment(slots[i]))){
                const rank=Number(piece.getDynamicProperty(key));
                if(rank>=4) defense+=.16;
                if(rank>=3) resistance+=.08;
            }
            if(marked(piece) && hasRune(piece,R.guardian)) event.damage*=hasRune(piece,R.immortal) ? .88 : .95;
        }
        if(["entityAttack","projectile","entityExplosion","blockExplosion","maceSmash","ramAttack","charging"].includes(source.cause)){
            event.damage*=1-defense;
            if(source.damagingProjectile || source.cause.endsWith("Explosion")) event.damage*=1-resistance;
        }
    }
});
world.afterEvents.entityHurt.subscribe(({hurtEntity:v,damageSource:s})=>{
    const mob=s.damagingEntity;
    if(!v.isValid || v.typeId!=="minecraft:player" || !family(mob,"monster")) return;
    const weapon=equipment(mob,4);
    if(!marked(weapon)) return;
    if(hasRune(weapon,R.guardian)) status(v,"slowness",CONFIG.runeBalance.immobilizeTicks,9);
    if(hasRune(weapon,R.noble)) weaken(v);
});

system.beforeEvents.startup.subscribe(({customCommandRegistry:registry})=>{
    const num=CustomCommandParamType.Float,integer=CustomCommandParamType.Integer;
    function command(name,description,params,edit,optionalParameters=[]){
        registry.registerCommand({name:"enormousbedrock:"+name,description,
            permissionLevel:CommandPermissionLevel.GameDirectors,mandatoryParameters:params,optionalParameters},(origin,...args)=>{
            const update=edit(...args);
            if(!update) return {status:CustomCommandStatus.Failure,message:"Valores fora do intervalo"};
            const sender=origin.sourceEntity;
            system.run(()=>{
                const next=name==="progressao_auto"?{}:{...settings(),...update};
                world.setDynamicProperty(SETTINGS,JSON.stringify(next));
                const {damage,bonus,chance,quality,rank,drop}=scaling();
                if(sender?.isValid && sender.typeId==="minecraft:player"){
                    /** @type {import("@minecraft/server").Player} */ (sender).sendMessage(
                        "Dia "+(world.getDay()+1)+" | Dano +"+bonus+"% (×"+damage/100+") | Equipamento "+chance.toFixed(3)+"% | Qualidade "+quality+" | Aprimoramento "+rank+" | Saque "+drop.toFixed(1)+"%");
                    if(name==="progressao"){
                        const player=/** @type {import("@minecraft/server").Player} */ (sender);
                        const target=player.getEntitiesFromViewDirection({maxDistance:24})[0]?.entity;
                        if(!target) return;
                        const parts=profile(target);
                        if(!parts.length) player.sendMessage("Sem equipamento gerado pelo pacote.");
                        for(const i of slots.keys()){
                            const item=equipment(target,i);
                            if(item) player.sendMessage(item.typeId+" | Têmpera "+(item.getDynamicProperty(key)??0)+
                                " | Runas "+item.getRawLore().filter(l=>l.translate?.startsWith("eb.lore.")).length+
                                " | Encantos "+(item.getComponent("minecraft:enchantable")?.getEnchantments().length??0)+
                                (blocked(item)?" | Saque "+(parts.find(p=>p.i===i)?.drop??0).toFixed(1)+"%":" | Saque normal"));
                        }
                    }
                }
            });
            return {status:CustomCommandStatus.Success};
        });
    }
    command("dano","Bônus de dano das criaturas em % (0 a 1000)",[{name:"percentual",type:num}],
        bonus=>bonus>=0 && bonus<=1000 && {bonus});
    const percent=value=>value>=0 && value<=100;
    command("equipamento","Chance, qualidade, aprimoramento e saque",[{name:"chance",type:num},{name:"qualidade",type:integer}],
        (chance,quality,rank=quality,drop=0)=>percent(chance) && quality>=0 && quality<=15 && rank>=0 && rank<=15 &&
            percent(drop) && {chance,quality,rank,drop},[{name:"aprimoramento",type:integer},{name:"saque",type:num}]);
    command("chance","Chance de equipamento (0 a 100)",[{name:"percentual",type:num}],chance=>percent(chance) && {chance});
    command("qualidade","Quantidade e material (0 a 15)",[{name:"nivel",type:integer}],quality=>quality>=0 && quality<=15 && {quality});
    command("aprimoramento","Têmpera, runas e encantamentos (0 a 15)",[{name:"nivel",type:integer}],rank=>rank>=0 && rank<=15 && {rank});
    command("saque","Chance de receber cada peça (0 a 100)",[{name:"percentual",type:num}],drop=>percent(drop) && {drop});
    registry.registerCommand({name:"enormousbedrock:receitas",description:"Desbloquear todas as receitas para mim",
        permissionLevel:CommandPermissionLevel.GameDirectors},origin=>{
        const player=origin.sourceEntity;
        if(player?.typeId!=="minecraft:player") return {status:CustomCommandStatus.Failure,message:"Use como jogador"};
        system.run(()=>{if(player.isValid) player.runCommand("recipe give @s *");});
        return {status:CustomCommandStatus.Success};
    });
    command("progressao_auto","Retomar progressão por dia",[],()=>({}));
    command("progressao","Consultar dano e equipamento",[],()=>({}));
});
