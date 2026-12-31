// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { GOLD_ARM_COLOR } from './skins.js';
import { attackBusy, getMapPlatforms, handleSmackSlam } from '../attacks.js';
import { landHit, strike } from './blueprints.js';
import { getCharacterStat } from './characterStats.js';
import { isInvincible } from './knockback.js';
import { isBlockedByWall } from './planks.js';
import { spawnDirtBurst, triggerScreenShake } from './effects.js';
import { updateBlock, stopBlock } from './block.js';
import { consumePress } from '../input.js';
import { resetHitPose } from './hitPose.js';
import { drawEligibility, hitDebugEnabled } from './hitDebug.js';
import { boxesOverlap, getHurtbox } from './eligibility.js';
import { setAttackSprite, hideAttackSprite } from './attackSprite.js';
import { isHitFrozen } from './freezeState.js';

export const SMACK = {
    range: 100,
    backRange: 45,
    belowFeet: 40,
    cooldownMs: 1500,
    grabMs: 140,
    slamMs: 80,
    holdHeight: 70,
    reach: 45,
    damage: 0.03,
    totalStunMs: 1200,
    abilityFreeBeforeMs: 150,
    arcHeight: 70,
    arcMs: 900,
    reboundAway: 240,
    windupMs: 100,
    whiffLagMs: 300,
    holdMaxMs: 2000,
    grabFrame: 4,
    hand: { x: 30, y: -32 },
    grip: 10,
    backDegrees: -15,
    lightAttackCancelMs: 65
};

const HAWK_GRAB = {
    front: 60,
    back: 30,
    above: 40,
    belowFeet: 40,
    holdMaxMs: 1500,
    autoSlamHeight: 50,
    dropSpeed: 800,
    dropMaxMs: 4000,
    recoveryMs: 300
};

const CLIMB_BUTTONS = ['up', 'left', 'right', 'attack', 'ability', 'misc', 'block'];

export const FLAT_SQUASH = {
    holdMs: 1000,
    easeMs: 250,
    width: 0.6,
    height: 0.65,
    hideWeaponAbove: 0.5
};

export const LEDGE = {
    reachX: 150,
    aboveY: 30,
    belowY: 150,
    hangMs: 1500,
    climbMs: 400,
    regrabMs: 1000,
    slideMs: 240,
    slideSpeed: 900,
    slideRange: 90,
    flash: { scale: 2, alpha: 0.9, ms: 260 },
    slideHit: {
        damage: 0.02,
        plankDamage: 0,
        hitstun: 250,
        hitstunGrowth: false,
        knockback: { x: 380, y: 120, lift: -1, growth: false, scaleWithDamage: false },
        sound: 'light',
        noDeathRay: true,
        resetCombo: false
    }
};

function isGrounded(player) {
    return Boolean(player.body?.touching.down || player.body?.blocked.down);
}

function frameDelta(scene, player) {
    if (scene.gamePaused || isHitFrozen(scene, player)) return 0;
    return Math.min(scene.game.loop.delta, 50);
}

function platformUnder(scene, player) {
    const body = player.body;
    return getMapPlatforms(scene)
        .filter(platform =>
            body.right > platform.body.left &&
            body.left < platform.body.right &&
            Math.abs(body.bottom - platform.body.top) <= 6
        )
        .sort((a, b) => Math.abs(body.bottom - a.body.top) - Math.abs(body.bottom - b.body.top))[0] ?? null;
}

export function overAnyPlatform(scene, player) {
    return getMapPlatforms(scene).some(platform =>
        player.x >= platform.body.left &&
        player.x <= platform.body.right &&
        platform.body.top >= player.body.bottom - 4
    );
}

export function isUniversalBusy(player) {
    return Boolean(player.blocking || player.ledge || player.ledgeSlide || player.smack);
}

function ensureArm(scene, player) {
    if (player.armFx) return player.armFx;
    const arm = scene.add.sprite(player.x, player.y, 'uni-slam', 11)
        .setDepth((player.depth ?? 5) + 1)
        .setVisible(false);
    let tint;
    if (player.skin === 'gold') {
        tint = GOLD_ARM_COLOR;
    } else {
        tint = getCharacterStat(player, 'armColor', 0xffffff);
    }
    arm.setTint(tint);
    scene.objs?.add(arm);
    player.once('destroy', () => arm.destroy());
    player.armFx = arm;
    return arm;
}

function playArm(scene, player, animKey, facing) {
    const arm = ensureArm(scene, player);
    arm.setFlipX(facing < 0).setRotation(0).setVisible(true);
    arm.play(animKey, true);
}

