import { LiquidType } from "@minecraft/server";
import { safeGetBlock } from "./blocks.js";

const unsafe = /(?:^|:|_)(?:magma|cactus|fire|campfire|powder_snow|portal|wither_rose|pointed_dripstone|fence|wall|fence_gate|sweet_berry_bush)$/;
const wet = b => b && (b.isLiquid || b.isWaterlogged || /:(flowing_)?(water|lava)$/.test(b.typeId));
const air = b => b?.isAir && !wet(b);

export function liquidAt(dim,point) {
    const {x,y,z}=point;
    const cells=[0,1,-.15].map(dy=>safeGetBlock(dim,x,y+dy,z));
    if (cells.some(b=>b?.typeId.endsWith("lava"))) return "lava";
    if (cells.some(wet)) return "water";
}

// Buscar apenas no terreno já carregado. Subir primeiro até a superfície
// permite achar uma margem mesmo quando a morte ocorre no fundo de um lago.
export function graveSite(dim,point) {
    const x=Math.floor(point.x), y=Math.floor(point.y), z=Math.floor(point.z);
    let surface=y;
    while (surface<y+64 && wet(safeGetBlock(dim,x,surface,z))) surface++;
    let best, score=Infinity;
    const radius=16;
    for (let ring=0;ring<=radius;ring++) {
        if (ring*ring>score) break;
        for (let dx=-ring;dx<=ring;dx++) for (let dz=-ring;dz<=ring;dz++) {
            if (Math.max(Math.abs(dx),Math.abs(dz))!==ring) continue;
            const horizontal=dx*dx+dz*dz;
            if (horizontal>radius*radius || horizontal>=score) continue;
            const a=x+dx,c=z+dz;
            if (dim.isChunkLoaded?.({x:a,y,z:c})===false) continue;
            // Conferir também as plataformas secas na altura da vítima.
            for (const base of surface-y>4 ? [y,surface] : [surface]) {
                const low=base===surface && surface-y<=4 ? y-2 : base-2;
                for (let h=low;h<=base+4;h++) {
                    const distance=horizontal+(h-y)**2;
                    if (distance>=score) continue;
                    const floor=safeGetBlock(dim,a,h-1,c);
                    if (!floor || floor.isAir || wet(floor) || unsafe.test(floor.typeId) ||
                        !floor.isLiquidBlocking(LiquidType.Water)) continue;
                    if (!air(safeGetBlock(dim,a,h,c)) || !air(safeGetBlock(dim,a,h+1,c))) continue;
                    best={x:a+.5,y:h,z:c+.5};
                    score=distance;
                }
            }
        }
    }
    if (best) return best;
    // A Lápide não tem gravidade. Em mar aberto, ficar sobre a água ou
    // a lava evita apagar líquidos ou criar uma plataforma no mundo.
    if (air(safeGetBlock(dim,x,surface,z)) && air(safeGetBlock(dim,x,surface+1,z)))
        return {x:x+.5,y:surface,z:z+.5};
    return point;
}
