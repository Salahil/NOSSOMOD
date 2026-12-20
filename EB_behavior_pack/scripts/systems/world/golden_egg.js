import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import { CONFIG } from "../../config.js";

const GOLDEN_EGG_ID = CONFIG.goldenEgg.item;
const EMPTY_SPAWNER_ID = CONFIG.goldenEgg.emptySpawner;
const VANILLA_SPAWNER_ID = "minecraft:mob_spawner";

const VANILLA_SPAWN_EGG_MAP = {
    "minecraft:zombie": "minecraft:zombie_spawn_egg",
    "minecraft:creeper": "minecraft:creeper_spawn_egg",
    "minecraft:skeleton": "minecraft:skeleton_spawn_egg",
    "minecraft:spider": "minecraft:spider_spawn_egg",
    "minecraft:zombified_piglin": "minecraft:zombie_pigman_spawn_egg",
    "minecraft:enderman": "minecraft:enderman_spawn_egg",
    "minecraft:blaze": "minecraft:blaze_spawn_egg",
    "minecraft:magma_cube": "minecraft:magma_cube_spawn_egg",
    "minecraft:ghast": "minecraft:ghast_spawn_egg",
    "minecraft:cave_spider": "minecraft:cave_spider_spawn_egg",
    "minecraft:silverfish": "minecraft:silverfish_spawn_egg",
    "minecraft:slime": "minecraft:slime_spawn_egg",
    "minecraft:witch": "minecraft:witch_spawn_egg",
    "minecraft:guardian": "minecraft:guardian_spawn_egg",
    "minecraft:elder_guardian": "minecraft:elder_guardian_spawn_egg",
    "minecraft:wither_skeleton": "minecraft:wither_skeleton_spawn_egg",
    "minecraft:stray": "minecraft:stray_spawn_egg",
    "minecraft:husk": "minecraft:husk_spawn_egg",
    "minecraft:zombie_villager": "minecraft:zombie_villager_spawn_egg",
    "minecraft:evoker": "minecraft:evocation_illager_spawn_egg",
    "minecraft:vindicator": "minecraft:vindicator_spawn_egg",
    "minecraft:vex": "minecraft:vex_spawn_egg",
    "minecraft:illusioner": "minecraft:illusioner_spawn_egg",
    "minecraft:drowned": "minecraft:drowned_spawn_egg",
    "minecraft:hoglin": "minecraft:hoglin_spawn_egg",
    "minecraft:piglin": "minecraft:piglin_spawn_egg",
    "minecraft:piglin_brute": "minecraft:piglin_brute_spawn_egg",
    "minecraft:zoglin": "minecraft:zoglin_spawn_egg",
    "minecraft:sheep": "minecraft:sheep_spawn_egg",
    "minecraft:pig": "minecraft:pig_spawn_egg",
    "minecraft:cow": "minecraft:cow_spawn_egg",
    "minecraft:chicken": "minecraft:chicken_spawn_egg",
    "minecraft:rabbit": "minecraft:rabbit_spawn_egg",
    "minecraft:mooshroom": "minecraft:mooshroom_spawn_egg",
    "minecraft:squid": "minecraft:squid_spawn_egg",
    "minecraft:bat": "minecraft:bat_spawn_egg",
    "minecraft:ocelot": "minecraft:ocelot_spawn_egg",
    "minecraft:wolf": "minecraft:wolf_spawn_egg",
    "minecraft:horse": "minecraft:horse_spawn_egg",
    "minecraft:donkey": "minecraft:donkey_spawn_egg",
    "minecraft:mule": "minecraft:mule_spawn_egg",
    "minecraft:skeleton_horse": "minecraft:skeleton_horse_spawn_egg",
    "minecraft:zombie_horse": "minecraft:zombie_horse_spawn_egg",
    "minecraft:parrot": "minecraft:parrot_spawn_egg",
    "minecraft:dolphin": "minecraft:dolphin_spawn_egg",
    "minecraft:tropicalfish": "minecraft:tropical_fish_spawn_egg",
    "minecraft:pufferfish": "minecraft:pufferfish_spawn_egg",
    "minecraft:salmon": "minecraft:salmon_spawn_egg",
    "minecraft:cod": "minecraft:cod_spawn_egg",
    "minecraft:turtle": "minecraft:turtle_spawn_egg",
    "minecraft:phantom": "minecraft:phantom_spawn_egg",
    "minecraft:panda": "minecraft:panda_spawn_egg",
    "minecraft:pillager": "minecraft:pillager_spawn_egg",
    "minecraft:ravager": "minecraft:ravager_spawn_egg",
    "minecraft:wandering_trader": "minecraft:wandering_trader_spawn_egg",
    "minecraft:villager": "minecraft:villager_spawn_egg",
    "minecraft:cat": "minecraft:cat_spawn_egg",
    "minecraft:fox": "minecraft:fox_spawn_egg",
    "minecraft:bee": "minecraft:bee_spawn_egg",
    "minecraft:strider": "minecraft:strider_spawn_egg",
    "minecraft:axolotl": "minecraft:axolotl_spawn_egg",
    "minecraft:glow_squid": "minecraft:glow_squid_spawn_egg",
    "minecraft:goat": "minecraft:goat_spawn_egg",
    "minecraft:warden": "minecraft:warden_spawn_egg",
    "minecraft:frog": "minecraft:frog_spawn_egg",
    "minecraft:tadpole": "minecraft:tadpole_spawn_egg",
    "minecraft:allay": "minecraft:allay_spawn_egg",
    "minecraft:iron_golem": "minecraft:iron_golem_spawn_egg",
    "minecraft:bogged": "minecraft:bogged_spawn_egg",
    "minecraft:breeze": "minecraft:breeze_spawn_egg",
    "minecraft:armadillo": "minecraft:armadillo_spawn_egg",
    "minecraft:camel": "minecraft:camel_spawn_egg",
    "minecraft:sniffer": "minecraft:sniffer_spawn_egg",
    "minecraft:ender_dragon": "minecraft:ender_dragon_spawn_egg",
    "minecraft:wither": "minecraft:wither_spawn_egg"
};