function hideArm(player) {
    if (!player.armFx) return;
    player.armFx.stop();
    player.armFx.setRotation(0);
    player.armFx.setVisible(false);
}

function syncArm(player) {
    const arm = player.armFx;
    if (!arm) return;
    arm.setPosition(player.x, player.y);
    const inUse = player.smack || player.ledge;
    if (!inUse && arm.visible && !arm.anims.isPlaying) arm.setVisible(false);
}

function canStartGrab(scene, attacker) {
    if (!attacker.active) return false;
    if (scene.time.now < (attacker.nextSmackAt ?? 0)) return false;
    if (attacker.hitstun || attacker.freeze || attacker.isAttacking) return false;
    if (isUniversalBusy(attacker) || attacker.activeGrab || attacker.grabbedBy || attacker.isUsingSideAbility) return false;
    if (attackBusy(attacker)) return false;
    return true;
}

export function canSmackDown(scene, attacker, target) {
    return isGrounded(attacker) && canStartGrab(scene, attacker);
}
function smackFacing(attacker) {
    return Math.sign(attacker.lastDir?.x) || attacker.facingX || 1;
}

function smackRangeShape(attacker, facing) {
    let reach = { front: SMACK.range, back: SMACK.backRange, above: SMACK.range, belowFeet: SMACK.belowFeet };
    if (!isGrounded(attacker)) reach = HAWK_GRAB;
    const bottom = attacker.body.bottom + reach.belowFeet;
    const top = attacker.y - reach.above;
    let left = attacker.x - reach.back;
    let right = attacker.x + reach.front;
    if (facing < 0) {
        left = attacker.x - reach.front;
        right = attacker.x + reach.back;
    }
    return [
        { x: left, y: top },
        { x: right, y: top },
        { x: right, y: bottom },
        { x: left, y: bottom }
    ];
}

function hurtboxCorners(hurt) {
    return [
        { x: hurt.left, y: hurt.top },
        { x: hurt.right, y: hurt.top },
        { x: hurt.right, y: hurt.bottom },
        { x: hurt.left, y: hurt.bottom }
    ];
}

function smackReaches(attacker, target, facing) {
    const hurt = getHurtbox(target);
    if (!boxesOverlap(smackRangeShape(attacker, facing), hurtboxCorners(hurt))) return false;
    return !isBlockedByWall(attacker, target);
}

export function smackInRange(attacker, target) {
    if (!target?.active) return false;
    return smackReaches(attacker, target, smackFacing(attacker));
}

function smackGrabLands(scene, attacker, target, facing) {
    if (!target?.active || target.eliminated || target.outOfBounds) return false;
    if (target.ledge || target.smackedBy || target.activeGrab || target.grabbedBy || isInvincible(target)) return false;
    return smackReaches(attacker, target, facing);
}

function drawSmackRange(attacker, target, facing, lands) {
    if (!hitDebugEnabled() || !target?.body) return;
    drawEligibility(attacker, target, {
        hitboxes: [smackRangeShape(attacker, facing)],
        hurtbox: getHurtbox(target),
        eligible: lands
    });
}

export function smackDown(scene, attacker, target) {
    if (!canSmackDown(scene, attacker, target)) return false;
    const facing = smackFacing(attacker);
    let dir = facing;
    if (smackInRange(attacker, target)) {
        dir = Math.sign(target.x - attacker.x) || facing;
    }
    attacker.smack = { phase: 'windup', target, dir, facing, elapsed: 0 };
    attacker.canAttack = false;
    attacker.lastDir = { x: dir, y: 0 };
    attacker.setVelocityX(0);
    if (attacker.lastInput) attacker.lastInput.down = scene.time.now;
    playArm(scene, attacker, 'uni-grab', dir);
    return true;
}
export function isHawkGrabbing(player) {
    return Boolean(player.smack?.aerial);
}

function tryHawkGrab(scene, attacker, target, input) {
    if (isGrounded(attacker) || attacker.downslamming || !canStartGrab(scene, attacker)) return false;
    const facing = smackFacing(attacker);
    if (!smackGrabLands(scene, attacker, target, facing)) return false;
    consumePress(input, 'down');
    const dir = Math.sign(target.x - attacker.x) || facing;
    attacker.smack = { phase: 'windup', aerial: true, target, dir, facing, elapsed: 0 };
    attacker.canAttack = false;
    attacker.downslamArmed = false;
    playArm(scene, attacker, 'uni-grab', dir);
    return true;
}

