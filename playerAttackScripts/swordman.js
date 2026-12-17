// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { SIDE_SPECIAL_POWER } from '../gameSettings.js';
import { BLOCK } from '../combat/block.js';
import { startSmackArc, UPPERCUT_ARC } from '../combat/universalMoves.js';

function tilt(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.tiltAttack(scene, attacker, victim, {
        animKey: 'swordatktilt', kb: 0.035, xMul, yMul,
        range: 150, freeze: 80, sfx: 'swosh', kbTime
    });
}

const neutralSpecial = () => {};

const SHEATHE = {
    speedScale: 1.25,
    blockDrainScale: 2,
    deflectDamageScale: 1.2,
    pose: { texture: 'sheathe', frame: 15 },
    push: {
        range: 100,
        damage: 0.02,
        plankDamage: 0.01,
        hitstun: 300,
        hitstunGrowth: false,
        hitFreeze: 40,
        sound: 'light',
        knockback: { x: 320, y: 260, growth: false, scaleWithDamage: false },
        decelerateAfter: 400,
        noDeathRay: true
    }
};

const QUICK_DRAW = {
    sound: 'quickdraw',
    hitDelayMs: 70,
    recoveryScale: 2,
    parryRange: 260,
    slash: {
        range: 175,
        damage: 0.12,
        plankDamage: 0.15,
        hitstun: 675,
        hitFreeze: 160,
        victimShake: 5,
        sound: null,
        knockback: { x: 650, y: 300, yGrowth: false, onDown: 'popUp' },
        decelerateAfter: 1000,
        noDeathRay: true,
        unblockable: true,
        bypass: { ignoreCanAttack: true }
    }
};

function faceSideways(player) {
    const facing = player.lastDir.x || player.sheathFacing || 1;
    player.lastDir = { x: facing, y: 0 };
    player.sheathFacing = facing;
}

function setSheathed(player, sheathed, api = null) {
    player.sheathed = sheathed;
    if (sheathed) {
        player.moveSpeedScale = SHEATHE.speedScale;
    } else {
        player.moveSpeedScale = 1;
    }
    if (sheathed) {
        player.blockDrainScale = SHEATHE.blockDrainScale;
    } else {
        player.blockDrainScale = 1;
    }
    if (sheathed) {
        player.deflectDamageScale = SHEATHE.deflectDamageScale;
    } else {
        player.deflectDamageScale = 1;
    }
    player.sheathedPose = SHEATHE.pose;
    if (sheathed && api) {
        player.onBlockedHit = (scene, attacker) => parryDraw(api, scene, player, attacker);
    } else {
        player.onBlockedHit = null;
    }
}

function parryDraw(api, scene, player, attacker) {
    if (!player.sheathed || player.drawing) return;
    player.lastDir = { x: Math.sign((attacker?.x ?? player.x) - player.x) || player.sheathFacing || 1, y: 0 };
    player.sheathFacing = player.lastDir.x;
    setSheathed(player, false);
    player.combo = 0;
    player.blockPosePlayed = true;
    api.setAttackSprite(player, 'sheatheatk');
    scene.sound.play(QUICK_DRAW.sound);
    api.afterWindup(scene, player, QUICK_DRAW.hitDelayMs, () => {
        if (!player.active || !api.getEnemies(scene, player).includes(attacker)) return;
        api.strike(scene, player, attacker, {
            special: true,
            ...QUICK_DRAW.slash,
            range: QUICK_DRAW.parryRange,
            singleTarget: true,
            bypass: { ...QUICK_DRAW.slash.bypass, ignoreFacing: true }
        });
    });
}

function sheathe(api, scene, player, victim) {
    if (player.drawing || player.isAttacking || player.hitstun || player.freeze || player.blocking) return;
    if (player.sheathed) {
        quickDraw(api, scene, player, victim);
        return;
    }
    faceSideways(player);
    api.setAttackSprite(player, 'sheathe');
    api.pushAttack(scene, player, victim, null, SHEATHE.push);
    setSheathed(player, true, api);
}

function quickDraw(api, scene, player, victim) {
    if (player.drawing || player.isAttacking || player.hitstun || player.freeze) return;
    if (scene.time.now < (player.nextAttackTime ?? 0)) return;
    faceSideways(player);
    player.drawing = true;
    player.inputLocked = true;
    player.inputLockReleasableAt = Infinity;
    player.releaseInputLock = null;
    player.setVelocityX(0);
    setSheathed(player, false);
    player.combo = 0;
    api.setAttackSprite(player, 'sheatheatk');
    const sequence = player.attackSequence;
    const unlockAim = api.lockAimDuringWindup(player);
    let stopWatching = () => {};
    const release = () => {
        if (!player.drawing) return;
        unlockAim();
        stopWatching();
        player.drawing = false;
        player.inputLocked = false;
    };
    scene.sound.play(QUICK_DRAW.sound);
    api.afterWindup(scene, player, QUICK_DRAW.hitDelayMs, () => {
        if (!player.active || player.hitstun) return;
        api.strike(scene, player, victim, { ...QUICK_DRAW.slash, special: true });
    });
    player.nextAttackTime = scene.time.now + api.getAttackCooldown(player) * QUICK_DRAW.recoveryScale;
    stopWatching = api.addSceneUpdateListener(scene, () => {
        if (!player.active || player.hitstun || !player.isAttacking || player.attackSequence !== sequence) {
            release();
            return;
        }
        player.setVelocityX(0);
    });
}

function unlessSheathed(handler) {
    return (api, scene, attacker, victim, ...rest) => {
        if (attacker.sheathed) {
            return quickDraw(api, scene, attacker, victim);
        }
        return handler(api, scene, attacker, victim, ...rest);
    };
}

