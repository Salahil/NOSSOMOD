import { system, world } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { CONFIG } from "../../config.js";
import { safeGetBlock } from "../../lib/blocks.js";
import {
    gate, foundation, bridge, dimensions, validTarget, column, range, distance,
    price, levels, surface, returnSpot, transfer
} from "../../lib/creation_travel.js";

const totem = "enormousbedrock:soul_stone";
const archive = "enormousbedrock:destinations";
const icons = ["grass_side_carried", "netherrack", "end_stone"];
/** @type {[RegExp, string][]} */
const biomes = [
    [/frozen|ice_spikes/, "ice"], [/snow|cold_taiga|grove_snow/, "snow"],
    [/ocean|river/, "coral_blue"], [/desert|beach/, "sand"],
    [/mesa|badlands/, "red_sand"], [/cherry/, "cherry_log_side"],
    [/mushroom/, "mycelium_side"], [/taiga/, "log_spruce"],
    [/swamp/, "mangrove_roots_side"], [/jungle/, "bamboo_stem"],
    [/forest|lush_caves/, "moss_block"]
];

function icon(place) {
    const match = place.dimension === dimensions[0] && biomes.find(([pattern]) => pattern.test(place.biome ?? ""));
    return "textures/blocks/" + (match ? match[1] : icons[dimensions.indexOf(place.dimension)]);
}
const pageSize = 4;
const busy = new Set();
const tr = key => ({translate: "eb.bridge." + key});
const dimName = id => tr(id.split(":")[1]);
const coords = p => [p.x,p.y,p.z].join(", ");
const gateKey = (dim,p) => "eb:gate_" + dim.id.split(":")[1] + "_" + [p.x,p.y,p.z].join("_");

function tell(player, key, value = undefined) {
    player.onScreenDisplay.setActionBar({rawtext:[tr(key), {text:value == null ? "" : " " + value}]});
}

function schedule(player, action) {
    const id = player.id;
    if (busy.has(id)) return;
    busy.add(id);
    system.run(async () => {
        try {
            if (player.isValid) await action();
        } catch (error) {
            console.warn("[Creation] " + error);
            if (player.isValid) tell(player,"failed");
        } finally {
            busy.delete(id);
        }
    });
}

function near(player,dim,p) {
    if (!player.isValid || player.dimension.id !== dim.id) return false;
    const a = player.location;
    return Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z) <= 9;
}

// O inventário é relido após cada formulário e carregamento, antes de gravar ou cobrar.
function hand(player) {
    const slot = player.selectedSlotIndex;
    const get = () => player.getComponent("inventory").container.getItem(slot);
    const original = get();
    if (original?.typeId !== totem) return;
    const raw = original.getDynamicProperty(archive);
    const places = raw === undefined ? [] : JSON.parse(raw);
    if (!Array.isArray(places) || !places.every(p => validTarget(p) &&
        Number.isSafeInteger(p.y) && p.y >= -64 && p.y < 320 && typeof p.name === "string")) return;
    function current() {
        if (!player.isValid || player.selectedSlotIndex !== slot) return;
        const item = get();
        if (item?.typeId === totem && item.getDynamicProperty(archive) === raw) return item;
    }
    function save() {
        const item = current();
        if (!item) return;
        item.setDynamicProperty(archive,JSON.stringify(places));
        item.setDynamicProperty("enormousbedrock:soul_link",undefined);
        item.setLore([{rawtext:[tr("saved"),{text:" " + places.length}]}]);
        player.getComponent("inventory").container.setItem(slot,item);
        return true;
    }
    return {places,current,save};
}

async function namePlace(player, place, editing) {
    const form = new ModalFormData().title(tr(editing ? "edit" : "record"))
        .textField(tr("name"),coords(place),{defaultValue:place.name});
    if (editing) form.toggle(tr("delete"));
    const response = await form.submitButton(tr("save")).show(player);
    if (response.canceled || !response.formValues) return;
    const [name,remove] = response.formValues;
    return {name:String(name).replace(/[§\x00-\x1f]/g,"").trim().slice(0,24),remove:remove === true};
}