function groundJustBelow(scene, player) {
    const body = player.body;
    if (body.velocity.y < 0) return null;
    return getMapPlatforms(scene)
        .filter(platform => {
            const gap = platform.body.top - body.bottom;
            return body.right > platform.body.left && body.left < platform.body.right &&
                gap >= -6 && gap <= HAWK_GRAB.autoSlamHeight;
        })
        .sort((a, b) => a.body.top - b.body.top)[0] ?? null;
}

function stepHawkHold(scene, attacker, smack, pressed) {
    const platform = groundJustBelow(scene, attacker);
    if (platform || isGrounded(attacker)) {
        smack.aerial = false;
        startSmackSlam(scene, attacker, smack, platform);
        return;
    }
    if (pressed || smack.elapsed >= HAWK_GRAB.holdMaxMs) throwHawkGrab(scene, attacker, smack);
}

function throwHawkGrab(scene, attacker, smack) {
    const target = smack.target;
    smack.phase = 'throw';
    releaseSmack(scene, attacker);
    attacker.canAttack = false;
    scene.time.delayedCall(HAWK_GRAB.recoveryMs, () => {
        if (!attacker.smack && !attacker.isUsingSideAbility) attacker.canAttack = true;
    });
    attacker.armFx?.play({ key: 'uni-slam', startFrame: SMACK.grabFrame + 1 }, true);
    if (attacker.team !== undefined) target.lastHitBy = attacker;
    target.hawkDrop = { attacker, dir: smack.dir, elapsed: 0, hitAt: target.lastHitAt };
    target.afterimage = true;
    target.setVelocity(0, HAWK_GRAB.dropSpeed);
    scene.sound.play('whoosh');
}

function stepHawkDrop(scene, player, dt) {
    const drop = player.hawkDrop;
    if (!drop) return;
    drop.elapsed += dt;
    const stopped = player.eliminated || player.outOfBounds || player.respawnFalling ||
        player.lastHitAt !== drop.hitAt || drop.elapsed > HAWK_GRAB.dropMaxMs;
    if (stopped) {
        player.hawkDrop = null;
        player.afterimage = false;
        return;
    }
    if (isGrounded(player)) {
        player.hawkDrop = null;
        player.afterimage = false;
        landHit(scene, drop.attacker, player, { ...smackHitSpec(), unblockable: true });
        smackAftermath(scene, player, drop.dir, player.body.bottom);
        return;
    }
    player.hitstunUntil = Math.max(player.hitstunUntil ?? 0, scene.time.now + 200);
    player.setVelocity(0, HAWK_GRAB.dropSpeed);
}
function grabWithSmack(scene, attacker, smack) {
    const target = smack.target;
    if (target.blocking) stopBlock(scene, target);
    smack.phase = 'lift';
    smack.elapsed = 0;
    smack.targetWasStunned = target.hitstun || target.freeze;
    smack.from = { x: target.x, y: target.y };
    target.smackedBy = attacker;
    target.weaponHiddenBySmack = { impacted: false };
    target.hitstunUntil = Math.max(target.hitstunUntil ?? 0, scene.time.now + SMACK.grabMs + SMACK.holdMaxMs + SMACK.slamMs + 500);
    target.willDecelerate = false;
    target.body.allowGravity = false;
    target.setVelocity(0, 0);
    target.flash();
    attacker.armFx?.stop();
    attacker.armFx?.setFrame(SMACK.grabFrame);
    scene.sound.play('grab');
}

function whiffSmack(scene, attacker, smack) {
    smack.phase = 'whiff';
    smack.elapsed = 0;
    attacker.armFx?.playReverse({ key: 'uni-grab', duration: SMACK.whiffLagMs });
    scene.sound.play('miss');
}

function smackHoldPoint(attacker, target, smack, angleDegrees) {
    const radians = Phaser.Math.DegToRad(angleDegrees);
    const handX = smack.dir * SMACK.hand.x;
    const handY = SMACK.hand.y;
    const x = attacker.x + handX * Math.cos(radians) - handY * Math.sin(radians);
    const y = attacker.y + handX * Math.sin(radians) + handY * Math.cos(radians);
    return { x, y: y - target.body.height / 2 + SMACK.grip };
}

function startSmackSlam(scene, attacker, smack, platform = platformUnder(scene, attacker)) {
    const target = smack.target;
    let groundTop;
    if (platform) {
        groundTop = platform.body.top;
    } else {
        groundTop = attacker.body.bottom;
    }
    const halfWidth = target.body.width / 2;
    let holdX = attacker.x + smack.dir * SMACK.reach;
    if (platform) {
        holdX = Phaser.Math.Clamp(holdX, platform.body.left + halfWidth, platform.body.right - halfWidth);
    }
    smack.phase = 'slam';
    smack.elapsed = 0;
    smack.slamFrom = { x: target.x, y: target.y };
    smack.holdX = holdX;
    smack.landY = groundTop - target.body.height / 2 - 1;
    smack.groundTop = groundTop;
    attacker.armFx?.setRotation(0);
    attacker.armFx?.play({ key: 'uni-slam', startFrame: SMACK.grabFrame + 1 }, true);
}

