import { world, system, InputButton, ButtonState, GameMode } from "@minecraft/server";
import { CONFIG } from "../config.js";
import { consumeMana, flying } from "./mana.js";

system.runInterval(() => {
    for (const player of world.getPlayers()) applyPassives(player);
}, 20);

const taps = new Map();
const landings = new Map();

// O dano pode ser fatal antes de entityHurt. Proteja a descida enquanto
// o jogador ainda está no ar, sem renovar ou remover poções mais longas.
function cushion(player) {
    const effect = player.getEffect("slow_falling");
    if (!effect || (effect.amplifier === 0 && effect.duration >= 0 && effect.duration <= 6)) {
        player.addEffect("slow_falling", 12, { amplifier: 0, showParticles: false });
    }
}

function finishFlight(player) {
    const id = player.id;
    reset(id);
    if (player.isOnGround || player.isInWater || player.isFlying) return;
    landings.set(id, player);
    cushion(player);
}

function equipped(player) {
    const mode = player.getGameMode();
    if (mode !== GameMode.Survival && mode !== GameMode.Adventure) return false;
    const chest = player.getComponent("equippable")?.getEquipment("Chest");
    return chest?.typeId === "minecraft:elytra" && chest.getLore().includes(CONFIG.runes.sorcerer.name)
        && !player.isInWater && !player.getComponent("minecraft:riding") && !player.isFlying;
}

function reset(id) {
    landings.delete(id);
    taps.delete(id);
    flying.delete(id);
}

world.afterEvents.playerLeave.subscribe(({ playerId }) => reset(playerId));
world.afterEvents.playerDimensionChange.subscribe(({ player }) => reset(player.id));
world.afterEvents.playerSpawn.subscribe(({ player }) => reset(player.id));
world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (deadEntity?.isValid && deadEntity.typeId === "minecraft:player") reset(deadEntity.id);
});

world.afterEvents.playerButtonInput.subscribe(({ player, button, newButtonState }) => {
    if (button !== InputButton.Jump || newButtonState !== ButtonState.Pressed) return;
    const id = player.id;
    const now = system.currentTick;
    if (!equipped(player)) return;
    if (now - (taps.get(id) ?? -Infinity) > 7) {
        taps.set(id, now);
        return;
    }
    taps.delete(id);
    if (flying.has(id)) return finishFlight(player);
    const mana = player.getDynamicProperty("mana_current");
    if (typeof mana !== "number" || mana < CONFIG.mana.flightCost / 4) return;
    landings.delete(id);
    flying.set(id, { player, height: player.location.y, ticks: 0 });
});

// Corrige a velocidade em vez de reposicionar o cliente. A física do jogo
// resolve as colisões e o jogador continua controlando a câmera.
function move(state) {
    const { player } = state;
    const controls = player.inputInfo;
    const up = controls.getButtonState(InputButton.Jump) === ButtonState.Pressed;
    const down = player.isSneaking || controls.getButtonState(InputButton.Sneak) === ButtonState.Pressed;
    if (player.isOnGround && (down || state.ticks > 4 && !up)) return false;

    const { x, y } = controls.getMovementVector();
    const yaw = player.getRotation().y * Math.PI / 180;
    const speed = (player.isSprinting ? 0.54 : 0.32) / Math.max(1, Math.hypot(x, y));
    const velocity = player.getVelocity();
    // A última fração de bloco deve ser percorrida pela gravidade. Sem
    // sustentação na aproximação, o cliente consegue confirmar o pouso.
    if (down || velocity.y < -0.06) {
        const floor = player.dimension.getBlockFromRay(player.location, { x: 0, y: -1, z: 0 },
            { maxDistance: 2.5, includePassableBlocks: false, includeLiquidBlocks: false });
        if (floor) {
            cushion(player);
            const distance = player.location.y - floor.block.location.y - floor.faceLocation.y;
            if (down && distance <= 0.7) return false;
        }
    }
    const dx = speed * (x * Math.cos(yaw) - y * Math.sin(yaw)) - velocity.x;
    const dz = speed * (x * Math.sin(yaw) + y * Math.cos(yaw)) - velocity.z;
    // Corrigir o erro inteiro no mesmo tick amplifica leituras atrasadas.
    // Aceleração horizontal gradual também evita inversões ao soltar o controle.
    const scale = Math.min(0.32, 0.22 / Math.max(0.001, Math.hypot(dx, dz)));
    const slow = !!player.getEffect("slow_falling");
    const vertical = down ? -1 : up ? 1 : 0;
    const height = player.location.y;
    const releasing = !vertical && !!state.vertical;
    if (vertical || releasing) state.height = height;
    state.vertical = vertical;

    let lift;
    if (down) {
        // Solte a sustentação e deixe o motor descer. Freie só perto da velocidade de cruzeiro.
        lift = slow ? 0 : Math.max(0, Math.min(0.2, (-0.12 - velocity.y) * 0.6));
        state.vy = velocity.y;
    } else {
        // Filtre as oscilações rápidas do cliente sem realimentar cada inversão.
        const ripple = !up && !releasing && Math.abs(state.height - height) < 0.055 && Math.abs(velocity.y) < 0.08;
        const alpha = ripple ? 0.42 : 0.75;
        state.vy = alpha * velocity.y + (1 - alpha) * (state.vy ?? velocity.y);
        const error = state.height - height;
        const hold = Math.abs(error) < 0.04 ? 0 : Math.max(-0.09, Math.min(0.09, error * 0.018));
        const correction = (up ? 0.055 : hold) - state.vy * 0.22;
        const gravity = slow && !up && velocity.y <= 0 ? 0.01 : 0.08;
        lift = Math.max(-0.2, Math.min(0.2, gravity + correction));
    }
    player.applyKnockback({ x: dx * scale, z: dz * scale }, lift);
    return true;
}

