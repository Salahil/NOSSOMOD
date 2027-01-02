import { system, world, EntityDamageCause } from "@minecraft/server";
import { salt } from "../../lib/copper.js";

const grains=new Map();
function track({entity}){
    if(entity.isValid && entity.typeId==="minecraft:item" &&
        entity.getComponent("minecraft:item")?.itemStack.typeId===salt) grains.set(entity.id,entity);
}
world.afterEvents.entitySpawn.subscribe(track);
world.afterEvents.entityLoad.subscribe(track);

export function touches(slime,location){
    const {center,extent}=slime.getAABB();
    return ["x","y","z"].every(axis=>Math.abs(center[axis]-location[axis])<=extent[axis]+.15);
}
system.runInterval(()=>{
    for(const [id,drop] of grains){
        if(!drop.isValid){grains.delete(id);continue;}
        const {location,dimension}=drop;
        const slime=dimension.getEntities({type:"minecraft:slime",location,maxDistance:4})
            .find(e=>touches(e,location));
        if(!slime) continue;
        const stack=drop.getComponent("minecraft:item")?.itemStack;
        if(stack?.typeId!==salt){grains.delete(id);continue;}
        if(!slime.applyDamage(100,{cause:EntityDamageCause.override})) continue;
        grains.delete(id);
        drop.remove();
        if(stack.amount>1){
            stack.amount--;
            dimension.spawnItem(stack,location);
        }
        dimension.playSound("random.fizz",location);
    }
},4);