function releaseSmack(scene, attacker) {
    const smack = attacker.smack;
    attacker.smack = null;
    attacker.canAttack = true;
    attacker.nextSmackAt = scene.time.now + SMACK.cooldownMs;
    attacker.armFx?.setRotation(0);
    if (!smack) return;
    const target = smack.target;
    if (smack.phase === 'windup' || smack.phase === 'whiff') {
        hideArm(attacker);
        return;
    }
    if (target.smackedBy === attacker) target.smackedBy = null;
    if (!target.weaponHiddenBySmack?.impacted) target.weaponHiddenBySmack = null;
    if (target.body) target.body.allowGravity = true;
    if (smack.phase === 'lift' || smack.phase === 'hold') target.hitstunUntil = scene.time.now;
}

function smackPressed(input) {
    if (!input) return false;
    return Boolean(input.downPressed || input.attackPressed);
}

function stepSmack(scene, attacker, dt, input) {
    const smack = attacker.smack;
    const target = smack.target;
    if (!attacker.active || attacker.hitstun) {
        releaseSmack(scene, attacker);
        return;
    }
    const pressed = smackPressed(input);
    if (smack.aerial) {
        if (input) consumePress(input, 'down');
    } else {
        attacker.setVelocity(0, Math.max(0, attacker.body.velocity.y));
    }
    smack.elapsed += dt;

    if (smack.phase === 'windup') {
        if (input?.attackPressed && smack.elapsed < SMACK.lightAttackCancelMs) {
            releaseSmack(scene, attacker);
            return;
        }
        if (smack.elapsed < SMACK.windupMs) return;
        const lands = smackGrabLands(scene, attacker, target, smack.facing);
        drawSmackRange(attacker, target, smack.facing, lands);
        if (lands) {
            grabWithSmack(scene, attacker, smack);
        } else {
            whiffSmack(scene, attacker, smack);
        }
        return;
    }
    if (smack.phase === 'whiff') {
        if (smack.elapsed >= SMACK.whiffLagMs) releaseSmack(scene, attacker);
        return;
    }
    if (!target.active || target.outOfBounds) {
        releaseSmack(scene, attacker);
        return;
    }
    target.setVelocity(0, 0);
    if (smack.aerial) target.setVelocity(attacker.body.velocity.x, attacker.body.velocity.y);

    if (smack.phase === 'lift') {
        const t = Phaser.Math.Easing.Quadratic.Out(Math.min(1, smack.elapsed / SMACK.grabMs));
        const angle = -smack.dir * SMACK.backDegrees * t;
        attacker.armFx?.setRotation(Phaser.Math.DegToRad(angle));
        const hold = smackHoldPoint(attacker, target, smack, angle);
        target.setPosition(Phaser.Math.Linear(smack.from.x, hold.x, t), Phaser.Math.Linear(smack.from.y, hold.y, t));
        if (smack.elapsed >= SMACK.grabMs) {
            smack.phase = 'hold';
            smack.elapsed = 0;
        }
        return;
    }
    if (smack.phase === 'hold') {
        const angle = -smack.dir * SMACK.backDegrees;
        attacker.armFx?.setRotation(Phaser.Math.DegToRad(angle));
        attacker.armFx?.setFrame(SMACK.grabFrame);
        const hold = smackHoldPoint(attacker, target, smack, angle);
        target.setPosition(hold.x, hold.y);
        if (smack.aerial) stepHawkHold(scene, attacker, smack, pressed);
        else if (smack.elapsed >= SMACK.holdMaxMs || pressed) startSmackSlam(scene, attacker, smack);
        return;
    }
    const slamT = smack.elapsed / SMACK.slamMs;
    if (slamT < 1) {
        const t = Phaser.Math.Easing.Quadratic.In(slamT);
        target.setPosition(
            Phaser.Math.Linear(smack.slamFrom.x, smack.holdX, t),
            Phaser.Math.Linear(smack.slamFrom.y, smack.landY, t)
        );
        return;
    }

    target.setPosition(smack.holdX, smack.landY);
    releaseSmack(scene, attacker);
    attacker.canAttack = false;
    const victimStunMs = SMACK.totalStunMs - SMACK.grabMs - SMACK.slamMs;
    const recoverMs = victimStunMs;
    attacker.nextAttackTime = Math.max(attacker.nextAttackTime ?? 0, scene.time.now + 500);
    attacker.nextSmackAt = scene.time.now + SMACK.cooldownMs;
    attacker.smackEndlagUntil = scene.time.now + 500;
    scene.time.delayedCall(500, () => {
        if (!attacker.smack && !attacker.isUsingSideAbility) attacker.canAttack = true;
    });
    landHit(scene, attacker, target, { ...smackHitSpec(), unblockable: true });
    if (!handleSmackSlam(scene, attacker, target, smack)) smackAftermath(scene, target, smack.dir, smack.groundTop);
}

