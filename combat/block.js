// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { PLAYER_COLORS } from '../matchModes.js';
import { HEX } from '../ui/theme.js';
import { getAttackCooldown, getCharacterStat } from './characterStats.js';
import { startSmackArc } from './universalMoves.js';
import { hitFreezeRemaining, isHitFrozen } from './freezeState.js';

export const BLOCK = {
    minStart: 0.3,
    drainPerSec: 0.35,
    hitCostScale: 4,
    fighterCostScale: 1.3,
    minHitCost: 0.08,
    maxHitCost: 0.5,
    regrowPerSec: 0.25 / 1.5,
    noPerfectCostScale: 1.5,
    windupPerfectMs: 85,
    regrowDelayMs: 500,
    breakStunMs: 1500 * 1.65,
    breakOverflowStunScale: 1.5,
    breakRefill: 0.3,
    blockstunMs: 120,
    pushback: 120,
    armoredPush: { speed: 260, ms: 100 },
    pad: 30,
    minScale: 0.45,
    fillAlpha: 0.35,
    hitFillAlpha: 0.6,
    soundGapMs: 120,
    blockStunStartMs: 800,
    blockStunFloorMs: 500,
    repelAfterMs: 200,
    repel: { scale: 0.75, minX: 400, maxX: 1000, minY: 150, maxY: 500, hitstunMs: 400 },
    cueScale: 1.8,
    cueEndScale: 2.3,
    cueAlpha: 0.9,
    cueMs: 220,
    abilityCostScale: 0.85,
    counterHop: { away: 80, height: 45 },
    releaseLagMs: 100,
    invincibleMs: 80
};

const STUN_STARS = { texture: 'stunstars', aboveCenter: 30, depth: 9 };

export const AIR_DODGE = {
    speed: 750,
    minSpeed: 450,
    riseDamping: 0.75,
    maxRise: 400,
    invincibleMs: 450,
    driftMs: 200,
    sound: 'whoosh',
    volume: 2.5
};

const DEFAULT_STYLE = {
    stunStartMs: BLOCK.blockStunStartMs,
    stunFloorMs: BLOCK.blockStunFloorMs,
    stunHalfLifeMs: 0,
    repelAfterMs: BLOCK.repelAfterMs,
    costScale: 1,
    regrowScale: 1,
    counter: false,
    deflects: false,
    stopsSmashes: false,
    sound: 'block',
    cueTexture: 'blockshield'
};

export function blockStyle(player, key) {
    return getCharacterStat(player, 'block', null)?.[key] ?? DEFAULT_STYLE[key];
}

function isFrozen(scene, player) {
    return scene.gamePaused || isHitFrozen(scene, player);
}

function canDefend(player, { midAttack = false } = {}) {
    return player.active && !player.hitstun && !player.freeze && !player.ledge && !player.blockDisabled &&
        !player.smack && !player.smackedBy && !player.activeGrab && !player.grabbedBy &&
        (!player.isAttacking || midAttack) && !player.isUsingSideAbility;
}

function canStartBlock(player) {
    return canDefend(player) && (player.shield ?? 1) >= BLOCK.minStart;
}

function canHoldBlock(player) {
    return player.active && isGrounded(player) && !player.hitstun && !player.ledge && !player.smackedBy && !player.grabbedBy;
}

function isGrounded(player) {
    return Boolean(player.body?.blocked.down || player.body?.touching.down);
}

function airDodgeDirection(player, input) {
    let heldPart;
    if (input?.right) {
        heldPart = 1;
    } else {
        heldPart = 0;
    }
    let heldPart2;
    if (input?.left) {
        heldPart2 = 1;
    } else {
        heldPart2 = 0;
    }
    const held = heldPart - heldPart2;
    const vx = player.body.velocity.x;
    let xPart;
    if (Math.abs(vx) > 10) {
        xPart = Math.sign(vx);
    } else {
        xPart = 0;
    }
    const x = held || xPart;
    return { x, y: -1 };
}