function resolveSpawnEggId(entityTypeId) {
    if (!entityTypeId) return null;
    if (VANILLA_SPAWN_EGG_MAP[entityTypeId]) return VANILLA_SPAWN_EGG_MAP[entityTypeId];
    if (entityTypeId.includes(":")) {
        const [ns, name] = entityTypeId.split(":");
        return `${ns}:${name}_spawn_egg`;
    }
    return `minecraft:${entityTypeId}_spawn_egg`;
}

// Prepare a recompensa antes da operação irreversível. Tudo ocorre no
// mesmo tick, sem ceder o controle entre o débito e a alteração do alvo.
function exchangeEgg(player, entityId, changeTarget) {
    const equip = player.getComponent("equippable");
    const original = equip?.getEquipment(EquipmentSlot.Mainhand);
    if (original?.typeId !== GOLDEN_EGG_ID || original.amount < 1) return false;

    let reward;
    try {
        reward = new ItemStack(resolveSpawnEggId(entityId), 1);
    } catch {
        player.onScreenDisplay.setActionBar("§cSem ovo de invocação para esta criatura.");
        return false;
    }

    const remaining = original.amount > 1 ? original.clone() : undefined;
    if (remaining) remaining.amount--;
    if (!equip.setEquipment(EquipmentSlot.Mainhand, remaining)) return false;

    let undoReward;
    try {
        const inventory = player.getComponent("inventory")?.container;
        if (!inventory) throw new Error("Inventário indisponível");
        for (let i = 0; i < inventory.size; i++) {
            if (inventory.getItem(i)) continue;
            inventory.setItem(i, reward);
            undoReward = () => inventory.setItem(i, undefined);
            break;
        }
        if (!undoReward) {
            const dropped = player.dimension.spawnItem(reward, player.location);
            undoReward = () => dropped.remove();
        }
        changeTarget();
        return true;
    } catch (err) {
        try {
            undoReward?.();
        } finally {
            let restored = false;
            try { restored = equip.setEquipment(EquipmentSlot.Mainhand, original); } catch {}
            if (!restored) {
                player.dimension.spawnItem(original.amount === 1 ? original : new ItemStack(GOLDEN_EGG_ID, 1), player.location);
            }
        }
        console.warn("[GoldenEgg] Troca cancelada: " + err);
        return false;
    }
}