export function smackHitSpec() {
    return {
        damage: SMACK.damage,
        plankDamage: 0,
        hitstun: SMACK.totalStunMs - SMACK.grabMs - SMACK.slamMs,
        hitstunGrowth: false,
        hitFreeze: 60,
        sound: 'slamimpact',
        noDeathRay: true,
        resetCombo: false
    };
}

export function smackAftermath(scene, target, dir, groundTop, arc = {}) {
    target.weaponHiddenBySmack = {
        impacted: true,
        hitAt: target.lastHitAt,
        landedAt: target.lastLandedHitAt,
        leftGround: false,
        until: scene.time.now + SMACK.arcMs + 600
    };
    startSmackArc(scene, target, dir, arc);
    target.flatSquash = { startedAt: scene.time.now };
    spawnDirtBurst(scene, target.x, groundTop, 16, 6, 10, 1.5);
    triggerScreenShake(scene, 6, 200);
}

function stepSmackWeapon(scene, player) {
    const hidden = player.weaponHiddenBySmack;
    if (!hidden?.impacted) return;
    const grounded = isGrounded(player);
    if (!grounded) hidden.leftGround = true;
    const landed = hidden.leftGround && grounded;
    const gotHit = player.lastHitAt !== hidden.hitAt;
    const hitSomeone = player.lastLandedHitAt !== hidden.landedAt;
    if (landed || gotHit || hitSomeone || scene.time.now >= hidden.until) player.weaponHiddenBySmack = null;
}

function weaponHidden(player) {
    if (player.ledge?.hook && !player.ledge.climbing) return false;
    if (player.flatSquash && getFlatSquash(player, player.scene.time.now) > FLAT_SQUASH.hideWeaponAbove) return true;
    return Boolean(player.weaponHiddenBySmack || player.weaponHiddenByMove || player.smack || player.ledge || player.armFx?.visible);
}

export function hideWeaponsForUniversalMoves(players) {
    for (const player of players) {
        const atk = player?.atk;
        if (!atk || !weaponHidden(player)) continue;
        player.atkHiddenWas = atk.visible;
        atk.setVisible(false);
        player.attachedHiddenWas = player.attachedWeapons?.map(part => part.visible);
        player.attachedWeapons?.forEach(part => part.setVisible(false));
        if (player.mower) {
            player.mowerHiddenWas = player.mower.visible;
            player.mower.setVisible(false);
        }
    }
}

export function restoreHiddenWeapons(players) {
    for (const player of players) {
        if (player?.atkHiddenWas === undefined) continue;
        player.atk?.setVisible(player.atkHiddenWas);
        player.atkHiddenWas = undefined;
        player.attachedWeapons?.forEach((part, index) => part.setVisible(player.attachedHiddenWas?.[index] ?? part.visible));
        player.attachedHiddenWas = undefined;
        if (player.mowerHiddenWas !== undefined) {
            player.mower?.setVisible(player.mowerHiddenWas);
            player.mowerHiddenWas = undefined;
        }
    }
}

export const UP_LIGHT_ATTACK_RANGE = 110;
export const UP_LIGHT_ATTACK_ARC = { away: SMACK.reboundAway * 0.75, height: SMACK.arcHeight * 1.5, ms: SMACK.arcMs };

export function startUpLightAttackArc(scene, attacker, victim) {
    if (!victim.body) return;
    const dir = Math.sign(victim.x - attacker.x) || attacker.lastDir?.x || 1;
    startSmackArc(scene, victim, dir, UP_LIGHT_ATTACK_ARC);
}

export const UPPERCUT_ARC = { away: SMACK.reboundAway * 0.5, height: SMACK.arcHeight * 1.5, ms: SMACK.arcMs };

