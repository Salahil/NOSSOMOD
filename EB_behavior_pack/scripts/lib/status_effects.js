import {noticeVisible} from "./notice.js";
import { graveCards } from "./graves.js";
import { ActionFormData, FormCancelationReason } from "@minecraft/server-ui";
import { system, world, InputButton, ButtonState, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";

// Os sistemas registram seus efeitos ao iniciar. Cada origem tem uma expiração
// independente. Uma renovação não adianta o próximo pulso de dano.
const definitions = new Map();
export function defineStatus(id, translation, {actionBar=true}={}) {
    if (definitions.has(id)) throw new Error("Duplicate status " + id);
    const states = new Map();
    const status = {
        id, translation, states, actionBar,
        apply(entity, source, ticks) {
            let state = states.get(entity.id);
            if (!state) {
                state = {entity, sources:new Map(), next:system.currentTick+20};
                states.set(entity.id,state);
                entity.addTag?.(id);
            }
            state.entity = entity;
            const old = state.sources.get(source) ?? 0;
            const until = Math.max(old, system.currentTick+ticks);
            state.sources.set(source,until);
            return until;
        },
        clear(entity) {
            if (states.delete(entity.id) && entity.isValid) entity.removeTag?.(id);
        },
        expire(state) {
            for (const [source,end] of state.sources) {
                if (system.currentTick >= end) state.sources.delete(source);
            }
            if (state.sources.size && state.entity.isValid) return false;
            status.clear(state.entity);
            return true;
        }
    };
    definitions.set(id,status);
    return status;
}

export function getStatuses(entity) {
    const result = [];
    for (const {id,translation,states} of definitions.values()) {
        const state = states.get(entity.id);
        if (!state) continue;
        const sources = Array.from(state.sources, ([source,end]) => ({
            source, ticks:Math.max(0,end-system.currentTick)
        }));
        result.push({id,translation,sources});
    }
    return result;
}

function hudStatuses(player) {
    const target = player.getEntitiesFromViewDirection({maxDistance:16})[0]?.entity;
    /** @type {import("@minecraft/server").RawMessage[]} */
    const rawtext = [];
    for (const entity of [player,target]) {
        if (!entity) continue;
        for (const status of getStatuses(entity)) {
            if (!definitions.get(status.id)?.actionBar) continue;
            if (rawtext.length) rawtext.push({text:"  "});
            if (entity !== player) rawtext.push({text:"§7⊕ "});
            rawtext.push({translate:status.translation});
            for (const {source,ticks} of status.sources) {
                rawtext.push({text:" §b"},{translate:"eb.source."+source},{text:" §b"+time(ticks)});
            }
        }
    }
    return rawtext;
}

system.runInterval(() => {
    if (![...definitions.values()].some(def=>def.actionBar && def.states.size)) return;
    for (const player of world.getPlayers()) {
        const rawtext = hudStatuses(player);
        if (rawtext.length && !noticeVisible()) player.onScreenDisplay.setActionBar({rawtext});
    }
},10);

const names = {
    speed: "potion.moveSpeed",
    slowness: "potion.moveSlowdown",
    haste: "potion.digSpeed",
    mining_fatigue: "potion.digSlowDown",
    strength: "potion.damageBoost",
    instant_health: "potion.heal",
    instant_damage: "potion.harm",
    jump_boost: "potion.jump",
    nausea: "potion.confusion",
    regeneration: "potion.regeneration",
    resistance: "potion.resistance",
    fire_resistance: "potion.fireResistance",
    water_breathing: "potion.waterBreathing",
    invisibility: "potion.invisibility",
    blindness: "potion.blindness",
    night_vision: "potion.nightVision",
    hunger: "potion.hunger",
    weakness: "potion.weakness",
    poison: "potion.poison",
    wither: "potion.wither",
    health_boost: "potion.healthBoost",
    absorption: "potion.absorption",
    saturation: "potion.saturation",
    levitation: "potion.levitation",
    fatal_poison: "eb.effects.fatal",
    conduit_power: "potion.conduitPower",
    slow_falling: "potion.slowFalling",
    bad_omen: "effect.badOmen",
    village_hero: "effect.villageHero",
    darkness: "effect.darkness",
    trial_omen: "effect.trial_omen",
    raid_omen: "effect.raid_omen",
    wind_charged: "effect.wind_charged",
    weaving: "effect.weaving",
    oozing: "effect.oozing",
    infested: "effect.infested",
    breath_of_the_nautilus: "effect.customNautilus",
    ancient_grudge: "eb.ancient_grudge",
    coragem: "eb.courage",
};

const icons = {
    ancient_grudge:"items/soul_ashes", coragem:"items/emperor_rune",
    instant_health:"items/potion_bottle_heal", instant_damage:"items/potion_bottle_harm",
    saturation:"items/carrot_golden", fatal_poison:"ui/poison_effect"
};

function time(ticks) {
    if (ticks < 0 || !Number.isFinite(ticks)) return "∞";
    const seconds = Math.ceil(ticks/20);
    return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}

function effectsOf(entity) {
    /** @type {{key:string, name:import("@minecraft/server").RawMessage, sources:{source:string,ticks:number}[], level:string}[]} */
    const entries = getStatuses(entity).map(({id,translation,sources})=>({
        key:id.split(":").pop(), name:{translate:translation}, sources, level:""
    }));
    for (const effect of entity.getEffects()) {
        const id = effect.typeId.replace(/^minecraft:/,"");
        const key = id === "hero_of_the_village" ? "village_hero" : id;
        const rank = effect.amplifier+1;
        entries.push({
            key, name:Object.prototype.hasOwnProperty.call(names,key) ? {translate:names[key]} : {text:key},
            sources:[{source:"",ticks:effect.duration}],
            level:rank > 1 ? " "+(["","I","II","III","IV","V","VI"][rank] ?? rank) : ""
        });
    }
    return entries;
}

function effectCard({key,name,sources,level},target) {
    const known = Object.prototype.hasOwnProperty.call(names,key);
    const icon = known ? (icons[key] ?? "ui/"+key+"_effect") : "ui/effect_background";
    const tip = {translate:known ? "eb.tip."+key : "eb.effects.unknown"};
    const duration = sources.some(s=>s.ticks<0) ? "∞" : time(Math.max(...sources.map(s=>s.ticks)));
    const title = {rawtext:[name,{text:"§r"+level}]};
    const label = key === "ancient_grudge" ? {translate:"eb.effects.grudge"} : name;
    const button = {rawtext:[{text:target ? "§6⊕ §r" : "§r"},label,
        {text:"§r"+level+"  §e"+duration+"\n§7"},tip]};
    const detail = [tip,{text:"\n"}];
    for (const {source,ticks} of sources) {
        detail.push({text:"\n§r"},{translate:source ? "eb.source."+source : "eb.effects.time"},
            {text:"  §b"+time(ticks)});
    }
    return {title,button,body:{rawtext:detail},icon:"textures/"+icon};
}

// server_form.eb_status usa 12 cartões, quatro ações e um cabeçalho.
const pageSize = 12;
function effectList(player, requestedPage) {
    const form = new ActionFormData().title("§0EB:E");
    const target = player.getEntitiesFromViewDirection({maxDistance:16})[0]?.entity;
    const own = effectsOf(player);
    const other = target?.isValid ? effectsOf(target) : [];
    const graves = graveCards(player);
    const total = graves.length + own.length + other.length;
    const pages = Math.max(1,Math.ceil(total/pageSize));
    const page = Math.min(requestedPage,pages-1);
    const start = page*pageSize;
    const cards = [...graves, ...own.map(entry=>effectCard(entry,false)),
        ...other.map(entry=>effectCard(entry,true))].slice(start,start+pageSize);
    for (const card of cards) form.button(card.button,card.icon);
    for (let i=cards.length;i<pageSize;i++) form.button(" ");
    form.button("◀").button({translate:"eb.effects.refresh"})
        .button("▶").button({translate:"eb.effects.close"});

    const info = total ? [{translate:"eb.effects.self"},{text:" "+(own.length+graves.length)}] :
        [{translate:"eb.effects.empty"}];
    if (other.length) {
        info.push({text:"   ·   ⊕ "},{translate:"eb.effects.target"},
            {text:(target.nameTag ? " "+target.nameTag.slice(0,18) : "")+" "+other.length});
    }
    info.push({text:"   ·   "+(page+1)+" / "+pages});
    form.button({rawtext:info});
    return {form,cards,page,pages};
}

// Se o cliente recusar o formulário, a consulta ainda informa os prazos
// ao jogador que a solicitou, sem publicar no chat geral ou na barra de ação.
function reportStatuses(player) {
    player.sendMessage({translate:"eb.effects.busy"});
    for (const {id,translation,sources} of getStatuses(player)) {
        const key = id.split(":").pop();
        const card = effectCard({key,name:{translate:translation},sources,level:""},false);
        player.sendMessage({rawtext:[...card.title.rawtext,{text:"\n"},...card.body.rawtext]});
    }
}

// Recalcula alvos, tempos e páginas ao navegar, sem abrir formulários em loop.
async function showEffects(player, requestedPage=0, detail=undefined, retries=5) {
    if (!player.isValid) return;
    try {
        const {form,cards,page,pages} = detail ? {
            form:new ActionFormData().title(detail.title).body(detail.body).button({translate:"eb.effects.back"}),
            cards:[],page:requestedPage,pages:1
        } : effectList(player,requestedPage);
        const reply = await form.show(player);
        if (reply.canceled) {
            if (reply.cancelationReason !== FormCancelationReason.UserBusy) return;
            if (retries > 0) system.runTimeout(() => showEffects(player,page,detail,retries-1),4);
            else if (player.isValid) reportStatuses(player);
            return;
        }
        const index = reply.selection;
        if (index === undefined || index === pageSize+3) return;
        const step = index === pageSize ? -1 : index === pageSize+2 ? 1 : 0;
        const next = detail ? page : (page+step+pages)%pages;
        system.run(() => showEffects(player,next,cards[index]));
    } catch (error) {
        if (player.isValid) {
            console.warn("[EB] /enormousbedrock:efeitos",error);
            reportStatuses(player);
        }
    }
}

// Comando e gesto compartilham a mesma abertura, sem depender um do outro.
const opening = new Set();
function openEffects(player) {
    if (opening.has(player.id)) return;
    const id = player.id;
    opening.add(id);
    system.run(async () => {
        try { await showEffects(player); }
        finally { opening.delete(id); }
    });
}

const firstPress = new Map();
world.afterEvents.playerButtonInput.subscribe(({player,button,newButtonState}) => {
    if (button !== InputButton.Sneak || newButtonState !== ButtonState.Pressed) return;
    const id = player.id;
    const previous = firstPress.get(id);
    firstPress.delete(id);
    // Tolerância de 10° em torno da vertical para baixo nos dois toques.
    if (player.getViewDirection().y > -Math.cos(Math.PI/18)) return;
    const now = system.currentTick;
    if (previous === undefined || now-previous > 10) {
        firstPress.set(id,now);
    } else if (now > previous) {
        openEffects(player);
    }
});
world.afterEvents.playerLeave.subscribe(({playerId}) => {
    firstPress.delete(playerId);
    opening.delete(playerId);
});

/** @param {import("@minecraft/server").CustomCommandOrigin} origin */
function commandEffects({sourceEntity}) {
    if (sourceEntity?.typeId !== "minecraft:player") return {status:CustomCommandStatus.Failure};
    openEffects(/** @type {import("@minecraft/server").Player} */ (sourceEntity));
    return {status:CustomCommandStatus.Success};
}

system.beforeEvents.startup.subscribe(({customCommandRegistry}) => {
    for (const name of ["enormousbedrock:efeitos","enormousbedrock:status"]) {
        try {
            customCommandRegistry.registerCommand({
                name, description:"eb.effects.list",
                permissionLevel:CommandPermissionLevel.Any, cheatsRequired:false
            },commandEffects);
        } catch (error) {
            console.error("[EB] /"+name,error);
        }
    }
});