async function bind(player,dim,p,item) {
    const tower = column(dim,p,bridge);
    if (!tower) return tell(player,"foundation");
    const place = {dimension:dim.id,x:p.x,y:tower.bottom,z:p.z,name:""};
    const list = item.places;
    const old = list.find(q => q.dimension === dim.id && coords(q) === coords(place));
    if (!old && list.length >= CONFIG.soulBridge.maxDestinations) return tell(player,"full");
    const result = await namePlace(player,old ?? place,false);
    if (!result || !near(player,dim,p)) return;
    if (column(dim,p,bridge)?.bottom !== place.y) return tell(player,"foundation");
    if (dim.id === dimensions[0]) place.biome = dim.getBiome?.(p)?.id;
    if (old) Object.assign(old,place,{name:result.name});
    else list.push({...place,name:result.name});
    if (item.save()) tell(player,"bound",coords(place));
}

// A geração de um chunk novo pode terminar depois de a área começar a simular.
async function gateLanding(dim,point,ready) {
    const last = dim.id === dimensions[0] ? 15 : 5;
    for (let attempt=0; attempt<=last; attempt++) {
        if (attempt) await system.waitTicks(4);
        if (!ready()) return;
        try {
            if (!dim.isChunkLoaded(point)) continue;
            const y = surface(dim,point,attempt === last);
            if (y !== undefined) return {...point,y};
        } catch (error) {
            if (attempt === last) throw error;
        }
    }
}

async function visit(player,target,origin,ready) {
    if (!validTarget(target)) return tell(player,"invalid");
    const source = player.dimension.id;
    if (origin && target.dimension !== source) return tell(player,"local");
    const dim = world.getDimension(target.dimension);
    const point = {x:target.x,y:64,z:target.z};
    const manager = world.tickingAreaManager;
    const area = "eb_bridge_" + player.id;
    const valid = () => player.isValid && player.dimension.id === source && ready();
    const radius = origin ? 0 : 2;
    const from = {...point,x:point.x-radius,z:point.z-radius};
    const to = {...point,x:point.x+radius,z:point.z+radius};
    let created = false;
    try {
        if (![from,to,{...from,z:to.z},{...to,z:from.z}].every(p => dim.isChunkLoaded(p))) {
            tell(player,"loading");
            await manager.createTickingArea(area,{dimension:dim,from,to});
            created = true;
        }
        if (!valid()) return;
        let spot, cost;
        if (origin) {
            spot = await gateLanding(dim,point,valid);
            if (!valid()) return;
            const tower = column(player.dimension,origin,gate);
            if (!tower) return tell(player,"broken");
            const blocks = distance(origin,target);
            if (blocks > range(tower.count)) return tell(player,"far",range(tower.count));
            cost = price(blocks);
        } else {
            const tower = column(dim,target,foundation);
            if (!tower) return tell(player,"foundation");
            cost = price(distance(player.location,target),tower.count > 0);
            spot = returnSpot(dim,target,tower.top);
        }
        if (!spot) return tell(player,origin && dim.id === dimensions[0] ? "noSurface" : "blocked");
        const status = transfer(player,dim,spot,spot.y,cost);
        tell(player,status,status === "failed" ? undefined : cost);
    } finally {
        if (created) manager.removeTickingArea(area);
    }
}

async function openTotem(player) {
    let page = 0;
    while (player.isValid) {
        const item = hand(player);
        if (!item) return;
        const pages = Math.max(1,Math.ceil(item.places.length/pageSize));
        page = Math.min(page,pages-1);
        const form = new ActionFormData().title("§0EB:T");
        for (let i=0; i<pageSize; i++) {
            const p = item.places[page*pageSize+i];
            if (!p) { form.button(" ").button(" "); continue; }
            form.button({rawtext:[p.name ? {text:p.name} : dimName(p.dimension),
                {text:"\n§b" + coords(p)}]}, icon(p));
            form.button(tr("edit"));
        }
        form.button(page ? "<" : " ").button(page+1 < pages ? ">" : " ")
            .button(item.places.length ? (page+1)+" / "+pages : " ").button("X");
        const {selection:i} = await form.show(player);
        if (!item.current() || i === undefined || i >= 10) return;
        if (i === 8 || i === 9) { page = Math.max(0,page + (i === 8 ? -1 : 1)); continue; }
        const index = page*pageSize + Math.floor(i/2);
        const place = item.places[index];
        if (!place) return;
        if (i%2 === 0) return visit(player,place,undefined,item.current);
        const change = await namePlace(player,place,true);
        if (!item.current()) return;
        if (change) {
            if (change.remove) item.places.splice(index,1);
            else place.name = change.name;
            if (!item.save()) return;
        }
    }
}

