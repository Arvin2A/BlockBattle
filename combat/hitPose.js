// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { kickSquash } from './squash.js';
import { isHitFrozen } from './freezeState.js';

export const HIT_POSE = {
    maxTilt: 18,
    tiltSpeedForMax: 600,
    tumbleMinSpeed: 900,
    tumbleDegreesPerSec: 720,
    response: 14,
    settle: 0.5,
    spinDecayPerSec: 1.2,
    spinStopSpeed: 60,
    crashSquash: -0.45,
    crashHoldMs: 90,
    crashRebound: 170,
    landPushGraceMs: 100,
    tumbleLiftoffMs: 150
};

export function startTumble(player, dir, ms) {
    const now = player.scene.time.now;
    player.forcedTumble = { since: now, until: now + ms, hitAt: player.lastHitAt };
    player.spinSpeed = (dir || 1) * HIT_POSE.tumbleDegreesPerSec;
    player.hitPosed = true;
}

function stepForcedTumble(player, grounded, dt) {
    const tumble = player.forcedTumble;
    if (!tumble) return false;
    const now = player.scene.time.now;
    const replaced = player.lastHitAt !== tumble.hitAt;
    const landed = grounded && now - tumble.since > HIT_POSE.tumbleLiftoffMs;
    if (replaced || landed || now >= tumble.until) {
        player.forcedTumble = null;
        return false;
    }
    player.setAngle(player.angle + player.spinSpeed * dt);
    return true;
}

function isGrounded(player) {
    const body = player.body;
    return body.blocked.down || body.touching.down || Boolean(player.onRamp);
}

function crashLand(player) {
    player.spinSpeed = 0;
    player.hitPosed = false;
    player.setAngle(0);
    kickSquash(player, HIT_POSE.crashSquash, HIT_POSE.crashHoldMs);
    const landPushed = player.downLaunch?.landPushX !== undefined && player.downLaunch?.landPushX !== null;
    const recentlyPushed = player.scene.time.now - (player.landPushedAt ?? -Infinity) < HIT_POSE.landPushGraceMs;
    if (landPushed || recentlyPushed) return;
    player.setVelocityY(-HIT_POSE.crashRebound);
}

export function resetHitPose(player) {
    if (!player?.hitPosed && !player?.spinSpeed) return;
    player.spinSpeed = 0;
    player.hitPosed = false;
    player.setAngle(0);
}

function leaningIntoAttack(player) {
    return typeof player.atkAngleOverride === 'number' && player.isAttacking;
}

export function spinWeaponsWithTumble(players) {
    for (const player of players) {
        const atk = player?.atk;
        if (!player?.active || !atk?.active || !player.hitPosed || !player.angle || player.activeGrab) continue;
        const radians = Phaser.Math.DegToRad(player.angle);
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const dx = atk.x - player.x;
        const dy = atk.y - player.y;
        player.tumbleWeapon = { x: atk.x, y: atk.y, angle: atk.angle };
        atk.setPosition(player.x + dx * cos - dy * sin, player.y + dx * sin + dy * cos);
        atk.setAngle(atk.angle + player.angle);
    }
}

export function restoreTumbleWeapons(players) {
    for (const player of players) {
        const saved = player?.tumbleWeapon;
        if (!saved) continue;
        player.tumbleWeapon = null;
        if (player.atk?.active) player.atk.setPosition(saved.x, saved.y).setAngle(saved.angle);
    }
}

export function updateHitPose(scene, players) {
    if (scene.gamePaused || scene.hitFreezeUntil > scene.time.now) return;
    const dt = Math.min(scene.game.loop.delta, 50) / 1000;
    const blend = 1 - Math.exp(-dt * HIT_POSE.response);
    for (const player of players) {
        if (!player?.active || !player.body) continue;
        if (isHitFrozen(scene, player)) continue;
        if (leaningIntoAttack(player)) {
            player.spinSpeed = 0;
            continue;
        }
        const { x: vx, y: vy } = player.body.velocity;
        const grounded = isGrounded(player);
        if (stepForcedTumble(player, grounded, dt)) continue;
        if (player.spinSpeed && grounded) {
            crashLand(player);
            continue;
        }
        if (player.hitstun) {
            player.hitPosed = true;
            if (!grounded && Math.hypot(vx, vy) >= HIT_POSE.tumbleMinSpeed) {
                player.spinSpeed = Math.sign(vx || 1) * HIT_POSE.tumbleDegreesPerSec;
                player.setAngle(player.angle + player.spinSpeed * dt);
                continue;
            }
            if (player.spinSpeed) {
                player.setAngle(player.angle + player.spinSpeed * dt);
                player.spinSpeed *= Math.exp(-dt * HIT_POSE.spinDecayPerSec);
                if (Math.abs(player.spinSpeed) < HIT_POSE.spinStopSpeed) player.spinSpeed = 0;
                continue;
            }
            const target = Phaser.Math.Clamp(vx / HIT_POSE.tiltSpeedForMax, -1, 1) * HIT_POSE.maxTilt;
            player.setAngle(player.angle + Phaser.Math.Angle.ShortestBetween(player.angle, target) * blend);
            continue;
        }
        if (!player.hitPosed) continue;
        if (player.spinSpeed) {
            player.setAngle(player.angle + player.spinSpeed * dt);
            player.spinSpeed *= Math.exp(-dt * HIT_POSE.spinDecayPerSec);
            if (Math.abs(player.spinSpeed) < HIT_POSE.spinStopSpeed) player.spinSpeed = 0;
            continue;
        }
        const next = player.angle + Phaser.Math.Angle.ShortestBetween(player.angle, 0) * blend;
        if (Math.abs(next) < HIT_POSE.settle) {
            player.setAngle(0);
            player.hitPosed = false;
        } else {
            player.setAngle(next);
        }
    }
}
