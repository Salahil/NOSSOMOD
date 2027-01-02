import {dark} from "./night_light.js";
import {getPlayerLighting,getPlayerAtmospherics} from "@minecraft/server-graphics";
import {announce} from "../../lib/notice.js";
import {world,system,WeatherType,CommandPermissionLevel,CustomCommandStatus} from "@minecraft/server";
import {CONFIG} from "../../config.js";

const cfg=CONFIG.bloodRain,ns="enormousbedrock:",over="minecraft:overworld";
const key="eb:blood_rain",roll=key+"_roll",last=key+"_last",tag="eb_red_night";
const boss=ns+"colossal_clot",brute=ns+"clotted_brute",clot=ns+"clot";
const visitors=new Map(),tinted=new Set();
const night=t=>t>=13000 && t<23000;
const active=()=>world.getDynamicProperty(key)===world.getDay();
const eligible=p=>p.dimension.id===over && (["Survival","Adventure"].includes(p.getGameMode()) ||
    (p.getGameMode()==="Creative" && world.getDynamicProperty(key+"_manual")===true));
let wave=0;

// Guardar todos os biomas visitados para restaurar os valores do pacote do jogador.
const skies=new Map();
function nativeSky(p,on){
    let seen=skies.get(p.id);
    if(!on){
        skies.delete(p.id);
        for(const biome of seen?.values()??[]){
            try{
                getPlayerLighting(biome,p).resetMoonColor();
                const sky=getPlayerAtmospherics(biome,p);
                sky.resetSkyHorizonColor();
                sky.resetSkyZenithColor();
            }catch{/* cliente sem controles gráficos */}
        }
        return;
    }
    const biome=p.dimension.getBiome(p.location);
    if(seen?.has(biome.id)) return;
    if(!seen) skies.set(p.id,seen=new Map());
    seen.set(biome.id,biome);
    try{
        getPlayerLighting(biome,p).setMoonColor({red:1,green:.035,blue:.018});
        const sky=getPlayerAtmospherics(biome,p);
        sky.setSkyHorizonColor({red:.47,green:.018,blue:.033});
        sky.setSkyZenithColor({red:.12,green:.003,blue:.012});
    }catch{/* A névoa também funciona em renderizadores clássicos. */}
}
function tint(p,on){
    if(!on) nativeSky(p,false);
    if(tinted.has(p.id)===on) return;
    try{p.runCommand("fog @s remove eb_red_sky");}catch{/* primeira visita */}
    if(on){
        p.runCommand("fog @s push enormousbedrock:red_sky eb_red_sky");
        tinted.add(p.id);
    }else tinted.delete(p.id);
}
world.afterEvents.playerSpawn.subscribe(({player:p,initialSpawn})=>{
    if(!initialSpawn) return;
    // A pilha de névoa pode sobreviver ao fechamento do jogo.
    tinted.add(p.id);
    tint(p,false);
    if(active() && p.dimension.id===over) tint(p,true);
});
world.afterEvents.playerLeave.subscribe(({playerId})=>{tinted.delete(playerId);skies.delete(playerId);});
world.afterEvents.playerDimensionChange.subscribe(({player:p})=>tint(p,active() && p.dimension.id===over));