export function startUppercutArc(scene, attacker, victim) {
    if (!victim.body) return;
    const dir = attacker.facingX || Math.sign(victim.x - attacker.x) || 1;
    const kb = Math.max(1, victim.KBmultiplier ?? 1);
    const timeScale = Math.sqrt(kb);
    startSmackArc(scene, victim, dir, {
        away: UPPERCUT_ARC.away * timeScale,
        height: UPPERCUT_ARC.height * kb,
        ms: UPPERCUT_ARC.ms * timeScale
    });
}

export function startSmackArc(scene, target, dir, { away = SMACK.reboundAway, height = SMACK.arcHeight, ms = SMACK.arcMs } = {}) {
    const seconds = ms / 1000;
    const arcGravity = 8 * height / (seconds * seconds);
    target.smackArc = {
        elapsed: 0,
        ms,
        hitAt: target.lastHitAt,
        extraGravity: arcGravity - scene.physics.world.gravity.y
    };
    target.willDecelerate = false;
    target.body.allowGravity = true;
    target.body.gravity.y = target.smackArc.extraGravity;
    target.setVelocity(dir * away, -4 * height / seconds);
}

function endSmackArc(player) {
    player.smackArc = null;
    if (player.body) player.body.gravity.y = 0;
}

function stepSmackArc(scene, player, dt) {
    const arc = player.smackArc;
    if (!arc) return;
    arc.elapsed += dt;
    if (!player.active || player.lastHitAt !== arc.hitAt || arc.elapsed > arc.ms * 2.5) {
        endSmackArc(player);
        return;
    }
    player.body.gravity.y = arc.extraGravity;
    if (arc.elapsed > 80 && isGrounded(player) && player.body.velocity.y >= 0) {
        player.setVelocityX(0);
        player.willDecelerate = true;
        endSmackArc(player);
    }
}

export function getFlatSquash(player, now) {
    const flat = player.flatSquash;
    if (!flat) return 0;
    const elapsed = now - flat.startedAt;
    const holdMs = flat.holdMs ?? FLAT_SQUASH.holdMs;
    if (elapsed < holdMs) return 1;
    const t = (elapsed - holdMs) / (flat.easeMs ?? FLAT_SQUASH.easeMs);
    if (t >= 1) {
        player.flatSquash = null;
        return 0;
    }
    return 1 - Phaser.Math.Easing.Quadratic.InOut(t);
}

function findLedge(scene, player, reachX, belowY) {
    const body = player.body;
    const map = scene.gameState.map;
    let centerX;
    if (map.infinite) {
        centerX = null;
    } else {
        centerX = map.ground?.x ?? null;
    }
    let best = null;
    for (const platform of getMapPlatforms(scene)) {
        const top = platform.body.top;
        const dy = player.y - top;
        if (dy < -LEDGE.aboveY || dy > belowY) continue;
        for (const [cornerX, toward] of [[platform.body.left, 1], [platform.body.right, -1]]) {
            if (centerX !== null && (cornerX - centerX) * toward > 0) continue;
            const outside = (cornerX - player.x) * toward;
            if (outside < -body.width / 2) continue;
            const gap = Math.abs(player.x - cornerX) - body.width / 2;
            if (gap > reachX) continue;
            const taken = scene.gameState.players.some(other => other !== player &&
                other.ledge?.platform === platform && other.ledge.toward === toward);
            if (taken) continue;
            const score = Math.abs(gap) + Math.abs(dy);
            if (!best || score < best.score) best = { platform, cornerX, toward, top, score };
        }
    }
    return best;
}

export function tryLedgeGrab(scene, player, opponent) {
    const now = scene.time.now;
    if (!player.active || isGrounded(player) || player.hitstun || player.freeze) return false;
    if (isUniversalBusy(player) || player.activeGrab || player.grabbedBy || player.isUsingSideAbility) return false;
    if (player.ledgeUsed || now < (player.nextLedgeAt ?? 0)) return false;
    if (overAnyPlatform(scene, player)) return false;
    let hook = getCharacterStat(player, 'ledgeHook', null);
    if (player.weaponHiddenByMove) hook = null;
    let reachX = LEDGE.reachX;
    let belowY = LEDGE.belowY;
    if (hook) {
        reachX = hook.reachX;
        belowY = hook.belowY;
    }
    const ledge = findLedge(scene, player, reachX, belowY);
    if (!ledge) return false;

    const hangX = ledge.cornerX - ledge.toward * (player.body.width / 2 + 1);
    const hangY = ledge.top - 1;
    player.ledge = {
        platform: ledge.platform,
        toward: ledge.toward,
        cornerX: ledge.cornerX,
        top: ledge.top,
        hangX,
        hangY,
        elapsed: 0,
        climbing: false,
        climbElapsed: 0,
        invincibleBefore: player.invincibleUntil ?? 0,
        hook: null
    };
    player.ledgeUsed = true;
    player.hasDoubleJumped = false;
    player.downslamming = false;
    player.isAttacking = false;
    player.lastDir = { x: ledge.toward, y: 0 };
    resetHitPose(player);
    player.body.allowGravity = false;
    player.setVelocity(0, 0);
    if (hook) {
        throwLedgeHook(player, hook);
    } else {
        player.setPosition(hangX, hangY);
        playArm(scene, player, 'uni-ledgehang', ledge.toward);
    }
    scene.sound.play('grab');
    return true;
}