function updateSheathe(api, scene, player) {
    if (player.lastDir.x) player.sheathFacing = player.lastDir.x;
    if (player.sheathed && player.respawnFalling) setSheathed(player, false);
}

export function NeutralPoke() {
    
}

function attack(api, scene, attacker, victim) {
    let animKey;
    if (attacker.variant === 'DAGGER') {
        animKey = 'daggeratk';
    } else {
        animKey = 'swordatk';
    }
    if (animKey == 'daggeratk') {
        tryDaggerAttack(api, scene, attacker, victim, animKey, animKey);
    } else {
        // Second hit of the combo swings back with swordatksecond.
        let comboAnimKey;
        if (attacker.combo === 1) {
            comboAnimKey = 'swordatksecond';
        } else {
            comboAnimKey = animKey;
        }
        api.tryAttack(scene, attacker, victim, comboAnimKey, 'swordatkthird');
    }
}
const DAGGER_JAB = {
    range: 85,
    damage: 0.02,
    hitstun: 350,
    hitstunGrowth: false,
    stun: { target: 350, attacker: 200 },
    knockback: { x: 10, y: 100, growth: false, scaleWithDamage: false, lift: 0, delay: 50 },
    sound: 'light',
    resetCombo: false
};

function daggerattack(api, scene, attacker, target, animKey) {
    // DAGGER's jab: weaker and quicker than the standard one, and the combo runs to 6.
    if (!attacker.canAttack || attacker.hitstun) return;

    api.setAttackSprite(attacker, animKey);
    const hit = api.strike(scene, attacker, target, DAGGER_JAB);
    if (hit) {
        attacker.combo = (attacker.combo || 0) + 1;
    } else {
        attacker.combo = 0;
        scene.sound.play('miss');
    }
    if (attacker.combo >= 6) attacker.combo = 0;

    scene.time.delayedCall(50, () => {
        api.hideAttackSprite(attacker);
    });
    api.queueStunRelease(scene, attacker, target, 0, 350);
    return hit;
}
function tryDaggerAttack(api, scene, attacker, target, animKey, thirdAnimKey) {
    //handles some other stuff before calling either attack functions
    //such as checking if the attack is on cooldown, and whether to use the third attack or not
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun) return;
    if (api.tryAerial(scene, attacker, target, animKey)) return;

    if (attacker.combo >= 5) {
        //three more hits for dagger
        api.thirdAttack(scene, attacker, target, thirdAnimKey);
    } else if (api.aimsDown(attacker)) {
        api.spikeAttack(scene, attacker, target, animKey);
    } else {
        if (api.wantsPush(attacker)) {
            api.pushAttack(scene, attacker, target, animKey);
        } else {
            daggerattack(api, scene, attacker, target, animKey);
        }
    }
    attacker.nextAttackTime = scene.time.now + api.getAttackCooldown(attacker); // Attack cooldown
}
function lungePush(api, scene, attacker, target, animKey) {
    api.setAttackSprite(attacker, animKey);
    api.strike(scene, attacker, target, {
        special: true,
        power: SIDE_SPECIAL_POWER,
        range: 155,
        bypass: { ignoreCanAttack: true },
        damage: 0.30,
        hitstun: 300,
        hitFreeze: 50,
        plankDamage: 0,
        sound: 'swordslash1',
        knockback: { x: 250, y: 500 },
        decelerateAfter: 1000,
        //fix for lunge
        onHit: () => { attacker.hasHitSideSpecial = true; }
    });
    api.clearQueuedStunTimers(scene, attacker, target);
    api.recoverAfterAttack(scene, attacker);
}
const LUNGE = { speed: 900, dashMs: 333, hideMs: 270, endSlowdown: 3 };
const LUNGE_WINDUP = { ms: 650, pullPx: 28, ease: 'Quad.easeOut' };

function lungeWindup(api, scene, player, aim, release) {
    const facing = Math.sign(aim.x) || player.facingX || 1;
    const windup = { hitAt: player.lastHitAt, freezeUntil: scene.time.now + LUNGE_WINDUP.ms, startedAt: scene.time.now };
    player.lungeWindup = windup;
    player.blockDisabled = true;
    player.facingX = facing;
    player.lastDir = { ...aim };
    player.aimLock = { ...aim };
    api.setAttackSprite(player, 'swordatk');
    player.atk.stop();
    player.atk.setFrame(0);
    const angle = facing * Math.atan2(aim.y, Math.abs(aim.x)) * 180 / Math.PI;
    player.atkAngleOverride = angle;
    player.atk.setAngle(angle);
    const sequence = player.attackSequence;
    const pose = player.atkPose;
    const base = { dx: pose.dx, dy: pose.dy };
    const ease = Phaser.Tweens.Builders.GetEaseFunction(LUNGE_WINDUP.ease);
    player.freezeUntil = Math.max(player.freezeUntil ?? 0, windup.freezeUntil);
    const interrupted = () => !player.active || player.eliminated || player.hitstun ||
        player.lastHitAt !== windup.hitAt || player.attackSequence !== sequence ||
        player.ledge || player.grabbedBy;
    let removeWatch = null;
    const stop = () => {
        removeWatch?.();
        if (player.lungeWindup !== windup) return;
        player.lungeWindup = null;
        player.blockDisabled = false;
        if (player.freezeUntil === windup.freezeUntil) player.freezeUntil = scene.time.now - 1;
        if (player.attackSequence !== sequence) return;
        player.isAttacking = false;
        player.atkAngleOverride = null;
        player.aimLock = null;
        api.hideAttackSprite(player);
    };
    removeWatch = api.addSceneUpdateListener(scene, () => {
        if (player.lungeWindup !== windup || interrupted()) {
            stop();
            return;
        }
        const pull = LUNGE_WINDUP.pullPx * ease(Math.min(1, (scene.time.now - windup.startedAt) / LUNGE_WINDUP.ms));
        pose.dx = base.dx - aim.x * pull;
        pose.dy = base.dy - aim.y * pull;
        player.atk.setAngle(angle);
    });
    scene.time.delayedCall(LUNGE_WINDUP.ms, () => {
        if (player.lungeWindup !== windup) return;
        const cancelled = interrupted();
        stop();
        if (cancelled) return;
        if (player.sheathed) setSheathed(player, false);
        release();
    });
}

