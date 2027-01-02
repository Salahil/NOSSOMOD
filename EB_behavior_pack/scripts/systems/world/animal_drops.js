import { world } from "@minecraft/server";

// Tabelas adicionais para manter o saque original e o de outros pacotes.
const pelt = "entities/eb_pelt";
const fat = "entities/eb_fat";
const drops = new Map([
    ["minecraft:polar_bear", [pelt, fat]],
    ["minecraft:panda", [pelt, fat]],
    ["minecraft:camel", [pelt]],
    ["minecraft:horse", [pelt]],
    ["minecraft:wolf", [pelt]],
    ["minecraft:pig", [fat]],
    ["minecraft:llama", [fat]],
    ["minecraft:cod", [fat]],
    ["minecraft:salmon", [fat]],
    ["minecraft:pufferfish", [fat]],
    ["minecraft:tropicalfish", [fat]]
]);

world.afterEvents.entityDie.subscribe(({deadEntity}) => {
    if (!deadEntity.isValid || !world.gameRules.doMobLoot) return;
    const paths = drops.get(deadEntity.typeId);
    if (!paths) return;
    const manager = world.getLootTableManager();
    for (const path of paths) {
        const table = manager.getLootTable(path);
        if (!table) continue;
        for (const item of manager.generateLootFromTable(table) ?? []) {
            const d=deadEntity.dimension,pos=deadEntity.location;
            if(d.isChunkLoaded && !d.isChunkLoaded(pos)) return;
            try{d.spawnItem(item,pos);}catch(error){
                if(error.name!=="LocationInUnloadedChunkError") throw error;
                return;
            }
        }
    }
});