function throwLedgeHook(player, config) {
    const ledge = player.ledge;
    ledge.hook = { config, from: { x: player.x, y: player.y }, elapsed: 0 };
    aimLedgeHook(player);
    setAttackSprite(player, config.anim);
    player.atk.stop();
    player.atk.setFrame(0);
    player.atk.setAngle(player.atkAngleOverride);
}

function aimLedgeHook(player) {
    const ledge = player.ledge;
    const across = Math.max(1, (ledge.cornerX - player.x) * ledge.toward);
    const rise = ledge.top - (player.y - 20);
    const degrees = Phaser.Math.Clamp(Phaser.Math.RadToDeg(Math.atan2(rise, across)), -80, 80);
    player.atkAngleOverride = ledge.toward * degrees;
}

function stepLedgeHook(player, dt) {
    const ledge = player.ledge;
    const hook = ledge.hook;
    const config = hook.config;
    hook.elapsed += dt;
    aimLedgeHook(player);
    player.atk.setVisible(true);
    player.atk.setAngle(player.atkAngleOverride);
    if (hook.elapsed < config.throwMs) {
        const frame = Math.floor(config.holdFrame * hook.elapsed / config.throwMs);
        player.atk.setFrame(frame);
        player.setPosition(hook.from.x, hook.from.y);
        return true;
    }
    player.atk.setFrame(config.holdFrame);
    const t = Math.min(1, (hook.elapsed - config.throwMs) / config.pullMs);
    const eased = Phaser.Math.Easing.Quadratic.In(t);
    player.setPosition(
        Phaser.Math.Linear(hook.from.x, ledge.hangX, eased),
        Phaser.Math.Linear(hook.from.y, ledge.hangY, eased)
    );
    return t < 1;
}

function putAwayLedgeHook(player) {
    const hook = player.ledge?.hook;
    if (!hook || hook.putAway) return;
    hook.putAway = true;
    player.atkAngleOverride = null;
    player.atkPose = null;
    player.isAttacking = false;
    player.atk.setAngle(0);
    hideAttackSprite(player);
}

function endLedge(scene, player, { keepProtection = false } = {}) {
    putAwayLedgeHook(player);
    const ledge = player.ledge;
    player.ledge = null;
    player.body.allowGravity = true;
    player.body.checkCollision.none = false;
    hideArm(player);
    if (keepProtection) return;
    endProtection(scene, player, ledge?.invincibleBefore);
}

function endProtection(scene, player, invincibleBefore = 0) {
    player.uninterruptible = false;
    player.invincibleUntil = Math.max(invincibleBefore, scene.time.now);
}

function shrugOffStun(player) {
    player.hitstunUntil = 0;
    player.freezeUntil = 0;
}

export function ledgeDrop(scene, player) {
    if (!player.ledge || player.ledge.climbing) return;
    endLedge(scene, player);
    player.nextLedgeAt = scene.time.now + LEDGE.regrabMs;
}

export function ledgeClimb(scene, player) {
    const ledge = player.ledge;
    if (!ledge || ledge.climbing) return;
    putAwayLedgeHook(player);
    ledge.climbing = true;
    ledge.climbElapsed = 0;
    ledge.invincibleBefore = player.invincibleUntil ?? 0;
    player.invincibleUntil = scene.time.now + 60000;
    player.uninterruptible = true;
    shrugOffStun(player);
    player.body.checkCollision.none = true;
    playArm(scene, player, 'uni-ledgepull', ledge.toward);
}