const QUICKSTEP = {
    vanishMs: 180,
    blinkDistance: 150,
    blinkStep: 10,
    blinkInset: 4,
    dashDistance: 100,
    dashSpeed: 1100,
    hitRange: 110,
    passPad: 10,
    cooldownMs: 600,
    damage: 0.075,
    smoke: [0x1e0f2d, 0x3b2a4d, 0x6d6280]
};

const PLUNGE = {
    stops: 5,
    speed: 900,
    dashMs: 50,
    pauseMs: 60,
    range: 110,
    hit: {
        damage: 0.05,
        plankDamage: 0,
        hitstun: 300,
        hitstunGrowth: false,
        stun: { target: 200, attacker: 0 },
        hitFreeze: 30,
        sound: 'light',
        knockback: { x: 220, y: 60, growth: false, scaleWithDamage: false },
        resetCombo: false,
        noDeathRay: true
    },
    finalHit: {
        damage: 0.10,
        plankDamage: 0,
        hitstun: 400,
        hitFreeze: 70,
        sound: 'swordslash1',
        knockback: { x: 400, y: 200 },
        decelerateAfter: 900
    }
};

function quickstepDirection(scene, player) {
    const input = scene.playerInputs?.[player.slot] ?? {};
    let xPart;
    if (input.right) {
        xPart = 1;
    } else {
        xPart = 0;
    }
    let xPart2;
    if (input.left) {
        xPart2 = 1;
    } else {
        xPart2 = 0;
    }
    const x = xPart - xPart2;
    let yPart;
    if (input.down) {
        yPart = 1;
    } else {
        yPart = 0;
    }
    let yPart2;
    if (input.up) {
        yPart2 = 1;
    } else {
        yPart2 = 0;
    }
    const y = yPart - yPart2;
    if (!x && !y) return { x: player.lastDir.x || player.sheathFacing || 1, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
}

function blocksBlink(scene, rect) {
    const solids = [scene.gameState.map.ground, ...(scene.planks?.getChildren() ?? [])]
        .filter(solid => solid?.active && solid.body?.enable);
    return solids.some(solid => Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(
        solid.body.left, solid.body.top, solid.body.width, solid.body.height)));
}

function blinkTarget(api, scene, player, dir) {
    const body = player.body;
    const offset = { x: body.center.x - player.x, y: body.center.y - player.y };
    let reached = { x: player.x, y: player.y };
    for (let travelled = QUICKSTEP.blinkStep; travelled <= QUICKSTEP.blinkDistance; travelled += QUICKSTEP.blinkStep) {
        const x = player.x + dir.x * travelled;
        const y = player.y + dir.y * travelled;
        const inset = QUICKSTEP.blinkInset;
        const rect = new Phaser.Geom.Rectangle(
            x + offset.x - body.width / 2 + inset, y + offset.y - body.height / 2 + inset,
            body.width - inset * 2, body.height - inset * 2);
        if (blocksBlink(scene, rect)) break;
        reached = { x, y };
    }
    return reached;
}

function puff(api, scene, x, y) {
    api.spawnDirtBurst(scene, x, y, 12, 4, 8, 1.6, QUICKSTEP.smoke, 220, 360);
}

function foePassedThrough(api, scene, player, from, to) {
    const path = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
    const pad = QUICKSTEP.passPad;
    return api.getEnemies(scene, player).find(foe => {
        const body = foe.body;
        if (!foe.active || foe.eliminated || !body?.enable) return false;
        const rect = new Phaser.Geom.Rectangle(body.x - pad, body.y - pad, body.width + pad * 2, body.height + pad * 2);
        return Phaser.Geom.Intersects.LineToRectangle(path, rect);
    }) ?? null;
}

