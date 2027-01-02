import { ItemStack, world, StructureSaveMode, EquipmentSlot } from "@minecraft/server";
import { loaded, realm } from "./moon_land.js";

// Dois barris transitórios preservam os ItemStacks nativos, inclusive livros,
// mapas, conteúdo de caixas, lore localizada e propriedades de outros add-ons.
const slots=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand];
const start={x:0,y:300,z:0},end={...start,x:1};
let queue=Promise.resolve();
function vault(action){
    const run=queue.then(()=>{
        const dim=world.getDimension(realm);
        if(dim.id!==realm) throw Error("Dimensão do arquivo indisponível");
        return loaded(dim,start,end,"eb_moon_vault",async()=>{
            const blocks=[start,end].map(v=>dim.getBlock(v));
            if(blocks.some(b=>!b.isAir)) throw Error("Arquivo ocupado");
            try{return action(dim,blocks);}
            finally{
                for(const b of blocks) if(b.typeId==="minecraft:barrel"){
                    b.getComponent("minecraft:inventory").container.clearAll();
                    b.setType("minecraft:air");
                }
            }
        });
    });
    queue=run.catch(()=>{});
    return run;
}
const boxes=blocks=>blocks.map(b=>b.getComponent("minecraft:inventory").container);
const inventory=p=>p.getComponent("minecraft:inventory").container;
function contents(p){
    const bag=inventory(p),eq=p.getComponent("minecraft:equippable");
    return [...Array.from({length:36},(_,i)=>bag.getItem(i)),...slots.map(k=>eq.getEquipment(k))];
}
export const heart="enormousbedrock:wailing_heart",totem="enormousbedrock:nightmare_totem";
export function protect(p,inDream=true){
    const bag=inventory(p);
    for(let i=0;i<36;i++){
        const it=bag.getItem(i);
        if(!it || (it.typeId!==heart && (!inDream || it.typeId!==totem)) || it.keepOnDeath) continue;
        it.keepOnDeath=true;
        bag.setItem(i,it);
    }
}
// Substitui apenas as duas relíquias. Repetir um retorno interrompido usa a mesma lista.
export function collectRelics(p,s){
    if(s.relics) return;
    s.relics=[];
    s.relicSlot=p.selectedSlotIndex;
    contents(p).forEach((it,i)=>{
        if(it && (it.typeId===heart || it.typeId===totem))
            s.relics.push({id:it.typeId,n:it.amount,i});
    });
}
export function deliver(p,s){
    const bag=inventory(p);
    for(const {id,n,i} of s.relics??[]){
        const stack=new ItemStack(id,n);
        if(id===heart) stack.keepOnDeath=true;
        if(i<36 && !bag.getItem(i)){
            bag.setItem(i,stack);
            if(i===s.relicSlot) p.selectedSlotIndex=i;
            continue;
        }
        const left=bag.addItem(stack);
        if(left) p.dimension.spawnItem(left,p.location);
    }
}
export function snapshot(p,s,save){
    return vault((dim,blocks)=>{
        if(!p.isValid || s.snapshot || s.exit || !p.getComponent("minecraft:health")?.currentValue) return;
        const key="enormousbedrock:sleep_"+p.id.replace(/-/g,"m")+"_"+s.id;
        for(const block of blocks) block.setType("minecraft:barrel");
        const storage=boxes(blocks),items=contents(p);
        items.forEach((item,i)=>storage[Math.floor(i/27)].setItem(i%27,item));
        const manager=world.structureManager;
        manager.createFromWorld(key,dim,start,end,{includeEntities:false,saveMode:StructureSaveMode.World});
        s.snapshot=key;
        s.signature=items.map(it=>it?it.typeId+"#"+it.amount:"");
        s.xp=p.getTotalXp();s.slot=p.selectedSlotIndex;
        s.hp=p.getComponent("minecraft:health").currentValue;
        s.hunger=p.getComponent("minecraft:player.hunger")?.currentValue;
        s.saturation=p.getComponent("minecraft:player.saturation")?.currentValue;
        save(p,s);
    });
}
export function restore(p,s){
    return vault((dim,blocks)=>{
        const manager=world.structureManager,st=manager.get(s.snapshot);
        if(!st) throw Error("Snapshot ausente, inventário preservado");
        manager.place(st,dim,start,{includeEntities:false});
        const storage=boxes(blocks);
        const items=s.signature.map((signature,i)=>{
            const it=storage[Math.floor(i/27)].getItem(i%27);
            if((it?it.typeId+"#"+it.amount:"")!==signature) throw Error("Snapshot incompleto");
            return it;
        });
        if(!p.isValid || !p.getComponent("minecraft:health").currentValue) return false;
        const bag=inventory(p),eq=p.getComponent("minecraft:equippable");
        if(s.relics) items.forEach((it,i)=>{
            if(it?.typeId===heart || it?.typeId===totem) items[i]=undefined;
        });
        for(let i=0;i<36;i++) bag.setItem(i,items[i]);
        slots.forEach((k,i)=>{
            if((items[36+i] || eq.getEquipment(k)) && eq.setEquipment(k,items[36+i])===false) throw Error("Falha ao devolver "+k);
        });
        p.selectedSlotIndex=s.slot;
        p.resetLevel();p.addExperience(s.xp);
        for(const [key,value] of [["health",s.hp],["player.hunger",s.hunger],["player.saturation",s.saturation]]){
            const attr=p.getComponent("minecraft:"+key);
            if(attr && value!==undefined) attr.setCurrentValue(Math.min(attr.effectiveMax,value));
        }
        return true;
    });
}
