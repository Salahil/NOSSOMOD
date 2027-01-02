import {world,system} from "@minecraft/server";

// Os indicadores periódicos de mana e status dividem a mesma linha com os avisos.
let until=0;
export const noticeVisible=()=>system.currentTick<until;
export function announce(message){
    until=system.currentTick+60;
    for(const player of world.getPlayers()){
        if(player.isValid===false) continue;
        player.onScreenDisplay.setActionBar(message);
    }
}