function quickstep(api, scene, player) {
    const now = scene.time.now;
    if (player.hitstun || player.freeze || player.isUsingSideSpecial) return;
    if (now < (player.nextQuickstepTime ?? 0)) return;
    const dir = quickstepDirection(scene, player);
    player.nextQuickstepTime = now + QUICKSTEP.cooldownMs;
    player.isUsingSideSpecial = true;
    player.quickstepping = true;
    player.hasHitSideSpecial = true;
    player.clipThroughPlayers = true;
    player.inputLocked = true;
    player.inputLockReleasableAt = Infinity;
    player.releaseInputLock = null;
    player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, now + QUICKSTEP.vanishMs);
    player.setVelocity(0, 0);
    player.setAlpha(0);
    api.hideAttackSprite(player);
    puff(api, scene, player.x, player.y);
    scene.sound.play('teleport');

    let phase = 'vanished';
    let elapsed = 0;
    let dashVelocity = { x: 0, y: 0 };
    let target = null;
    let stopWatching = () => {};
    const finish = () => {
        stopWatching();
        player.setAlpha(1);
        player.isUsingSideSpecial = false;
        player.quickstepping = false;
        player.clipThroughPlayers = false;
        player.afterimage = false;
        player.inputLocked = false;
        player.setVelocity(dashVelocity.x / 3, dashVelocity.y / 3);
        scene.time.delayedCall(100, () => {
            if (!player.isAttacking || player.atk.texture.key === 'daggeratk') api.hideAttackSprite(player);
        });
    };
    const reappear = () => {
        const origin = { x: player.x, y: player.y };
        const spot = blinkTarget(api, scene, player, dir);
        player.body.reset(spot.x, spot.y);
        player.setAlpha(1);
        puff(api, scene, spot.x, spot.y);
        target = foePassedThrough(api, scene, player, origin, spot);
        if (!target) {
            finish();
            return;
        }
        const aim = { x: target.x - player.x, y: target.y - player.y };
        const length = Math.hypot(aim.x, aim.y) || 1;
        dashVelocity = { x: aim.x / length * QUICKSTEP.dashSpeed, y: aim.y / length * QUICKSTEP.dashSpeed };
        if (Math.abs(aim.x) > 1) player.lastDir = { x: Math.sign(aim.x), y: 0 };
        player.hitstunUntil = 0;
        player.freeze = false;
        player.canAttack = true;
        player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, scene.time.now + QUICKSTEP.dashDistance / QUICKSTEP.dashSpeed * 1000);
        player.afterimage = true;
        player.hasHitSideSpecial = false;
        api.setAttackSprite(player, 'daggeratk');
        player.atk.setAngle(0);
        scene.sound.play('swosh');
        phase = 'dashing';
        elapsed = 0;
    };
    const tryHit = () => {
        if (player.hasHitSideSpecial || !target?.active) return;
        if (Phaser.Math.Distance.Between(player.x, player.y, target.x, target.y) > QUICKSTEP.hitRange) return;
        player.hasHitSideSpecial = true;
        const direction = { x: Math.sign(dashVelocity.x) || player.lastDir.x || 1, y: 0 };
        api.strike(scene, player, target, {
            special: true,
            range: QUICKSTEP.hitRange,
            bypass: { ignoreCanAttack: true, ignoreFacing: true },
            direction,
            damage: QUICKSTEP.damage,
            hitstun: 300,
            hitFreeze: 50,
            plankDamage: 0,
            sound: 'swordslash1',
            knockback: { x: 125, y: 200 },
            decelerateAfter: 1000,
            singleTarget: true
        });
    };
    stopWatching = api.addSceneUpdateListener(scene, () => {
        if (!player.active || (phase === 'dashing' && player.hitstun)) {
            finish();
            return;
        }
        let delta;
        if (scene.hitFreezeUntil > scene.time.now) {
            delta = 0;
        } else {
            delta = scene.game.loop.delta;
        }
        elapsed += delta;
        if (phase === 'vanished') {
            player.setVelocity(0, 0);
            if (elapsed >= QUICKSTEP.vanishMs) reappear();
            return;
        }
        player.setVelocity(dashVelocity.x, dashVelocity.y);
        tryHit();
        if (elapsed >= QUICKSTEP.dashDistance / QUICKSTEP.dashSpeed * 1000) finish();
    });
}

function plungeStop(api, scene, player, victim, dir, stop) {
    const last = stop === PLUNGE.stops - 1;
    player.setVelocity(0, 0);
    api.setAttackSprite(player, 'daggeratk');
    player.atk.setAngle(0);
    let spec;
    if (last) {
        spec = PLUNGE.finalHit;
    } else {
        spec = PLUNGE.hit;
    }
    api.strike(scene, player, victim, {
        special: true,
        ...spec,
        power: SIDE_SPECIAL_POWER,
        range: PLUNGE.range,
        bypass: { ignoreCanAttack: true },
        direction: { x: dir, y: 0 }
    });
}

const DAGGER_DASH = { windupMs: 350, speed: 900 * 1.5, ms: 130 * 1.2 / 1.5, angle: Math.PI / 4, endSlowdown: 3 * 1.5, backReach: 160, forwardReach: 110, minDot: 0.7, invincibleStepMs: 50, afterInvincibleMs: 150 };
const DAGGER_SLASHES = {
    gapMs: 50,
    damages: [0.06, 0.06, 0.08],
    hit: {
        plankDamage: 0,
        hitstunGrowth: false,
        hitFreeze: 0,
        sound: 'swordslash1',
        noDeathRay: true,
        resetCombo: false
    },
    stunPerKB: 500,
    maxStunMs: 1000
};

function daggerSlashSpec(index, aim) {
    const holdMs = DAGGER_SLASHES.gapMs * 3;
    return {
        special: true,
        ...DAGGER_SLASHES.hit,
        damage: DAGGER_SLASHES.damages[index],
        hitstun: holdMs,
        stun: { target: holdMs, attacker: 0 },
        direction: aim
    };
}

function holdInPlace(foe) {
    foe.body.setAllowGravity(false);
    foe.setVelocity(0, 0);
    foe.willDecelerate = false;
}

