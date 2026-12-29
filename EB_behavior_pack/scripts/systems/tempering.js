import { world, system, EquipmentSlot } from "@minecraft/server";
import { level, armor, baseId, attackBonus, wearPeriod } from "../lib/temper.js";
import { weaponFor } from "./rune_projectiles.js";

function protection(entity) {
    if (entity.typeId==="minecraft:horse") {
        const gear=entity.getComponent("minecraft:inventory")?.container;
        return gear?.size>1 ? [level(gear.getItem(1))] : [];
    }
    const eq=entity.getComponent("minecraft:equippable");
    if (!eq) return [];
    const levels=["Head","Chest","Legs","Feet"].map(slot=>level(eq.getEquipment(slot)));
    const shield=["Offhand","Mainhand"].map(slot=>eq.getEquipment(slot)).find(i=>i?.typeId==="minecraft:shield");
    if (shield) levels.push(level(shield));
    return levels;
}

const physical=new Set(["entityAttack","projectile","blockExplosion","entityExplosion","maceSmash","ramAttack","charging"]);
world.beforeEvents.entityHurt.subscribe(event=>{
    if (event.cancel || event.damage<=0) return;
    const {hurtEntity:target,damageSource:source}=event;
    const attacker=source.damagingEntity;
    const projectile=source.damagingProjectile;
    if (!physical.has(source.cause) && !projectile) return;
    let weapon;
    if (projectile) weapon=weaponFor(projectile);
    else if (["entityAttack","maceSmash","charging"].includes(source.cause))
        weapon=attacker?.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
    const rank=armor(weapon)?0:level(weapon);
    const bonus=attackBonus(rank);
    const pieces=protection(target);
    const ranged=projectile || ["projectile","blockExplosion","entityExplosion"].includes(source.cause);
    const defense=pieces.filter(n=>n>=4).length*0.16;
    const resist=ranged ? pieces.filter(n=>n>=3).length*0.08 : 0;
    if (bonus || defense || resist) event.damage=(event.damage+bonus)*(1-defense)*(1-resist);

    const reduction=Math.min(.9,pieces.reduce((sum,n)=>sum+(n>=5 ? .20 : n>=1 ? .05 : 0),0));
    const force=rank>=5 ? 1.15 : rank>=3 ? .45 : 0;
    if (!reduction && !force) return;
    const initial=target.getVelocity();
    const from=attacker?.location;
    const {x,z}=target.location;
    system.run(()=>{
        if (!target.isValid) return;
        if (reduction) {
            const v=target.getVelocity();
            target.applyImpulse({x:(initial.x-v.x)*reduction,y:0,z:(initial.z-v.z)*reduction});
        }
        if (force && from) {
            const length=Math.hypot(x-from.x,z-from.z);
            if (length>0) {
                const factor=force*(1-reduction)/length;
                target.applyKnockback({x:(x-from.x)*factor,z:(z-from.z)*factor},.14*(1-reduction));
            }
        }
    });
});

// Atributos de durabilidade fixos no equipamento vanilla. Acompanhar somente
// o desgaste novo da mesma peça, inclusive na mão secundária e fora de combate.
const snapshots=new Map();
system.runInterval(()=>{
    const online=new Set();
    for (const player of world.getPlayers()) {
        if (!player.isValid) continue;
        const eq=player.getComponent("minecraft:equippable");
        if (!eq) continue;
        online.add(player.id);
        const last=snapshots.get(player.id) ?? {};
        const next={};
        for (const slot of [EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Mainhand,EquipmentSlot.Offhand]) {
            const item=eq.getEquipment(slot);
            if (!item || item.typeId!==baseId(item)) continue;
            const rank=level(item);
            if (rank<2) continue;
            const dur=item.getComponent("minecraft:durability");
            if (!dur) continue;
            const identity=item.getDynamicProperty("enormousbedrock:temper_id");
            const old=last[slot];
            if (identity && old?.identity===identity && dur.damage>old.wear) {
                // Só conta desgaste efetivo após Inquebrável. Poupa o primeiro
                // ponto do ciclo para evitar quebrar antes do último desconto.
                const rate=wearPeriod(item,rank);
                const uses=Number(item.getDynamicProperty("enormousbedrock:wear")??(rate-1))+dur.damage-old.wear;
                dur.damage=Math.max(0,dur.damage-Math.floor(uses/rate));
                item.setDynamicProperty("enormousbedrock:wear",uses%rate);
                eq.setEquipment(slot,item);
            }
            next[slot]={identity,wear:dur.damage};
        }
        snapshots.set(player.id,next);
    }
    for (const id of snapshots.keys()) if (!online.has(id)) snapshots.delete(id);
},1);
