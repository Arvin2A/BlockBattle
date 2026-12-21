// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { getFlatSquash, FLAT_SQUASH } from './universalMoves.js';
import { isHitFrozen } from './freezeState.js';

export const SQUASH = {
    jump: 0.33,
    landMin: -0.09,
    landMax: -0.36,
    landSpeedForMax: 900,
    landSpeedMin: 150,
    widthPerStretch: 0.6,
    limit: 0.6,
    stiffness: 520,
    damping: 16,
    chopMs: 70
};

export const SPEED_STRETCH = {
    speedMin: 320,
    speedMax: 1000,
    amount: 0.675,
    curve: 1.5,
    thinPerStretch: 0.6,
    response: 18
};

function getSquash(player) {
    if (!player.squash) {
        player.squash = { value: 0, speed: 0, applied: null, holdUntil: 0, motion: 0, motionHorizontal: 1 };
    }
    return player.squash;
}

export function kickSquash(player, amount, holdMs = 0) {
    const squash = getSquash(player);
    squash.value = amount;
    squash.speed = 0;
    if (holdMs > 0) {
        squash.holdUntil = player.scene.time.now + holdMs;
    } else {
        squash.holdUntil = 0;
    }
    squash.nextChopAt = 0;
}

function stepSpeedStretch(squash, player, dt) {
    const { x, y } = player.body?.velocity ?? { x: 0, y: 0 };
    const speed = Math.hypot(x, y);
    if (speed > 1) squash.motionHorizontal = (x * x) / (speed * speed);
    const t = Phaser.Math.Clamp((speed - SPEED_STRETCH.speedMin) / (SPEED_STRETCH.speedMax - SPEED_STRETCH.speedMin), 0, 1);
    const body = player.body;
    const grounded = Boolean(body) && (body.blocked.down || body.touching.down || player.onRamp);
    let target;
    if (player.noSpeedStretch || !grounded) {
        target = 0;
    } else {
        target = Math.pow(t, SPEED_STRETCH.curve) * SPEED_STRETCH.amount;
    }
    squash.motion += (target - squash.motion) * (1 - Math.exp(-dt * SPEED_STRETCH.response));
}

export function cancelDownslamFx(player) {
    if (!player.downslamFx) return;
    player.downslamFx = false;
    if (!player.heavyLaunch && !player.isUsingSideAbility) player.afterimage = false;
}

export function squashOnLanding(player, fallSpeed) {
    if (player.downslamming) return;
    if (fallSpeed < SQUASH.landSpeedMin) return;
    const t = Math.min(1, (fallSpeed - SQUASH.landSpeedMin) / (SQUASH.landSpeedForMax - SQUASH.landSpeedMin));
    kickSquash(player, SQUASH.landMin + (SQUASH.landMax - SQUASH.landMin) * t);
}

function stretchObject(object, scaleX, scaleY, offsetY, offsetX = 0, rotation = 0) {
    if (!object) return null;
    const applied = { object, scaleX: object.scaleX, scaleY: object.scaleY, offsetY, offsetX, rotation };
    object.setScale(object.scaleX * scaleX, object.scaleY * scaleY);
    object.x += offsetX;
    object.y += offsetY;
    object.rotation += rotation;
    return applied;
}

function cornerPivotOffset(width, height, rotation) {
    const side = Math.sign(rotation);
    const fromPivotX = -side * width / 2;
    const fromPivotY = -height / 2;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    return {
        x: fromPivotX * cos - fromPivotY * sin - fromPivotX,
        y: fromPivotX * sin + fromPivotY * cos - fromPivotY
    };
}