function tryDaggerDash(api, scene, player, victim, direction, currentTime) {
    if (player.hitstun || player.freeze || player.daggerDashing) return;
    if (currentTime < player.nextSideSpecialTime) return;
    api.startSideSpecialCooldown(player, currentTime, player.dirSpecialCooldown);
    const dirX = player.lastDir.x || player.facingX || 1;
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const aim = { x: dirX * Math.cos(DAGGER_DASH.angle), y: dirY * Math.sin(DAGGER_DASH.angle) };
    player.daggerDashing = true;
    player.isUsingSideSpecial = true;
    player.straightDash = true;
    player.clipThroughPlayers = true;
    player.lastDir = { x: dirX, y: 0 };
    player.body.setAllowGravity(false);
    player.setVelocity(0, 0);
    player.atkAngleOverride = dirX * dirY * DAGGER_DASH.angle * 180 / Math.PI;
    scene.sound.play('swosh');

    let phase = 'windup';
    let pierced = null;
    let dartFrom = null;
    let finished = false;

    const update = () => {
        if (finished) return;
        if (!player.active) {
            finish();
            return;
        }
        const now = scene.time.now;
        player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, now + DAGGER_DASH.invincibleStepMs);
        if (phase !== 'dash') {
            player.setVelocity(0, 0);
            return;
        }
        player.setVelocity(aim.x * DAGGER_DASH.speed, aim.y * DAGGER_DASH.speed);
        if (pierced) return;
        pierced = api.getEnemies(scene, player).find(inPierceReach) ?? null;
    };

    const inPierceReach = foe => {
        let back = { x: -aim.x, y: -aim.y };
        if (dartFrom) {
            const travelled = { x: dartFrom.x - player.x, y: dartFrom.y - player.y };
            const length = Math.hypot(travelled.x, travelled.y);
            if (length > 1) back = { x: travelled.x / length, y: travelled.y / length };
        }
        const behind = { ignoreCanAttack: true, direction: back, minDot: DAGGER_DASH.minDot, silent: true, showHitbox: true };
        const ahead = { ignoreCanAttack: true, direction: { x: -back.x, y: -back.y }, minDot: DAGGER_DASH.minDot, silent: true, showHitbox: true };
        return api.attackIsElligible(player, foe, DAGGER_DASH.backReach, behind) || api.attackIsElligible(player, foe, DAGGER_DASH.forwardReach, ahead);
    };

    const slashThrough = () => {
        const foe = pierced;
        if (!foe || !foe.active || foe.eliminated || api.isInvincible(foe) || !inPierceReach(foe)) {
            finish();
            return;
        }
        finish();
        nextSlash(foe, 0);
    };

    const afterSlash = (foe, index) => {
        api.clearQueuedStunTimers(scene, player, foe);
        holdInPlace(foe);
        api.spawnSlashEffect(scene, foe);
        scene.sound.play('slash');
        if (index === DAGGER_SLASHES.damages.length - 1) {
            launchFinisher(foe);
            return;
        }
        scene.time.delayedCall(DAGGER_SLASHES.gapMs, () => nextSlash(foe, index + 1));
    };

    const nextSlash = (foe, index) => {
        if (!foe.active || foe.eliminated) return;
        const opener = index === 0;
        if (opener && !player.active) return;
        const spec = daggerSlashSpec(index, aim);
        if (!opener) spec.unblockable = true;
        const keptVelocity = { x: player.body.velocity.x, y: player.body.velocity.y };
        const keptDecelerate = player.willDecelerate;
        const landed = api.landHit(scene, player, foe, spec);
        if (player.active) {
            player.setVelocity(keptVelocity.x, keptVelocity.y);
            player.willDecelerate = keptDecelerate;
        }
        if (opener && !landed) return;
        afterSlash(foe, index);
    };

    const launchFinisher = foe => {
        const facing = Math.sign(aim.x) || player.facingX || 1;
        const stunMs = Math.min(DAGGER_SLASHES.maxStunMs, DAGGER_SLASHES.stunPerKB * (foe.KBmultiplier ?? 1));
        foe.hitstunUntil = Math.max(foe.hitstunUntil ?? 0, scene.time.now + DAGGER_SLASHES.hit.hitFreeze + stunMs);
        scene.time.delayedCall(DAGGER_SLASHES.hit.hitFreeze, () => {
            if (!foe.active || foe.eliminated) return;
            foe.freezeUntil = scene.time.now - 1;
            startSmackArc(scene, foe, facing, UPPERCUT_ARC);
        });
    };

    const removeUpdate = api.addSceneUpdateListener(scene, update);

    const finish = () => {
        if (finished) return;
        finished = true;
        removeUpdate();
        player.body.setAllowGravity(true);
        player.daggerDashing = false;
        player.straightDash = false;
        player.clipThroughPlayers = false;
        player.atkAngleOverride = null;
        player.isUsingSideSpecial = false;
        player.afterimage = false;
        player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, scene.time.now + DAGGER_DASH.afterInvincibleMs);
        if (!player.hitstun) {
            player.setVelocity(player.body.velocity.x / DAGGER_DASH.endSlowdown, player.body.velocity.y / DAGGER_DASH.endSlowdown);
            if (player.body.velocity.y < 0) player.setVelocityY(player.body.velocity.y / 2);
        }
        api.hideAttackSprite(player);
    };

    scene.time.delayedCall(DAGGER_DASH.windupMs, () => {
        if (finished) return;
        phase = 'dash';
        dartFrom = { x: player.x, y: player.y };
        player.afterimage = true;
        api.startDashTrail(player, DAGGER_DASH.ms);
        api.setAttackSprite(player, 'daggeratk');
        player.atk.setAngle(player.atkAngleOverride);
        scene.sound.play('lunge');
        scene.time.delayedCall(DAGGER_DASH.ms, () => {
            if (phase === 'dash') slashThrough();
        });
    });
}

function wantsDiagonalQuickstep(scene, player) {
    const input = scene.playerInputs?.[player.slot];
    return Boolean(input && (input.special || input.specialPressed) && (input.up || input.down));
}