function forget(e){
    visitors.delete(e.id);
    if(e.isValid) e.remove();
}
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
    if(e.typeId===clot) system.run(()=>{
        if(e.isValid && e.hasTag(tag)){
            if(active()) visitors.set(e.id,e);
            else forget(e);
        }
    });
});
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
    if(!e.isValid || ![boss,brute,clot].includes(e.typeId) || !e.hasTag(tag)) return;
    if(!active() || e.getDynamicProperty(key)!==world.getDay() || e.dimension.id!==over) forget(e);
    else visitors.set(e.id,e);
});
const resumeWeather=key+"_weather";
function suppressRain(){
    world.getDimension("overworld").setWeather(WeatherType.Clear,140);
}
world.afterEvents.weatherChange.subscribe(({dimension,newWeather,previousWeather})=>{
    if(!active() || ![over,"overworld"].includes(dimension)) return;
    if(newWeather===WeatherType.Clear){
        if(previousWeather && previousWeather!==WeatherType.Clear && !world.getDynamicProperty(resumeWeather))
            world.setDynamicProperty(resumeWeather,previousWeather);
    }else{
        world.setDynamicProperty(resumeWeather,newWeather);
        system.run(()=>{if(active()) suppressRain();});
    }
});
function end(){
    const running=world.getDynamicProperty(key)!==undefined;
    if(running) announce("§cA Lua de Sangue se dissipou.");
    world.setDynamicProperty(key,undefined);
    const resume=world.getDynamicProperty(resumeWeather);
    world.setDynamicProperty(resumeWeather,undefined);
    if(running) world.getDimension("overworld").setWeather(
        resume===WeatherType.Rain || resume===WeatherType.Thunder ? resume : WeatherType.Clear);
    world.setDynamicProperty(key+"_boss",undefined);
    world.setDynamicProperty(key+"_manual",undefined);
    for(const p of world.getPlayers()) tint(p,false);
    for(const e of visitors.values()) forget(e);
}
export function beginRain(manual=false){
    if(active()) return;
    if(manual && !night(world.getTimeOfDay())) world.setTimeOfDay(13000);
    const day=world.getDay();
    world.setDynamicProperty(roll,day);
    world.setDynamicProperty(last,day);
    world.setDynamicProperty(key,day);
    world.setDynamicProperty(key+"_manual",manual);
    world.setDynamicProperty(key+"_boss",Math.random()<cfg.bossChance);
    wave=0;
    suppressRain();
    announce("§cA Lua de Sangue nasceu. A carne desperta sob a chuva.");
    for(const p of world.getPlayers()) if(p.dimension.id===over){
        tint(p,true);
        p.sendMessage("§4<A Consciência> §cA Lua de Sangue nasceu. A carne desperta sob a chuva.");
    }
}
function visitor(p,id){
    const d=p.dimension,big=id===boss;
    for(let i=0;i<6;i++){
        const a=Math.random()*Math.PI*2+(id===boss?0:id===brute?2:4),r=16+Math.random()*13;
        const x=Math.floor(p.location.x+r*Math.sin(a)),z=Math.floor(p.location.z+r*Math.cos(a));
        if(!d.isChunkLoaded({x,y:64,z})) continue;
        // O topo recebe luz do céu. Procurar também piso sob coberturas e em cavernas.
        let floor=d.getTopmostBlock({x,z});
        if(!floor || floor.y+1>=d.heightRange.max) continue;
        if(floor.y>p.location.y+12 || !dark(d,{x,y:floor.y+1,z})){
            floor=undefined;
            const mid=Math.floor(p.location.y);
            for(let n=0;n<=24;n++){
                const y=mid+(n%2?(n+1)/2:-n/2);
                if(y<=d.heightRange.min || y+9>=d.heightRange.max) continue;
                if(!d.getBlock({x,y,z})?.isAir || !dark(d,{x,y,z})) continue;
                const below=d.getBlock({x,y:y-1,z});
                if(below && !below.isAir && !below.isLiquid){floor=below;break;}
            }
        }
        if(!floor || floor.isLiquid || /leaves|cactus|magma|campfire|fire|powder_snow/.test(floor.typeId)
            || Math.abs(floor.y-p.location.y)>12) continue;
        const y=floor.y+(id===brute?1:4);
        if(y+5>=d.heightRange.max) continue;
        const radius=big?2:id===brute?1:0;
        let clear=true;
        for(let dx=-radius;dx<=radius && clear;dx++) for(let dz=-radius;dz<=radius && clear;dz++){
            const at={x:x+dx,y,z:z+dz};
            if(!d.isChunkLoaded(at)){clear=false;break;}
            for(let n=0;n<(big?5:3);n++) if(!d.getBlock({...at,y:y+n})?.isAir || !dark(d,{...at,y:y+n})){clear=false;break;}
        }
        if(!clear) continue;
        const e=d.spawnEntity(id,{x:x+.5,y,z:z+.5});
        e.addTag(tag);e.setDynamicProperty(key,world.getDay());
        visitors.set(e.id,e);
        return true;
    }
    return false;
}
function populate(p){
    if(!eligible(p) || !world.gameRules.doMobSpawning || visitors.size>=32) return;
    const near=p.dimension.getEntities({location:p.location,maxDistance:56});
    const count=id=>near.filter(e=>e.typeId===id).length;
    if(world.getDynamicProperty(key+"_boss") && !count(boss) && visitor(p,boss)){
        world.setDynamicProperty(key+"_boss",false);
    }
    if(visitors.size<32 && count(brute)<4) visitor(p,brute);
    if(visitors.size<32 && count(clot)<9) visitor(p,clot);
}
// Chuva própria da Superfície. Não substitui as texturas de outros climas.
function sky(p){
    nativeSky(p,true);
    const d=p.dimension,v=p.getHeadLocation();
    const y=Math.min(d.heightRange.max-1,v.y+11);
    if(y<=v.y || !d.isChunkLoaded(v)) return;
    const roof=d.getTopmostBlock(v);
    if(roof && roof.y>=v.y) return;
    if(system.currentTick%60<5) p.playSound("ambient.weather.rain",{volume:.55,pitch:.82});
    p.spawnParticle(ns+"red_rain",{x:v.x,y,z:v.z});
}
export function pulse(){
    const day=world.getDay(),t=world.getTimeOfDay();
    if(world.getDynamicProperty(key)!==undefined && (!active() || !night(t) || (world.getDynamicProperty("eb:forgotten") && !world.getDynamicProperty(key+"_manual")))) end();
    if(!active()){
        if(!night(t) || world.getDynamicProperty(roll)===day || world.getDynamicProperty("eb:forgotten")) return;
        world.setDynamicProperty(roll,day);
        if(day-Number(world.getDynamicProperty(last)??-100)<cfg.cooldownDays || Math.random()>=cfg.nightChance) return;
        beginRain();
    }
    const now=system.currentTick,players=world.getPlayers();
    if(now%100<5) suppressRain();
    if(now>=wave){
        for(const [id,e] of visitors){
            if(!e.isValid) visitors.delete(id);
            else if(e.dimension.id!==over || !players.some(p=>p.dimension.id===over &&
                Math.hypot(p.location.x-e.location.x,p.location.z-e.location.z)<96)) forget(e);
        }
    }
    for(const p of players){
        const here=p.dimension.id===over;
        tint(p,here);
        if(!here) continue;
        try{
            if(now>=wave) populate(p);
            sky(p);
        }catch(error){
            if(error.name!=="LocationInUnloadedChunkError" && error.name!=="InvalidEntityError") throw error;
        }
    }
    if(now>=wave) wave=now+160;
}
system.runInterval(pulse,5);
system.beforeEvents.startup.subscribe(({customCommandRegistry})=>{
    for(const name of ["lua_sangue","lua_fim"]){
        customCommandRegistry.registerCommand({name:ns+name,description:"Lua de Sangue na Superfície",
            permissionLevel:CommandPermissionLevel.GameDirectors},()=>{
            system.run(()=>name==="lua_sangue"?beginRain(true):end());
            return {status:CustomCommandStatus.Success};
        });
    }
});
