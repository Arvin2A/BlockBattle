// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export function hazardScale(player) {
    return 1 / (player.hazardResistance ?? 1);
}

export function hazardWeakness(player, scale) {
    return 1 - (1 - scale) * hazardScale(player);
}