function tryPlunge(api, scene, player, direction, victim, currentTime) {
    if (wantsDiagonalQuickstep(scene, player)) {
        quickstep(api, scene, player);
        return;
    }
    const dtapDelay = 250;
    if (player.hitstun || player.freeze) return;
    if (direction !== 'left' && direction !== 'right') return;
    const doubleTap = currentTime - player.lastTap[direction] < dtapDelay || player.isBot;
    player.lastTap[direction] = currentTime;
    if (!doubleTap || currentTime < player.nextSideSpecialTime) return;

    let dir;
    if (direction === 'left') {
        dir = -1;
    } else {
        dir = 1;
    }
    const sequence = (player.plungeSequence ?? 0) + 1;
    player.plungeSequence = sequence;
    player.lastDir = { x: dir, y: 0 };
    player.isUsingSideSpecial = true;
    player.plunging = true;
    player.hasHitSideSpecial = true;
    player.hasDamagedPlanksThisDash = false;
    player.afterimage = true;
    api.startSideSpecialCooldown(player, currentTime, player.dirSpecialCooldown);
    const stillPlunging = () => player.plungeSequence === sequence && player.active && !player.hitstun;
    const finish = () => {
        if (player.plungeSequence !== sequence) return;
        player.isUsingSideSpecial = false;
        player.plunging = false;
        player.afterimage = false;
        api.hideAttackSprite(player);
    };
    const dash = stop => {
        if (!stillPlunging()) {
            finish();
            return;
        }
        player.setVelocity(dir * PLUNGE.speed, 0);
        scene.sound.play('swosh', { volume: 0.6 });
        scene.time.delayedCall(PLUNGE.dashMs, () => {
            if (!stillPlunging()) {
                finish();
                return;
            }
            plungeStop(api, scene, player, victim, dir, stop);
            if (stop === PLUNGE.stops - 1) {
                scene.time.delayedCall(PLUNGE.pauseMs, finish);
                return;
            }
            scene.time.delayedCall(PLUNGE.pauseMs, () => dash(stop + 1));
        });
    };
    dash(0);
}
const LUNGE_SHIELD_COST = 0.15 / BLOCK.specialCostScale;

const LUNGE_COMBO = {
    speed: 650,
    dashMs: 150,
    firstDash: { ms: 150 * 1.5, speed: 650 * 1.5 },
    pauseMs: 90,
    angle: Math.PI / 4,
    endSlowdown: 3,
    range: 140,
    minDot: 0.3,
    carryDistance: 70,
    carryHoldMs: 150,
    landedAttackLockMs: 400,
    first: {
        damage: 0.12 * 0.9,
        plankDamage: 0,
        shieldCost: LUNGE_SHIELD_COST,
        hitstun: 350,
        hitstunGrowth: false,
        stun: { target: 300, attacker: 0 },
        hitFreeze: 40,
        sound: 'swordslash1',
        knockback: { x: 150, y: 120, growth: false, scaleWithDamage: false },
        resetCombo: false,
        noDeathRay: true
    },
    second: {
        damage: 0.18 * 0.9,
        plankDamage: 0,
        shieldCost: LUNGE_SHIELD_COST,
        hitstun: 300,
        hitFreeze: 50,
        sound: 'swordslash1',
        knockback: { x: 250, y: 500 },
        decelerateAfter: 1000,
        resetCombo: false
    }
};

function heldSide(scene, player, fallback) {
    const input = scene.playerInputs?.[player.slot] ?? {};
    let xPart3;
    if (input.right) {
        xPart3 = 1;
    } else {
        xPart3 = 0;
    }
    let xPart4;
    if (input.left) {
        xPart4 = 1;
    } else {
        xPart4 = 0;
    }
    const x = xPart3 - xPart4;
    return { x: x || Math.sign(fallback.x) || player.facingX || 1, y: 0 };
}

function carryInFront(scene, player, foe, aim) {
    foe.body.setAllowGravity(false);
    foe.setVelocity(0, 0);
    foe.setPosition(player.x + aim.x * LUNGE_COMBO.carryDistance, player.y + aim.y * LUNGE_COMBO.carryDistance);
    foe.hitstunUntil = Math.max(foe.hitstunUntil ?? 0, scene.time.now + LUNGE_COMBO.carryHoldMs);
    foe.willDecelerate = false;
}

function releaseCarried(foe) {
    if (foe?.body) foe.body.setAllowGravity(true);
}

function tryLungeCombo(api, scene, player, direction, currentTime) {
    if (player.hitstun || player.freeze || player.lungeCombo || player.lungeWindup) return;
    if (currentTime < player.nextSideSpecialTime) return;
    api.startSideSpecialCooldown(player, currentTime, player.dirSpecialCooldown);
    const dirX = Math.sign(player.lastDir.x) || player.facingX || 1;
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const aim = { x: dirX * Math.cos(LUNGE_COMBO.angle), y: dirY * Math.sin(LUNGE_COMBO.angle) };
    lungeWindup(api, scene, player, aim, () => startLungeCombo(api, scene, player, direction, dirX));
}