function getSpawnerEntityTypeId(block) {
    try {
        const comp = block.getComponent("minecraft:spawner");
        if (comp && comp.entityType && comp.entityType.id) {
            return comp.entityType.id;
        }
    } catch (e) {
        console.warn("[GoldenEgg] getSpawnerEntityTypeId componente spawner falhou: " + e);
    }
    try {
        const perm = block.permutation;
        if (!perm || !perm.getState) return null;
        const candidates = [
            "spawner_entity_identifier",
            "minecraft:entity_type",
            "entity_type",
            "SpawnData"
        ];
        for (const key of candidates) {
            try {
                const v = perm.getState(key);
                if (typeof v === "string" && v.length > 0) return v;
            } catch {}
        }
    } catch (e) {
        console.warn("[GoldenEgg] getSpawnerEntityTypeId permutation state falhou: " + e);
    }
    try {
        const data = block.getDynamicProperty?.("spawner_entity_identifier") ||
                     block.getDynamicProperty?.("entity_type");
        if (typeof data === "string" && data) return data;
    } catch (e) {
        console.warn("[GoldenEgg] getSpawnerEntityTypeId dynamic prop falhou: " + e);
    }
    return null;
}

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const { player, block } = event;
    if (event.isFirstEvent === false || block.typeId !== VANILLA_SPAWNER_ID) return;
    const held = player.getComponent("equippable")?.getEquipment(EquipmentSlot.Mainhand);
    if (held?.typeId !== GOLDEN_EGG_ID) return;
    event.cancel = true;
    const slot = player.selectedSlotIndex;
    system.run(() => {
        if (!player.isValid || player.selectedSlotIndex !== slot || !block.isValid ||
            block.typeId !== VANILLA_SPAWNER_ID || player.dimension.id !== block.dimension.id) return;
        const id = getSpawnerEntityTypeId(block);
        if (!id) {
            player.onScreenDisplay.setActionBar("§cNão foi possível identificar a criatura do gerador.");
            return;
        }
        if (exchangeEgg(player, id, () => {
            block.setType(EMPTY_SPAWNER_ID);
            if (block.typeId !== EMPTY_SPAWNER_ID) throw new Error("Gerador não alterado");
        })) {
            player.onScreenDisplay.setActionBar("§eGerador limpo! Ovo recebido.");
            block.dimension.playSound("random.orb", block.location);
        }
    });
});

world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
    if (!target?.isValid || target.typeId === "minecraft:player" || target.typeId === "minecraft:item") return;
    if (exchangeEgg(player, target.typeId, () => target.remove())) {
        player.onScreenDisplay.setActionBar("§aEntidade capturada! Ovo recebido.");
        player.dimension.playSound("mob.chicken.plop", player.location);
    }
});

// A colocação nativa já desconta o item em sobrevivência e respeita
// a face escolhida, as permissões e o modo criativo.
world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
    if (block.typeId !== EMPTY_SPAWNER_ID) return;
    try {
        block.setType(VANILLA_SPAWNER_ID);
    } catch (err) {
        console.warn("[GoldenEgg] Gerador mantido no local sem conversão: " + err);
    }
});

world.afterEvents.entityDie.subscribe((event) => {
    try {
        const entity = event.deadEntity;
        if (!entity || entity.typeId !== "minecraft:chicken") return;

        if (Math.random() < CONFIG.goldenEgg.chickenDropChance) {
            const dim = entity.dimension;
            const loc = entity.location;

            system.runTimeout(() => {
                try {
                    const items = dim.getEntities({
                        type: "minecraft:item",
                        location: loc,
                        maxDistance: 3
                    });

                    let eggFound = false;
                    for (const itemEnt of items) {
                        try {
                            const itemStack = itemEnt.getComponent("item")?.itemStack;
                            if (itemStack && itemStack.typeId === "minecraft:egg") {
                                itemEnt.remove();
                                eggFound = true;
                                break;
                            }
                        } catch {}
                    }

                    dim.spawnItem(new ItemStack(GOLDEN_EGG_ID, 1), loc);
                    try { dim.playSound("random.levelup", loc); } catch {}
                    if (eggFound) {
                        for (const p of world.getPlayers()) {
                            try {
                                const dist = Math.hypot(p.location.x - loc.x, p.location.y - loc.y, p.location.z - loc.z);
                                if (dist < 12) {
                                    p.onScreenDisplay.setActionBar("§6§lGalinha deixou cair um OVO DOURADO!");
                                }
                            } catch {}
                        }
                    }
                } catch (e) {
                    console.error("[GoldenEgg] Erro no timeout de drop de galinha: " + e);
                }
            }, 2);
        }
    } catch (e) {
        console.error("[GoldenEgg] Erro no handler entityDie: " + e);
    }
});