async function editTarget(player,dim,origin,target) {
    const current = target ?? {...origin,dimension:dim.id};
    const result = await new ModalFormData().title(tr("editTarget"))
        .textField("X","0",{defaultValue:String(current.x)})
        .textField("Z","0",{defaultValue:String(current.z)})
        .submitButton(tr("save")).show(player);
    if (result.canceled || !result.formValues) return;
    const [x,z] = result.formValues;
    const integer = v => /^-?\d+$/.test(String(v).trim()) ? Number(v) : NaN;
    return {dimension:dim.id,x:integer(x),z:integer(z)};
}

async function openGate(player,dim,origin) {
    const key = gateKey(dim,origin);
    while (near(player,dim,origin)) {
        const tower = column(dim,origin,gate);
        if (!tower) return tell(player,"broken");
        const raw = world.getDynamicProperty(key);
        const stored = typeof raw === "string" ? JSON.parse(raw) : undefined;
        const target = stored?.dimension === dim.id ? stored : undefined;
        const ready = () => near(player,dim,origin) && world.getDynamicProperty(key) === raw;
        const limit = range(tower.count);
        const form = new ActionFormData().title("§0EB:G").button(tr("editTarget")).button(tr("go"));
        if (validTarget(target)) {
            const blocks = distance(origin,target);
            const cost = price(blocks);
            const balance = player.getTotalXp();
            form.button({rawtext:[dimName(target.dimension),{text:"   X " + target.x + "   Z " + target.z +
                "\n" + (blocks > limit ? "§c" : "§b") + Math.ceil(blocks) + " / " + limit + " m"}]});
            form.button({rawtext:[{text:(balance < cost ? "§c" : "§a") + cost + " XP   §f"},
                tr("levels"),{text:" " + Math.ceil(levels(cost))}]});
        } else {
            form.button(tr(stored ? "local" : "unset")).button({rawtext:[tr("range"),{text:" " + limit + " m"}]});
        }
        const {selection} = await form.button("X").show(player);
        if (!ready()) return;
        if (selection === 1) {
            if (!validTarget(target)) return tell(player,stored ? "local" : "invalid");
            if (distance(origin,target) > limit) return tell(player,"far",limit);
            const cost = price(distance(origin,target));
            if (player.getTotalXp() < cost) return tell(player,"xp",cost);
            return visit(player,target,origin,ready);
        }
        if (selection !== 0) return;
        const point = await editTarget(player,dim,origin,target);
        if (!ready() || !column(dim,origin,gate)) return;
        if (point && !validTarget(point)) return tell(player,"invalid");
        if (point) world.setDynamicProperty(key,JSON.stringify(point));
    }
}

system.beforeEvents.startup.subscribe(({itemComponentRegistry}) => {
    itemComponentRegistry.registerCustomComponent("enormousbedrock:voyage",{
        onUse({source}) {
            // A interação com a Ponte pode também emitir onUse, inclusive antes do evento de bloco.
            if (source.getBlockFromViewDirection({maxDistance:6})?.block) return;
            schedule(source,() => openTotem(source));
        }
    });
});

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {player,block,itemStack} = event;
    const type = block.typeId;
    if (type === gate ? player.isSneaking : type !== bridge || itemStack?.typeId !== totem) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    const dim = block.dimension, point = block.location;
    const item = type === bridge ? hand(player) : undefined;
    schedule(player,() => {
        if (!near(player,dim,point)) return;
        if (type === gate) return openGate(player,dim,point);
        if (item?.current()) return bind(player,dim,point,item);
    });
});

world.afterEvents.playerBreakBlock.subscribe(({block,brokenBlockPermutation}) => {
    if (brokenBlockPermutation.type.id === gate) world.setDynamicProperty(gateKey(block.dimension,block.location),undefined);
});
world.afterEvents.blockExplode.subscribe(({block,explodedBlockPermutation}) => {
    if (explodedBlockPermutation.type.id === gate) world.setDynamicProperty(gateKey(block.dimension,block.location),undefined);
});