function startLungeCombo(api, scene, player, direction, dirX) {
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const combo = { aim: { x: dirX * Math.cos(LUNGE_COMBO.angle), y: dirY * Math.sin(LUNGE_COMBO.angle) }, dash: 0, landed: false, moving: true };
    player.lungeCombo = combo;
    player.isUsingSideSpecial = true;
    player.straightDash = true;
    player.hasHitSideSpecial = true;
    player.afterimage = true;
    api.startDashTrail(player, LUNGE_COMBO.firstDash.ms + LUNGE_COMBO.pauseMs + LUNGE_COMBO.dashMs);
    player.body.setAllowGravity(false);
    scene.sound.play('lunge');

    const pose = () => {
        player.lastDir = { ...combo.aim };
        player.aimLock = { ...combo.aim };
        api.setAttackSprite(player, 'swordatk');
        const facing = Math.sign(combo.aim.x) || player.facingX || 1;
        const angle = Math.atan2(combo.aim.y, Math.abs(combo.aim.x)) * 180 / Math.PI;
        player.atkAngleOverride = facing * angle;
        player.atk.setAngle(player.atkAngleOverride);
    };
    pose();

    const update = () => {
        if (finished) return;
        if (!player.active || player.hitstun) {
            finish();
            return;
        }
        player.atk.setVisible(true);
        if (!combo.moving) {
            player.setVelocity(0, 0);
            if (combo.carried?.active) carryInFront(scene, player, combo.carried, combo.aim);
            return;
        }
        let speed = LUNGE_COMBO.speed;
        if (combo.dash === 0) speed = LUNGE_COMBO.firstDash.speed;
        player.setVelocity(combo.aim.x * speed, combo.aim.y * speed);
        if (combo.carried) {
            if (!combo.carried.active || combo.carried.eliminated) {
                releaseCarried(combo.carried);
                combo.carried = null;
            } else {
                carryInFront(scene, player, combo.carried, combo.aim);
            }
        }
        if (combo.landed || combo.blockedThisDash) return;
        const bypass = { ignoreCanAttack: true, allowTargetBelow: true, direction: combo.aim, minDot: LUNGE_COMBO.minDot };
        const foe = api.getEnemies(scene, player).find(enemy =>
            api.attackIsElligible(player, enemy, LUNGE_COMBO.range, { ...bypass, silent: true, showHitbox: true }));
        if (!foe) return;
        let spec;
        if (combo.dash === 0) {
            spec = LUNGE_COMBO.first;
        } else {
            spec = LUNGE_COMBO.second;
        }
        const foeBlocking = Boolean(foe.blocking);
        combo.landed = api.strike(scene, player, foe, { special: true, ...spec, range: LUNGE_COMBO.range, bypass, direction: combo.aim, singleTarget: true });
        if (!combo.landed && foeBlocking) combo.blockedThisDash = true;
        if (combo.landed) api.clearQueuedStunTimers(scene, player, foe);
        if (combo.landed) combo.hitSomeone = true;
        if (combo.landed && combo.dash === 0) {
            combo.carried = foe;
            carryInFront(scene, player, foe, combo.aim);
        }
    };
    const removeUpdate = api.addSceneUpdateListener(scene, update);

    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        removeUpdate();
        player.body.setAllowGravity(true);
        releaseCarried(combo.carried);
        combo.carried = null;
        if (player.lungeCombo === combo) player.lungeCombo = null;
        player.straightDash = false;
        player.atkAngleOverride = null;
        player.aimLock = null;
        player.lastDir = { x: Math.sign(combo.aim.x) || player.facingX || 1, y: 0 };
        player.isUsingSideSpecial = false;
        player.afterimage = false;
        if (!player.hitstun) {
            player.setVelocity(player.body.velocity.x / LUNGE_COMBO.endSlowdown, player.body.velocity.y / LUNGE_COMBO.endSlowdown);
        }
        if (combo.hitSomeone) {
            player.attackLockedUntil = Math.max(player.attackLockedUntil ?? 0, scene.time.now + LUNGE_COMBO.landedAttackLockMs);
        }
        api.hideAttackSprite(player);
    };

    scene.time.delayedCall(LUNGE_COMBO.firstDash.ms, () => {
        if (finished) return;
        if (!combo.hitSomeone) {
            finish();
            return;
        }
        combo.moving = false;
        scene.time.delayedCall(LUNGE_COMBO.pauseMs, () => {
            if (finished) return;
            combo.aim = heldSide(scene, player, combo.aim);
            combo.dash = 1;
            combo.landed = false;
            combo.blockedThisDash = false;
            combo.moving = true;
            pose();
            const carried = combo.carried;
            if (carried?.active && !carried.eliminated) {
                carryInFront(scene, player, carried, combo.aim);
                releaseCarried(carried);
                combo.carried = null;
                combo.landed = true;
                api.landHit(scene, player, carried, { special: true, ...LUNGE_COMBO.second, direction: combo.aim });
                api.clearQueuedStunTimers(scene, player, carried);
            }
            scene.sound.play('lunge');
            scene.time.delayedCall(LUNGE_COMBO.dashMs, finish);
        });
    });
}
function updateLungeTurn(scene, player) {
    if (!player.lungeSide || player.lungeTurned || !player.isUsingSideSpecial || player.hitstun) return;
    const input = scene.playerInputs?.[player.slot] ?? {};
    let backwards;
    if (player.lungeSide < 0) {
        backwards = input.right;
    } else {
        backwards = input.left;
    }
    if (!backwards) return;
    player.lungeTurned = true;
    player.lungeSide = -player.lungeSide;
    player.lastDir = { x: player.lungeSide, y: player.lastDir.y };
    player.facingX = player.lungeSide;
    player.setVelocityX(player.lungeSide * LUNGE.speed);
}
function tryLunge(api, scene, player, direction, currentTime, animKey = 'swordatk') {
    //LUNGE: exclusive for the swordsman, this is performed by double tapping left or right
    // It launches the player forward in the direction they are lunging in
    //Why do this? Using arrow keys and right shift is harder than using WASD and E, back when swordman and axeman's player was hardcoded.
    //Basically it balances out the controls.
    const dtapDelay = 250;
    const lungecd = player.dirSpecialCooldown;

    if (player.hitstun || player.freeze || player.lungeWindup) return;
    if (currentTime < player.nextSideSpecialTime) return;

    if (currentTime - player.lastTap[direction] < dtapDelay || player.isBot) {
        let side;
        if (direction === 'left') {
            side = -1;
        } else {
            side = 1;
        }
        api.startSideSpecialCooldown(player, currentTime, lungecd);
        lungeWindup(api, scene, player, { x: side, y: 0 }, () => startSideLunge(api, scene, player, side, animKey));
    }
    player.lastTap[direction] = currentTime;
}