export function applySquash(scene, players) {
    const dt = Math.min(scene.game.loop.delta, 50) / 1000;
    for (const player of players) {
        if (!player?.active) continue;
        const frozen = scene.gamePaused || isHitFrozen(scene, player);
        const squash = getSquash(player);
        const streak = player.streakPose;
        if (streak) {
            const streakScaleY = Math.min(1, streak.thickness / Math.max(1, player.displayHeight));
            squash.visual = { scaleX: streak.length, scaleY: streakScaleY, offsetY: 0 };
            squash.applied = [
                stretchObject(player, streak.length, streakScaleY, 0, 0, streak.rotation),
                stretchObject(player.flashObject, streak.length, streakScaleY, 0, 0, streak.rotation)
            ];
            continue;
        }
        const held = scene.time.now < (player.squashHeldUntil ?? 0);
        if (!frozen && !held) {
            if (scene.time.now >= squash.holdUntil) {
                squash.speed += (-squash.value * SQUASH.stiffness - squash.speed * SQUASH.damping) * dt;
                squash.value = Phaser.Math.Clamp(squash.value + squash.speed * dt, -SQUASH.limit, SQUASH.limit);
                stepSpeedStretch(squash, player, dt);
            } else {
                squash.motion = 0;
            }
        }
        const flatShape = player.flatSquash;
        const flat = getFlatSquash(player, scene.time.now);
        const flatHeight = flatShape?.height ?? FLAT_SQUASH.height;
        const flatWidth = flatShape?.width ?? FLAT_SQUASH.width;
        const lift = player.renderLiftY ?? 0;
        const rock = player.rockTilt ?? 0;
        const squashed = Math.abs(squash.value) >= 0.002 || flat > 0;
        const stretching = squash.motion >= 0.002 && flat <= 0;
        if (!squashed && !stretching && !lift && !rock) {
            squash.visual = null;
            continue;
        }
        const horizontal = squash.motionHorizontal;
        let motionX;
        if (stretching) {
            motionX = 1 + squash.motion * (horizontal - (1 - horizontal) * SPEED_STRETCH.thinPerStretch);
        } else {
            motionX = 1;
        }
        let motionY;
        if (stretching) {
            motionY = 1 + squash.motion * ((1 - horizontal) - horizontal * SPEED_STRETCH.thinPerStretch);
        } else {
            motionY = 1;
        }
        if ((!held || squash.shownY === undefined) && scene.time.now >= (squash.nextChopAt ?? 0)) {
            let shownYPart;
            if (flat > 0) {
                shownYPart = 1 - flatHeight * flat;
            } else if (squashed) {
                shownYPart = 1 + squash.value;
            } else {
                shownYPart = 1;
            }
            squash.shownY = shownYPart * motionY;
            let shownXPart;
            if (flat > 0) {
                shownXPart = 1 + flatWidth * flat;
            } else if (squashed) {
                shownXPart = 1 - squash.value * SQUASH.widthPerStretch;
            } else {
                shownXPart = 1;
            }
            squash.shownX = shownXPart * motionX;
            squash.nextChopAt = scene.time.now + SQUASH.chopMs;
        }
        let scaleY = squash.shownY ?? 1;
        let scaleX = squash.shownX ?? 1;
        if (!squashed && !stretching) {
            scaleY = 1;
            scaleX = 1;
        }
        let pivot = { x: 0, y: 0 };
        if (rock) pivot = cornerPivotOffset(player.displayWidth * scaleX, player.displayHeight * scaleY, rock);
        const offsetY = player.displayHeight * 0.5 * (1 - scaleY) - lift + pivot.y;
        squash.visual = { scaleX, scaleY, offsetY };
        squash.applied = [
            stretchObject(player, scaleX, scaleY, offsetY, pivot.x, rock),
            stretchObject(player.flashObject, scaleX, scaleY, offsetY, pivot.x, rock)
        ];
    }
}

export function restoreSquash(players) {
    for (const player of players) {
        const applied = player?.squash?.applied;
        if (!applied) continue;
        for (const entry of applied) {
            if (!entry) continue;
            entry.object.setScale(entry.scaleX, entry.scaleY);
            entry.object.x -= entry.offsetX;
            entry.object.y -= entry.offsetY;
            entry.object.rotation -= entry.rotation;
        }
        player.squash.applied = null;
    }
}
