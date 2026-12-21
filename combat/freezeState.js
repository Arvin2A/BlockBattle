// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export const LOCAL_FREEZE_MIN_FIGHTERS = 3;

export function usesLocalFreeze(scene) {
    return (scene.gameState?.players?.length ?? 0) >= LOCAL_FREEZE_MIN_FIGHTERS;
}

export function isHitFrozen(scene, fighter = null) {
    const now = scene.time.now;
    if (scene.hitFreezeUntil > now) return true;
    return Boolean(fighter) && fighter.localFreezeUntil > now;
}

export function hitFreezeRemaining(scene, fighter = null) {
    let until = scene.hitFreezeUntil ?? 0;
    if (fighter) until = Math.max(until, fighter.localFreezeUntil ?? 0);
    return until - scene.time.now;
}