function startSideLunge(api, scene, player, side, animKey) {
    api.setAttackSprite(player, animKey);
    player.atk.y = player.y + player.lastDir.y * 50 + api.getAttackSpriteOffset(player).y;
    player.isUsingSideSpecial = true;
    player.afterimage = true;
    player.hasHitSideSpecial = false;
    player.hasDamagedPlanksThisDash = false;

    if (player.lastDir.y < 0) {
        player.atk.setAngle(90);
    } else if (player.lastDir.y > 0) {
        player.atk.setAngle(-90);
    } else {
        player.atk.setAngle(0);
    }
    player.setVelocityX(side * LUNGE.speed);
    player.lungeSide = side;
    player.lungeTurned = false;
    player.clipThroughPlayers = true;

    scene.sound.play('lunge');

    scene.time.delayedCall(LUNGE.dashMs, () => {
        player.isUsingSideSpecial = false;
        player.afterimage = false;
        player.clipThroughPlayers = false;
        if (!player.hitstun) player.setVelocityX(player.body.velocity.x / LUNGE.endSlowdown);
        player.lungeSide = 0;
    });

    scene.time.delayedCall(LUNGE.hideMs, () => {
        api.hideAttackSprite(player);
    });
}

export default {
    pushKeepsCombo: true,
    spikeAnimation: attacker => {
        if (attacker.variant === 'DAGGER') {
            return 'daggeratk';
        }
        return 'swordatk';
    },
    variantDemoAnimations: {
        LONGSWORD: ['swordatk', 'swordatksecond', 'swordatkthird', 'swordatktilt', 'sheathe', 'sheatheatk'],
        DAGGER: ['daggeratk', 'swordatktilt']
    },
    variantDemoIdle: { LONGSWORD: 'swordatk' },
    attackBusy: player => Boolean(player.lungeWindup),
    armColor: 0x1e0f2d,
    impact: { style: 'sharp' },
    hitSounds: {
        light: ['swordslash1', 'swordslash2'],
        finisher: 'swordthirdhitsfx',
        // The sword's finisher swing makes its sound even when it whiffs.
        finisherMiss: 'swordthirdhitsfx'
    },
    variantStats: {
        DAGGER: { attackCooldown: 100, armColor: 0x222222 },
        LONGSWORD: {
            block: { stunStartMs: 1100, stunFloorMs: 500, costScale: 1.5, regrowScale: 1.5, counter: true, deflects: true, fullyNegates: true, sound: 'longswordparry', cueTexture: 'longswordblock' }
        }
    },
    // Nudges the attack sprite: x along the facing direction, y down the screen.
    variantAttackSpriteOffsets: { LONGSWORD: { x: 0, y: 8 } },
    rightFacingAttackSprites: ['sheathe', 'sheatheatk'],
    textureAttackSpriteOffsets: {
        sheathe: { x: -37.5, y: 8.8 },
        sheatheatk: { x: -37.5, y: 8.8 }
    },
    textureAttackSpriteScales: { sheathe: 2 / 3, sheatheatk: 2 / 3 },
    update: (api, scene, player) => {
        updateSheathe(api, scene, player);
        updateLungeTurn(scene, player);
    },
    handleAttack: unlessSheathed((api, scene, attacker, victim) =>
        attack(api, scene, attacker, victim)),
    aerialVariants: ['LONGSWORD', 'DAGGER'],
    upSpecialVariants: ['DAGGER', 'LONGSWORD'],
    downSpecialVariants: ['DAGGER', 'LONGSWORD'],
    handleDirSpecial: (api, scene, attacker, direction, currentTime, victim) => {
        if (attacker.variant === 'DAGGER') {
            if (direction === 'up' || direction === 'down') tryDaggerDash(api, scene, attacker, victim, direction, currentTime);
            else tryPlunge(api, scene, attacker, direction, victim, currentTime);
            return;
        }
        if (attacker.drawing) return;
        const sequence = attacker.attackSequence;
        if (direction === 'up' || direction === 'down') tryLungeCombo(api, scene, attacker, direction, currentTime);
        else tryLunge(api, scene, attacker, direction, currentTime);
        if (attacker.sheathed && attacker.attackSequence !== sequence) setSheathed(attacker, false);
    },
    handleNeutralSpecial: neutralSpecial,
    variantNeutralSpecials: { LONGSWORD: sheathe, DAGGER: quickstep },
    handleDirSpecialAttack: (api, scene, attacker, victim) => {
        // Dashing through a plank damages it once per dash, near the victim or not.
        let dashPlankDamage;
        if (attacker.variant === 'DAGGER') {
            dashPlankDamage = 0.15;
        } else {
            dashPlankDamage = 0.30;
        }
        if (!attacker.hasDamagedPlanksThisDash) {
            attacker.hasDamagedPlanksThisDash =
                api.damagePlanksInAttack(attacker, dashPlankDamage * api.getAttackDamageScale(attacker));
        }
        if (api.distanceBetween(attacker, victim) > 150) return;
        if (attacker.variant !== 'DAGGER') lungePush(api, scene, attacker, victim, 'swordatkthird');
    },
    handleHorizantalTilt: unlessSheathed((api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0.6, 1, 600)),
    handleDownTilt: unlessSheathed((api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0, 2, 300)),
    handleUpTilt: unlessSheathed((api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0, 0.88, 300))
};