function airDodge(scene, player, input) {
    const now = scene.time.now;
    const dir = airDodgeDirection(player, input);
    const length = Math.hypot(dir.x, dir.y) || 1;
    const rising = Math.max(0, -player.body.velocity.y);
    const speed = Math.max(AIR_DODGE.minSpeed, AIR_DODGE.speed - rising * AIR_DODGE.riseDamping);
    const lengthScale = player.airDodgeScale ?? 1;
    const invincibleMs = AIR_DODGE.invincibleMs * lengthScale;
    player.airDodgeUsed = true;
    player.airDodgeUntil = now + AIR_DODGE.driftMs * lengthScale;
    player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, now + invincibleMs);
    player.airDodgePhaseUntil = now + invincibleMs;
    player.setVelocity(dir.x / length * speed, Math.max(dir.y / length * speed, -AIR_DODGE.maxRise));
    player.flash?.();
    scene.sound.play(AIR_DODGE.sound, { rate: 2, volume: AIR_DODGE.volume });
}

function escapeByAirDodge(scene, player, input) {
    const escape = player.dodgeEscape;
    player.dodgeEscape = null;
    player.hitstunUntil = scene.time.now;
    player.freezeUntil = scene.time.now - 1;
    escape();
    airDodge(scene, player, input);
}

export function isAirDodgePhasing(player) {
    return player.scene.time.now < (player.airDodgePhaseUntil ?? 0);
}

export function inBlockPush(player) {
    return Boolean(player.scene) && player.scene.time.now < (player.blockPushUntil ?? 0);
}

export function isAirDodging(player) {
    return player.scene.time.now < (player.airDodgeUntil ?? 0);
}

function startBlock(scene, player) {
    player.blocking = true;
    player.blockLanded = false;
    player.blockStartedAt = scene.time.now;
    player.horizontalMovementActive = false;
}

export function stopBlock(scene, player) {
    if (!player.blocking) return;
    player.blocking = false;
    player.shieldRegrowAt = scene.time.now + BLOCK.regrowDelayMs;
    if (!player.blockLanded) player.blockReleaseLockUntil = scene.time.now + BLOCK.releaseLagMs;
}

export function canAttackOutOfBlock(scene, player) {
    return Boolean(player.blocking && player.blockLanded && player.canAttack &&
        scene.time.now >= (player.nextAttackTime ?? 0) && !attackLockedByBlock(scene, player));
}

function breakStunMs(player) {
    const overflow = Math.max(0, -(player.shield ?? 0));
    return BLOCK.breakStunMs * (1 + BLOCK.breakOverflowStunScale * overflow);
}

const BREAK_HOLD = { stepMs: 50, groundFriction: 0.8 };

function breakShield(scene, player) {
    const now = scene.time.now;
    const stunMs = breakStunMs(player);
    player.blocking = false;
    player.shield = BLOCK.breakRefill;
    player.breakStunLeft = stunMs;
    player.shieldRegrowAt = now + stunMs;
    player.hitstunUntil = Math.max(player.hitstunUntil ?? 0, now + BREAK_HOLD.stepMs);
    player.willDecelerate = true;
    player.setVelocityX(0);
    scene.sound.play('glassbreak');
    player.shieldBrokenUntil = now + stunMs;
    const mark = getBreakMark(scene, player);
    mark.setScale(1.6);
    scene.tweens.add({ targets: mark, scale: 1, duration: 180, ease: 'Back.Out' });
}

export function clearShieldBreak(player) {
    player.breakStunLeft = 0;
    player.shieldBrokenUntil = 0;
}

function holdShieldBreak(scene, player, dtMs) {
    if (!(player.breakStunLeft > 0)) return;
    const now = scene.time.now;
    const hitStunned = (player.hitstunUntil ?? 0) > now + BREAK_HOLD.stepMs;
    if (!hitStunned) {
        player.breakStunLeft = Math.max(0, player.breakStunLeft - dtMs);
        if (player.breakStunLeft > 0) player.hitstunUntil = now + BREAK_HOLD.stepMs;
        if (isGrounded(player)) player.setVelocityX(player.body.velocity.x * BREAK_HOLD.groundFriction);
    }
    let resumesAt;
    if (hitStunned) {
        resumesAt = player.hitstunUntil;
    } else {
        resumesAt = now;
    }
    player.shieldBrokenUntil = resumesAt + player.breakStunLeft;
    player.shieldRegrowAt = player.shieldBrokenUntil;
}

