// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { isInvincible } from './knockback.js';
import { isBlockedByWall } from './planks.js';
import { isTeammate } from './targets.js';
import { getHeatBonus } from './characterStats.js';
import { drawEligibility, hitDebugEnabled } from './hitDebug.js';

// Every check attackIsElligible makes can be skipped with one of these.
// Pass only the ones you need: attackIsElligible(a, t, 150, { ignoreCanAttack: true }).
export const DEFAULT_BYPASS_OPTIONS = Object.freeze({
    // Hit even while the attacker's attack is on cooldown. Used by specials that
    // run on their own timers. A fighter in hitstun never lands a hit, so getting
    // hit mid-special (PLUNGE's blade, a QUICKSLAM follow-up) cancels its hit.
    ignoreCanAttack: false,
    ignoreAttackerStun: false,
    // Hit a target more than 25px below, whichever way the attacker faces.
    allowTargetBelow: false,
    // Hit through spawn and dash invincibility.
    ignoreInvincibility: false,
    // Range is the only check; direction doesn't matter.
    ignoreFacing: false,
    // Hit through other fighters' walls. Your own walls never block you.
    ignoreWalls: false,
    // A pure check: no flash, no grass cutting, no hitstun bypass. For the bots.
    silent: false,
    // Aim this way instead of attacker.lastDir, as { x, y }.
    direction: null,
    minDot: null,
    verticalReach: null
});

function isFacingTarget(direction, dx, dy, distance, allowTargetBelow) {
    const dot = (dx / distance) * direction.x + (dy / distance) * direction.y;
    const isFacingUp = direction.y < -0.9 && Math.abs(direction.x) < 0.2;
    const isFacingDown = direction.y > 0.9 && Math.abs(direction.x) < 0.2;
    let isTargetAbovePart;
    if (isFacingUp || isFacingDown) {
        isTargetAbovePart = -25;
    } else {
        isTargetAbovePart = -10;
    }
    const isTargetAbove = dy < isTargetAbovePart && Math.abs(dy) <= 135;
    const isTargetBelow = dy > 25;
    if ((!allowTargetBelow && isTargetBelow && isFacingUp) ||
        (isFacingDown && isTargetAbove)) return false;
    return (allowTargetBelow && isTargetBelow) ||
        dot > 0.7 || isFacingUp || isTargetAbove;
}

export function attackIsElligible(attacker, target, range = 100, bypassOptions = {}) {
    if (typeof bypassOptions !== 'object' || bypassOptions === null) {
        throw new TypeError(
            'attackIsElligible: the 4th argument is now a bypassOptions object, ' +
            'e.g. { ignoreCanAttack: true, allowTargetBelow: true }'
        );
    }
    const eligible = checkEligibility(attacker, target, range, bypassOptions);
    if (hitDebugEnabled() && !bypassOptions.silent) {
        drawEligibility(attacker, target, {
            range: range + getHeatBonus(attacker, 'rangeBonus'),
            options: { ...DEFAULT_BYPASS_OPTIONS, ...bypassOptions },
            eligible
        });
    }
    return eligible;
}

function checkEligibility(attacker, target, range, bypassOptions) {
    const {
        ignoreCanAttack,
        ignoreAttackerStun,
        allowTargetBelow,
        ignoreInvincibility,
        ignoreFacing,
        ignoreWalls,
        silent,
        direction,
        minDot,
        verticalReach
    } = { ...DEFAULT_BYPASS_OPTIONS, ...bypassOptions };

    if ((attacker.hitstun && !ignoreAttackerStun) || target.eliminated || isTeammate(attacker, target)) return false;
    if (!ignoreCanAttack && !attacker.canAttack) return false;
    if (!ignoreInvincibility && isInvincible(target)) return false;
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const distance = Math.hypot(dx, dy);
    if (distance > range + getHeatBonus(attacker, 'rangeBonus')) return false;
    if (verticalReach && (dy < -verticalReach.up || dy > verticalReach.down)) return false;
    if (!ignoreWalls && isBlockedByWall(attacker, target)) return false;
    if (!silent) target.flash();

    const aim = direction ?? attacker.lastDir;
    let eligible = ignoreFacing;
    if (!eligible) {
        if (minDot !== null) {
            eligible = distance > 0 && (dx * aim.x + dy * aim.y) / distance >= minDot;
        } else {
            eligible = isFacingTarget(aim, dx, dy, distance, allowTargetBelow);
        }
    }
    if (eligible && !silent && ignoreCanAttack) attacker.attackBypassesHitstun = true;
    return eligible;
}
