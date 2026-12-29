import { system, world } from "@minecraft/server";

export const STONE = "enormousbedrock:gravestone_golem";
export const TOMB = "enormousbedrock:mausoleum_golem";
export const CORE = "enormousbedrock:golem_core";
export const OWNER = "eb:grave_owner";
export const DUE = "eb:grave_due";
export const PHASE = "enormousbedrock:grave_phase";
export const GRAVE_END = "eb:grave_ended";
export function emerge(e) {
    if (!e.isValid || e.typeId!==STONE || e.getDynamicProperty(GRAVE_END)!==undefined) return;
    e.setProperty(PHASE,1);
    system.runTimeout(()=>{
        if (e.isValid && e.getDynamicProperty(GRAVE_END)===undefined) e.setProperty(PHASE,0);
    },62);
}
export const LOADED = "enormousbedrock:loaded";
export const prefix = "eb:grave_at_";
export const slots = ["Head","Chest","Legs","Feet","Offhand"];
export const bag = entity => entity.getComponent("minecraft:inventory")?.container;
export const guardian = entity => entity.typeId === STONE || entity.typeId === TOMB;
export const now = () => world.getAbsoluteTime();

// Algumas versões já esvaziaram o contêiner quando entityDie dispara.
// Manter a conferência da chegada só durante os primeiros dez segundos.
export const arrivals=new Map();
export function watchArrival(entity) {
    const id=entity.id, inv=bag(entity), rows=[];
    if(!inv || !entity.getDynamicProperty(OWNER)) return;
    for(let i=0;i<inv.size;i++){
        const item=inv.getItem(i);
        if(item) rows.push({i,item});
    }
    const existing=new Set(entity.dimension.getEntities({
        type:"minecraft:item",location:entity.location,maxDistance:3
    }).map(e=>e.id));
    const entry={rows,existing};
    arrivals.set(id,entry);
    system.runTimeout(()=>{if(arrivals.get(id)===entry) arrivals.delete(id);},200);
}

export function record(entity) {
    const owner = entity.getDynamicProperty(OWNER);
    if (!owner) return;
    const {x,y,z} = entity.location;
    const value = JSON.stringify({owner, dimension:entity.dimension.id, x:Math.floor(x), y:Math.floor(y),
        z:Math.floor(z), due:entity.getDynamicProperty(DUE), large:entity.typeId===TOMB});
    const key = prefix+entity.id;
    if (world.getDynamicProperty(key)!==value) world.setDynamicProperty(key,value);
}

export function graveCards(player) {
    const cards=[];
    for (const key of world.getDynamicPropertyIds?.() ?? []) {
        if (!key.startsWith(prefix)) continue;
        const raw=world.getDynamicProperty(key);
        if (typeof raw!=="string") continue;
        const g=JSON.parse(raw);
        if (g.owner!==player.id) continue;
        const large=g.large || now()>=g.due;
        const title={translate:"entity."+ (large?TOMB:STONE) +".name"};
        const loc=g.dimension.split(":").pop()+"  "+g.x+" "+g.y+" "+g.z;
        const remaining=large ? "" : "  ·  "+Math.ceil((g.due-now())/1200)+" min";
        const body={rawtext:[title,{text:"\n§b"+loc+remaining}]};
        cards.push({title,button:body,body,icon:"textures/items/golem_core"});
    }
    return cards;
}

// A mão principal já está entre os 36 slots. Nunca sobrescrever itens
// obtidos no caminho de volta. O excedente permanece no guardião.
export function receive(player,index,stack) {
    const inv=bag(player);
    if (!inv) return stack;
    if (index>=36) {
        const eq=player.getComponent("minecraft:equippable");
        const slot=slots[index-36];
        if (eq && !eq.getEquipment(slot) && eq.setEquipment(slot,stack)) return;
    } else if (!inv.getItem(index)) {
        inv.setItem(index,stack);
        return;
    }
    return inv.addItem(stack);
}