function getBreakMark(scene, player) {
    if (!player.shieldBreakMark) {
        player.shieldBreakMark = scene.add.image(player.x, player.y, 'shieldbreak')
            .setTint(shieldColors(player).fill)
            .setDepth(9)
            .setVisible(false);
        scene.objs?.add(player.shieldBreakMark);
        player.once('destroy', () => player.shieldBreakMark?.destroy());
    }
    return player.shieldBreakMark;
}

function drawBreakMark(scene, player) {
    if (!player.shieldBreakMark) return;
    const broken = player.active && scene.time.now < (player.shieldBrokenUntil ?? 0);
    player.shieldBreakMark.setPosition(player.x, player.y).setVisible(broken);
}

function drawStunStars(scene, player) {
    const now = scene.time.now;
    const stunned = player.active && !player.eliminated && now < (player.perfectStunUntil ?? 0) &&
        (player.lastHitAt ?? -Infinity) <= player.perfectStunAt;
    if (!stunned) {
        player.stunStars?.setVisible(false);
        return;
    }
    if (!player.stunStars) {
        player.stunStars = scene.add.sprite(player.x, player.y, STUN_STARS.texture)
            .setDepth(STUN_STARS.depth);
        scene.objs?.add(player.stunStars);
        player.once('destroy', () => player.stunStars?.destroy());
    }
    player.stunStars.setPosition(player.x, player.y - STUN_STARS.aboveCenter).setVisible(true);
    player.stunStars.play(STUN_STARS.texture, true);
}

function shieldColors(player) {
    if (player.isBot) return { fill: HEX.shieldCpu, stroke: HEX.shieldCpuStroke };
    const { hex, shieldStroke } = PLAYER_COLORS[player.color];
    return { fill: hex, stroke: shieldStroke };
}

function showBlockCue(scene, player) {
    const cue = scene.add.image(player.x, player.y, blockStyle(player, 'cueTexture'))
        .setTint(shieldColors(player).fill)
        .setScale(BLOCK.cueScale)
        .setAlpha(BLOCK.cueAlpha)
        .setDepth(8);
    scene.objs?.add(cue);
    scene.tweens.add({
        targets: cue,
        scale: BLOCK.cueEndScale,
        alpha: 0,
        duration: BLOCK.cueMs,
        ease: 'Quad.Out',
        onUpdate: () => cue.setPosition(player.x, player.y),
        onComplete: () => cue.destroy()
    });
}

function drawShield(scene, player) {
    const colors = shieldColors(player);
    if (!player.shieldFx) {
        player.shieldFx = scene.add.rectangle(player.x, player.y, 10, 10, colors.fill, BLOCK.fillAlpha)
            .setStrokeStyle(3, colors.stroke)
            .setDepth(7)
            .setVisible(false);
        scene.objs?.add(player.shieldFx);
        player.once('destroy', () => player.shieldFx?.destroy());
    }
    const fx = player.shieldFx;
    if (!player.blocking || !player.active) {
        fx.setVisible(false);
        return;
    }
    const scale = BLOCK.minScale + (1 - BLOCK.minScale) * Math.max(0, player.shield);
    const size = (player.width + BLOCK.pad) * scale;
    const hit = scene.time.now < (player.shieldHitUntil ?? 0);
    let fillStyle;
    if (hit) {
        fillStyle = BLOCK.hitFillAlpha;
    } else {
        fillStyle = BLOCK.fillAlpha;
    }
    fx.setPosition(player.x, player.y)
        .setSize(size, size)
        .setFillStyle(colors.fill, fillStyle)
        .setVisible(true);
}

export function canBreakGrab(player) {
    return Boolean(player.wantsBlock) && (player.shield ?? 1) >= BLOCK.minStart;
}

export function raiseBlock(scene, player) {
    if (!player.blocking) {
        player.blockStartedAt = scene.time.now;
        player.blockLanded = false;
    }
    player.blocking = true;
}

