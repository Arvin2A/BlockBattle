// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { SQUASH, kickSquash } from './squash.js';
import { clearLaunchArc } from './knockback.js';
import { getKnockbackResistance } from './characterStats.js';
import { spawnHitParticles } from './effects.js';
import { scheduleDecelerate } from './blueprints.js';
import { spawnGroundImpact } from './impacts.js';
import { isHitFrozen } from './freezeState.js';

export const CRASH = {
    minSpeed: 600,
    rebound: 0.6,
    maxRebound: 550,
    stunMs: 220,
    holdMs: 90
};

function isExempt(player) {
    return Boolean(!player.body.enable || player.freeze || player.downslamming || player.isUsingSideAbility ||
        player.scene.time.now < (player.crashImmuneUntil ?? 0) ||
        player.ledge || player.ledgeSlide || player.grabbedBy || player.activeGrab ||
        player.smackedBy || player.smackArc);
}

function impactSpeed(velocity, hitPositive, hitNegative) {
    if (Math.abs(velocity) <= CRASH.minSpeed) return 0;
    let choice;
    if (velocity > 0) {
        choice = hitPositive;
    } else {
        choice = hitNegative;
    }
    if (choice) {
        return velocity;
    }
    return 0;
}

function reboundFrom(impact, resistance) {
    return -Math.sign(impact) * Math.min(Math.abs(impact) * CRASH.rebound, CRASH.maxRebound) / resistance;
}

function crash(scene, player, impactX) {
    const vx = reboundFrom(impactX, getKnockbackResistance(player));
    const vy = player.body.velocity.y;
    const now = scene.time.now;
    clearLaunchArc(player);
    player.setVelocity(vx, vy);
    player.hitstunUntil = Math.max(player.hitstunUntil ?? 0, now + CRASH.stunMs);
    player.willDecelerate = false;
    scheduleDecelerate(scene, player, player.hitstunUntil - now);
    kickSquash(player, SQUASH.limit, CRASH.holdMs);
    spawnHitParticles(scene, player, vx, vy);
    spawnGroundImpact(scene, player, -Math.sign(impactX), 0);
}

export const PLANK_BOUNCE = {
    rebound: 1.1,
    maxRebound: 1200,
    minSpeed: 150,
    extraStunMs: 100,
    crashImmuneMs: 60
};

function inHitstun(scene, player) {
    return player.hitstun || scene.time.now < (player.hitstunUntil ?? 0);
}

function applyBounce(scene, player, vx, vy, sideways) {
    const now = scene.time.now;
    clearLaunchArc(player);
    player.setVelocity(vx, vy);
    player.crashTrack = { ...(player.crashTrack ?? {}), x: vx, y: vy };
    player.crashImmuneUntil = now + PLANK_BOUNCE.crashImmuneMs;
    player.hitstunUntil = Math.max(player.hitstunUntil ?? 0, now) + PLANK_BOUNCE.extraStunMs;
    player.willDecelerate = false;
    scheduleDecelerate(scene, player, player.hitstunUntil - now);
    let kickSquashArg;
    if (sideways) {
        kickSquashArg = SQUASH.limit;
    } else {
        kickSquashArg = -SQUASH.limit;
    }
    kickSquash(player, kickSquashArg, CRASH.holdMs);
}

export function bounceOffPlank(scene, player) {
    const last = player.crashTrack;
    if (!last || isExempt(player) || !inHitstun(scene, player)) return;
    const { touching } = player.body;
    const hitX = (touching.left && last.x < 0) || (touching.right && last.x > 0);
    const hitY = (touching.up && last.y < 0) || (touching.down && last.y > 0);
    const rebound = speed => -Math.sign(speed) * Math.min(Math.abs(speed) * PLANK_BOUNCE.rebound, PLANK_BOUNCE.maxRebound);
    let vx;
    if (hitX && Math.abs(last.x) >= PLANK_BOUNCE.minSpeed) {
        vx = rebound(last.x);
    } else {
        vx = null;
    }
    let vy;
    if (hitY && Math.abs(last.y) >= PLANK_BOUNCE.minSpeed) {
        vy = rebound(last.y);
    } else {
        vy = null;
    }
    if (vx === null && vy === null) return;
    let normalX = 0;
    let normalY = 0;
    if (vx !== null) {
        normalX = Math.sign(vx);
    } else {
        normalY = Math.sign(vy);
    }
    spawnGroundImpact(scene, player, normalX, normalY);
    applyBounce(scene, player, vx ?? player.body.velocity.x, vy ?? player.body.velocity.y, vx !== null);
}

export function updateCrashes(scene, players) {
    for (const player of players) {
        if (!player?.active || !player.body) continue;
        const frozen = scene.gamePaused || isHitFrozen(scene, player);
        const body = player.body;
        const last = player.crashTrack;
        if (!frozen && last && !last.exempt && !isExempt(player)) {
            const { touching, blocked } = body;
            const impactX = impactSpeed(last.x, touching.right || blocked.right, touching.left || blocked.left);
            const impactY = impactSpeed(last.y, touching.down || blocked.down || player.tunnelCaught, touching.up || blocked.up);
            if (impactX) crash(scene, player, impactX);
            else if (impactY) kickSquash(player, -SQUASH.limit, CRASH.holdMs);
        }
        player.tunnelCaught = false;
        player.crashTrack = { x: body.velocity.x, y: body.velocity.y, exempt: isExempt(player) };
    }
}