function stepLedge(scene, player, opponent, input, dt) {
    const ledge = player.ledge;
    if (!ledge.platform.active || !ledge.platform.body?.enable || (!ledge.climbing && player.hitstun)) {
        endLedge(scene, player);
        player.nextLedgeAt = scene.time.now + LEDGE.regrabMs;
        return;
    }
    if (ledge.climbing) shrugOffStun(player);
    player.setVelocity(0, 0);
    if (ledge.hook && !ledge.climbing && stepLedgeHook(player, dt)) return;
    if (!ledge.climbing) {
        ledge.elapsed += dt;
        player.setPosition(ledge.hangX, ledge.hangY);
        const climbPress = input && CLIMB_BUTTONS.find(button => input[button + 'Pressed']);
        if (input?.downPressed) {
            consumePress(input, 'down');
            ledgeDrop(scene, player);
            return;
        } else if (climbPress) {
            consumePress(input, climbPress);
            ledgeClimb(scene, player);
        } else if (ledge.elapsed >= LEDGE.hangMs) {
            ledgeClimb(scene, player);
        }
        if (!ledge.climbing) return;
    }

    ledge.climbElapsed += dt;
    const t = Math.min(1, ledge.climbElapsed / LEDGE.climbMs);
    const standX = ledge.cornerX + ledge.toward * (player.body.width / 2 + 4);
    const standY = ledge.top - player.body.height / 2 - 1;
    const rise = Phaser.Math.Easing.Quadratic.Out(Math.min(1, t / 0.6));
    const across = Phaser.Math.Easing.Quadratic.InOut(Math.max(0, (t - 0.4) / 0.6));
    player.setPosition(
        Phaser.Math.Linear(ledge.hangX, standX, across),
        Phaser.Math.Linear(ledge.hangY, standY, rise)
    );
    if (t < 1) return;

    const toward = ledge.toward;
    const invincibleBefore = ledge.invincibleBefore;
    endLedge(scene, player, { keepProtection: true });
    startLedgeSlide(scene, player, toward, invincibleBefore);
}

function startLedgeSlide(scene, player, toward, invincibleBefore) {
    player.ledgeSlide = { toward, elapsed: 0, hit: false, invincibleBefore };
    player.lastDir = { x: toward, y: 0 };
    player.afterimage = true;
    player.willDecelerate = false;
    player.setVelocityX(toward * LEDGE.slideSpeed);
    scene.sound.play('lunge');
    showRegainFlash(scene, player);
}

function showRegainFlash(scene, player) {
    const flash = scene.add.rectangle(player.x, player.y, player.width, player.height, 0xffffff, LEDGE.flash.alpha)
        .setDepth((player.depth ?? 5) + 2);
    scene.objs?.add(flash);
    scene.tweens.add({
        targets: flash,
        scale: LEDGE.flash.scale,
        alpha: 0,
        duration: LEDGE.flash.ms,
        ease: 'Quad.Out',
        onUpdate: () => flash.setPosition(player.x, player.y),
        onComplete: () => flash.destroy()
    });
}

function stepLedgeSlide(scene, player, opponent, dt) {
    const slide = player.ledgeSlide;
    slide.elapsed += dt;
    shrugOffStun(player);
    if (slide.elapsed >= LEDGE.slideMs) {
        player.ledgeSlide = null;
        endProtection(scene, player, slide.invincibleBefore);
        player.willDecelerate = true;
        if (!player.heavyLaunch && !player.downslamFx) player.afterimage = false;
        return;
    }
    player.setVelocityX(slide.toward * LEDGE.slideSpeed);
    if (slide.hit || slide.blocked || !opponent?.active) return;
    const opponentBlocking = Boolean(opponent.blocking);
    slide.hit = strike(scene, player, opponent, {
        ...LEDGE.slideHit,
        range: LEDGE.slideRange,
        direction: { x: slide.toward, y: 0 },
        bypass: { ignoreCanAttack: true }
    });
    if (!slide.hit && opponentBlocking) slide.blocked = true;
}

export function updateUniversalMoves(scene, player, opponent, input) {
    if (!player?.active || !player.body) return;
    ensureArm(scene, player);
    const dt = frameDelta(scene, player);
    if (isGrounded(player)) player.ledgeUsed = false;
    stepHawkDrop(scene, player, dt);
    stepSmackArc(scene, player, dt);
    stepSmackWeapon(scene, player);
    if (player.smack) {
        stepSmack(scene, player, dt, input);
    } else if (input?.downPressed && canSmackDown(scene, player, opponent)) {
        smackDown(scene, player, opponent);
    } else if (input?.downPressed) {
        tryHawkGrab(scene, player, opponent, input);
    }

    if (player.ledge) stepLedge(scene, player, opponent, input, dt);
    if (player.ledgeSlide) stepLedgeSlide(scene, player, opponent, dt);

    let updateBlockArg;
    if (input) {
        updateBlockArg = Boolean(input.block);
    } else {
        updateBlockArg = Boolean(player.botWantsBlock);
    }
    updateBlock(scene, player, updateBlockArg, input);
    syncArm(player);
}