export function updateBlock(scene, player, wantsBlock, input = null) {
    player.shield ??= 1;
    const pressed = wantsBlock && !player.wantsBlock;
    player.wantsBlock = wantsBlock;
    if (isGrounded(player) || player.ledge) player.airDodgeUsed = false;
    if (!isFrozen(scene, player)) {
        const dt = Math.min(scene.game.loop.delta, 50) / 1000;
        holdShieldBreak(scene, player, dt * 1000);
        const grounded = isGrounded(player);
        if (pressed && player.dodgeEscape && !player.airDodgeUsed && player.active && !player.eliminated) {
            escapeByAirDodge(scene, player, input);
        } else if (player.blocking && (!wantsBlock || !canHoldBlock(player))) {
            stopBlock(scene, player);
        } else if (!player.blocking && wantsBlock && grounded && canStartBlock(player)) {
            startBlock(scene, player);
        } else if (pressed && !grounded && !player.airDodgeUsed && canDefend(player, { midAttack: Boolean(player.canDodgeMidAttack) })) {
            airDodge(scene, player, input);
        }
        if (player.blocking) {
            player.shield -= BLOCK.drainPerSec * blockStyle(player, 'costScale') * (player.blockDrainScale ?? 1) * dt;
            player.setVelocityX(player.body.velocity.x * 0.8);
            if (player.shield <= 0) breakShield(scene, player);
        } else if (scene.time.now >= (player.shieldRegrowAt ?? 0)) {
            player.shield = Math.min(1, player.shield + BLOCK.regrowPerSec * blockStyle(player, 'regrowScale') * dt);
        }
    }
    drawShield(scene, player);
    drawBreakMark(scene, player);
    drawStunStars(scene, player);
}

function blockStunMs(target, now) {
    const held = Math.max(0, now - (target.blockStartedAt ?? -Infinity));
    const start = blockStyle(target, 'stunStartMs');
    const floor = blockStyle(target, 'stunFloorMs');
    const halfLife = blockStyle(target, 'stunHalfLifeMs');
    if (halfLife) return Math.max(floor, start * Math.pow(0.5, held / halfLife));
    const progress = Math.min(1, held / blockStyle(target, 'repelAfterMs'));
    return start + (floor - start) * progress;
}

function blockRepels(target, now) {
    return now - (target.blockStartedAt ?? -Infinity) > blockStyle(target, 'repelAfterMs');
}

export function isPerfectBlock(target, now, { noPerfectBlock = false, windupPerfectBlock = false } = {}) {
    if (noPerfectBlock) return false;
    let windowMs = BLOCK.repelAfterMs;
    if (windupPerfectBlock) windowMs = BLOCK.windupPerfectMs;
    return now - (target.blockStartedAt ?? -Infinity) <= windowMs;
}

function markBlockStun(blocker, attacker, until) {
    attacker.blockStunnedBy = blocker;
    attacker.blockStunnedUntil = until;
}

function showPerfectStun(attacker, now, stunMs) {
    attacker.perfectStunAt = now;
    attacker.perfectStunUntil = now + stunMs;
}

function counterLaunch(scene, blocker, attacker, stunMs, countsAsCounter = true) {
    const now = scene.time.now;
    const dir = Math.sign(attacker.x - blocker.x) || -(blocker.lastDir?.x ?? 1);
    attacker.lastHitAt = now;
    if (countsAsCounter && blocker.stats) blocker.stats.counters += 1;
    attacker.freezeUntil = now - 1;
    attacker.hitstunUntil = Math.max(attacker.hitstunUntil ?? 0, now + stunMs);
    markBlockStun(blocker, attacker, now + stunMs);
    attacker.flash?.();
    if (attacker.body) startSmackArc(scene, attacker, dir, BLOCK.counterHop);
}

function protectBlocker(scene, blocker) {
    const frozenMs = Math.max(0, hitFreezeRemaining(scene, blocker));
    blocker.invincibleUntil = Math.max(blocker.invincibleUntil ?? 0, scene.time.now + frozenMs + BLOCK.invincibleMs);
}