system.runInterval(() => {
    for (const [id, player] of landings) {
        if (!player.isValid || player.isOnGround || player.isInWater || player.isFlying ||
            player.isClimbing || player.getComponent("minecraft:riding")) {
            landings.delete(id);
        } else if (system.currentTick % 4 === 0) cushion(player);
    }
    for (const [id, state] of flying) {
        const { player } = state;
        try {
            if (!player.isValid) {
                reset(id);
                continue;
            }
            if (!equipped(player)) {
                finishFlight(player);
                continue;
            }
            if (state.ticks % 5 === 0) {
                const cost = CONFIG.mana.flightCost / 4;
                if (!consumeMana(player, cost)) {
                    finishFlight(player);
                    continue;
                }
                // O último débito ainda compra cinco ticks. Proteja o impacto
                // mesmo que o cliente toque o chão antes do próximo débito.
                if (player.getDynamicProperty("mana_current") < cost) cushion(player);
            }
            if (!move(state)) finishFlight(player);
            else state.ticks++;
        } catch (err) {
            if (player.isValid) {
                console.warn("[Voo] " + err);
                finishFlight(player);
            } else reset(id);
        }
    }
}, 1);

function applyPassives(player) {
    const equip = player.getComponent("equippable");
    let warriorPieces = 0;
    let immortalPieces = 0;

    ["Head", "Chest", "Legs", "Feet"].forEach(slot => {
        const item = equip.getEquipment(slot);
        const lore = item?.getLore() || [];

        // Contagens
        if (lore.includes(CONFIG.runes.warrior.name)) warriorPieces++;
        if (lore.includes(CONFIG.runes.immortal.name)) immortalPieces++;

        // Efeitos de Pés
        if (slot === "Feet") {
            if (lore.includes(CONFIG.runes.tinker.name) && player.isInWater) {
                player.addEffect("speed", 40, { amplifier: 2, showParticles: false });
            }
            if (lore.includes(CONFIG.runes.emperor.name)) {
                player.addEffect("speed", 40, { amplifier: 0, showParticles: false });
            }
        }
    });

    // GUERREIRO: Resistência (Simulando Vida Extra)
    // 1 peça = nada, 2 peças = Res I, 4 peças = Res II
    if (warriorPieces >= 2) {
        let amp = warriorPieces >= 4 ? 1 : 0;
        player.addEffect("resistance", 60, { amplifier: amp, showParticles: false });
    }

    // IMORTAL: Resistência Bruta
    if (immortalPieces >= 1) {
        let amp = immortalPieces >= 4 ? 3 : 1; 
        player.addEffect("resistance", 60, { amplifier: amp, showParticles: false });
        player.addEffect("regeneration", 60, { amplifier: 0, showParticles: false });
    }
}