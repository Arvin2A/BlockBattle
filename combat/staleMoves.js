// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export const STALE = { queueSize: 9, perCopy: 0.05, minScale: 0.6, sameUseMs: 500 };

function moveKey(attacker, spec) {
    if (spec.staleKey) return spec.staleKey;
    const atk = attacker.atk;
    const anim = atk?.anims?.currentAnim?.key ?? atk?.texture?.key ?? 'hit';
    let kind = 'basic';
    if (spec.special) kind = 'special';
    if (spec.ranged) kind = 'ranged';
    return `${kind}:${anim}:${spec.damage ?? 0}`;
}

export function staleScale(attacker, spec, now) {
    if (spec.noStale || !attacker) return 1;
    const key = moveKey(attacker, spec);
    const moves = attacker.staleMoves ?? [];
    attacker.staleMoves = moves;
    let latest = null;
    for (let index = moves.length - 1; index >= 0 && !latest; index--) {
        if (moves[index].key === key) latest = moves[index];
    }
    let current = latest;
    if (!latest || now - latest.lastAt > STALE.sameUseMs) {
        current = { key, lastAt: now };
        moves.push(current);
        if (moves.length > STALE.queueSize) moves.shift();
    }
    current.lastAt = now;
    const copies = moves.filter(move => move.key === key && move !== current).length;
    return Math.max(STALE.minScale, 1 - STALE.perCopy * copies);
}