export function blocksHit(scene, target, attacker, damage = 0, { minCost = BLOCK.minHitCost, ranged = false, shieldCost = null, deferCounter = false, rebound = false, ability = false, armored = false, repel = null, grind = false, noPerfectBlock = false, windupPerfectBlock = false } = {}) {
    if (!target?.blocking) return false;
    const now = scene.time.now;
    const baseCost = shieldCost ?? Phaser.Math.Clamp(damage * BLOCK.hitCostScale, minCost, BLOCK.maxHitCost);
    let cost;
    if (ability && baseCost < 1) {
        cost = baseCost * BLOCK.abilityCostScale;
    } else {
        cost = baseCost;
    }
    const perfect = isPerfectBlock(target, now, { noPerfectBlock, windupPerfectBlock });
    const forcedLate = (noPerfectBlock || windupPerfectBlock) && !perfect;
    if (forcedLate) cost *= BLOCK.noPerfectCostScale;
    if (baseCost < 1 && attacker.name) cost *= BLOCK.fighterCostScale;
    if (perfect) cost = 0;
    target.shield -= cost * blockStyle(target, 'costScale');
    target.shieldHitUntil = now + 80;
    target.lastBlockedHitAt = now;
    if (target.stats) target.stats.blocks += 1;
    let stunMs = blockStunMs(target, now);
    if (forcedLate) stunMs = blockStyle(target, 'stunFloorMs');
    const realCounter = !ranged && blockStyle(target, 'counter');
    const repels = !ranged && !armored && Boolean(repel) && (forcedLate || blockRepels(target, now));
    const counters = !repels && !armored && (realCounter || (!ranged && rebound));
    target.blockLanded = true;
    const away = Math.sign(target.x - attacker.x) || (attacker.lastDir?.x ?? 1);
    target.setVelocityX(away * BLOCK.pushback);
    if (now - (target.lastBlockSoundAt ?? -Infinity) >= BLOCK.soundGapMs) {
        target.lastBlockSoundAt = now;
        scene.sound.play(blockStyle(target, 'sound'));
        showBlockCue(scene, target);
    }
    if (attacker.isUsingSideAbility) attacker.hasHitSideAbility = true;
    if (repels) repel();
    else if (counters && deferCounter) attacker.pendingCounter = { blocker: target, stunMs, perfect };
    else if (counters) counterLaunch(scene, target, attacker, stunMs, realCounter);
    else if (!ranged && !armored) {
        attacker.freezeUntil = Math.max(attacker.freezeUntil ?? 0, now + stunMs);
        markBlockStun(target, attacker, now + stunMs);
    }
    const stuns = !ranged && !armored && !repels && !(counters && deferCounter);
    if (perfect && stuns) showPerfectStun(attacker, now, stunMs);
    if (armored && !ranged) {
        attacker.setVelocityX(-away * BLOCK.armoredPush.speed);
        attacker.blockPushUntil = now + BLOCK.armoredPush.ms;
    } else {
        attacker.blockPenaltyUntil = Math.max(
            attacker.blockPenaltyUntil ?? 0,
            now + getAttackCooldown(attacker) + stunMs
        );
    }
    if (target.shield > 0 && !grind) protectBlocker(scene, target);
    if (target.shield <= 0) breakShield(scene, target);
    else target.onBlockedHit?.(scene, attacker, { ranged });
    return true;
}

export function releaseCounter(scene, attacker) {
    const pending = attacker.pendingCounter;
    attacker.pendingCounter = null;
    if (!pending || !attacker.active || attacker.eliminated) return false;
    counterLaunch(scene, pending.blocker, attacker, pending.stunMs);
    if (pending.perfect) showPerfectStun(attacker, scene.time.now, pending.stunMs);
    return true;
}

export function trackDeflectable(scene, object, owner) {
    object.deflectOwner = owner;
    scene.deflectables ??= new Set();
    scene.deflectables.add(object);
    object.once('destroy', () => scene.deflectables?.delete(object));
}

export function deflectables(scene) {
    return scene.deflectables ?? [];
}

export function deflects(scene, target, shooter, damage = 0, { shieldCost = null } = {}) {
    if (!target?.blocking || !blockStyle(target, 'deflects')) return 0;
    const damageScale = target.deflectDamageScale ?? 1;
    blocksHit(scene, target, shooter, damage, { ranged: true, shieldCost });
    return damageScale;
}

export function attackLockedByBlock(scene, attacker) {
    const now = scene.time.now;
    return now < (attacker.blockPenaltyUntil ?? 0) || now < (attacker.blockReleaseLockUntil ?? 0);
}
