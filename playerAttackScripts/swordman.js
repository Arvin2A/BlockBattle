// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { SIDE_ABILITY_POWER } from '../gameSettings.js';
import { isHitFrozen } from '../combat/freezeState.js';

function lightAttack(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.lightAttack(scene, attacker, victim, {
        animKey: 'swordatktilt', kb: 0.035, xMul, yMul,
        range: 150, freeze: 80, sfx: 'swosh', kbTime
    });
}

const neutralAbility = () => {};

const SHEATHE = {
    speedScale: 1.25,
    blockDrainScale: 2,
    deflectDamageScale: 1.2,
    pose: { texture: 'sheathe', frame: 15 },
    push: {
        comboHit: false,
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
        perfectBlockOnly: true,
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
            ability: true,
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
        api.strike(scene, player, victim, { ...QUICK_DRAW.slash, ability: true });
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
    comboHit: true,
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
        ability: true,
        windupPerfectBlock: true,
        power: SIDE_ABILITY_POWER,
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
        onHit: () => { attacker.hasHitSideAbility = true; }
    });
    api.clearQueuedStunTimers(scene, attacker, target);
    api.recoverAfterAttack(scene, attacker);
}
const LUNGE = { speed: 900, dashMs: 333, hideMs: 270, endSlowdown: 3, invincibleAfterMs: 150, attackLockAfterMs: 200 };
const LUNGE_WINDUP = { ms: 1000, pullPx: 28, ease: 'Quad.easeOut' };

function lungeWindup(api, scene, player, aim, release, windupMs = LUNGE_WINDUP.ms) {
    const facing = Math.sign(aim.x) || player.facingX || 1;
    const windup = { hitAt: player.lastHitAt, freezeUntil: scene.time.now + windupMs, startedAt: scene.time.now };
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
        const pull = LUNGE_WINDUP.pullPx * ease(Math.min(1, (scene.time.now - windup.startedAt) / windupMs));
        pose.dx = base.dx - aim.x * pull;
        pose.dy = base.dy - aim.y * pull;
        player.atk.setAngle(angle);
    });
    scene.time.delayedCall(windupMs, () => {
        if (player.lungeWindup !== windup) return;
        const cancelled = interrupted();
        stop();
        if (cancelled) return;
        if (player.sheathed) setSheathed(player, false);
        release();
    });
}

const QUICKSTEP = {
    vanishMs: 120,
    airLimit: 2,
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
    if (player.hitstun || player.freeze || player.isUsingSideAbility) return;
    if (now < (player.nextQuickstepTime ?? 0)) return;
    const inAir = !daggerGrounded(player);
    if (inAir && (player.quickstepAirUses ?? 0) >= QUICKSTEP.airLimit) return;
    if (inAir) player.quickstepAirUses = (player.quickstepAirUses ?? 0) + 1;
    const dir = quickstepDirection(scene, player);
    player.nextQuickstepTime = now + QUICKSTEP.cooldownMs;
    player.isUsingSideAbility = true;
    player.quickstepping = true;
    player.hasHitSideAbility = true;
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
        player.isUsingSideAbility = false;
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
        player.hasHitSideAbility = false;
        api.setAttackSprite(player, 'daggeratk');
        player.atk.setAngle(0);
        scene.sound.play('swosh');
        phase = 'dashing';
        elapsed = 0;
    };
    const tryHit = () => {
        if (player.hasHitSideAbility || !target?.active) return;
        if (Phaser.Math.Distance.Between(player.x, player.y, target.x, target.y) > QUICKSTEP.hitRange) return;
        player.hasHitSideAbility = true;
        const direction = { x: Math.sign(dashVelocity.x) || player.lastDir.x || 1, y: 0 };
        api.strike(scene, player, target, {
            ability: true,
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
        if (isHitFrozen(scene, player)) {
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
        ability: true,
        ...spec,
        power: SIDE_ABILITY_POWER,
        range: PLUNGE.range,
        bypass: { ignoreCanAttack: true },
        direction: { x: dir, y: 0 }
    });
}

const DAGGER_FLURRY = {
    riseSpeed: 850,
    riseKeep: 0.5,
    driftX: 120,
    ms: 360,
    stabs: 4,
    firstStabMs: 40,
    stabEveryMs: 70,
    range: 110,
    width: 130,
    wobbleDegrees: 20,
    endSlowdown: 2,
    slashScales: [1.1, 1.9],
    finisherSlashScale: 2.4,
    stab: {
        damage: 0.03,
        plankDamage: 0,
        hitstun: 250,
        hitstunGrowth: false,
        sound: 'swordslash1',
        noDeathRay: true,
        resetCombo: false
    },
    finisher: {
        damage: 0.07,
        plankDamage: 0.04,
        hitstun: 500,
        hitFreeze: 80,
        sound: 'finisher',
        noDeathRay: true,
        resetCombo: false
    },
    launch: { x: 250, y: 850 }
};

const DAGGER_DIVE = {
    hopSpeed: 450,
    windupMs: 90,
    groundWindupMs: 140,
    angleDegrees: 55,
    speed: 1300,
    maxMs: 450,
    reach: 60,
    hitbox: { width: 75, height: 120 },
    bounceBack: { x: 120, y: 420 },
    landingLagMs: 220,
    spike: {
        damage: 0.09,
        plankDamage: 0.05,
        hitstun: 450,
        hitFreeze: 100,
        sound: 'finisher',
        noDeathRay: true,
        resetCombo: false
    },
    spikeLaunch: { x: 150, y: 900 },
    landing: {
        radius: 110,
        height: 60,
        hit: {
            damage: 0.06,
            plankDamage: 0,
            hitstun: 600,
            hitstunGrowth: false,
            sound: 'swordslash1',
            noDeathRay: true,
            resetCombo: false
        },
        popUp: { x: 150, y: 700 }
    }
};

function daggerGrounded(player) {
    return player.body.blocked.down || player.body.touching.down;
}

function holdInPlace(foe) {
    foe.body.setAllowGravity(false);
    foe.setVelocity(0, 0);
    foe.willDecelerate = false;
}

function tryDaggerFlurry(api, scene, player, currentTime) {
    if (player.hitstun || player.freeze || player.daggerAbilityActive) return;
    if (currentTime < player.nextSideAbilityTime) return;
    if (player.daggerFlurrySpent && !daggerGrounded(player)) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const dirX = Math.sign(player.lastDir.x) || player.facingX || 1;
    const startedAt = scene.time.now;
    const { riseSpeed, riseKeep, driftX, ms, stabs, firstStabMs, stabEveryMs, range, width, wobbleDegrees } = DAGGER_FLURRY;
    player.daggerAbilityActive = true;
    player.daggerFlurrySpent = true;
    player.isUsingSideAbility = true;
    player.straightDash = true;
    player.lastDir = { x: dirX, y: 0 };
    player.body.setAllowGravity(false);
    api.setAttackSprite(player, 'daggeratk');
    player.atkAngleOverride = -90 * dirX;
    player.afterimage = true;
    scene.sound.play('lunge');
    const carried = new Set();
    let stabbed = 0;
    let finished = false;

    const stabTargets = () => api.getEnemies(scene, player).filter(foe => foe.active && !foe.eliminated &&
        api.attackIsElligible(player, foe, range, {
            ignoreCanAttack: true,
            direction: { x: 0, y: -1 },
            hitbox: { width },
            showHitbox: true
        }));

    const stab = index => {
        const last = index === stabs - 1;
        let wobble = wobbleDegrees;
        if (index % 2 === 1) wobble = -wobbleDegrees;
        player.atkAngleOverride = -90 * dirX + wobble * dirX;
        for (const foe of stabTargets()) {
            if (last) {
                const landed = api.landHit(scene, player, foe, {
                    ability: true,
                    ...DAGGER_FLURRY.finisher,
                    direction: { x: dirX * 0.3, y: -1 },
                    knockback: ({ kb, damageScale }) => ({
                        x: dirX * DAGGER_FLURRY.launch.x * kb * damageScale,
                        y: -DAGGER_FLURRY.launch.y * kb * damageScale
                    })
                });
                if (landed) {
                    carried.delete(foe);
                    releaseCarried(foe);
                    api.spawnSlashEffect(scene, foe, DAGGER_FLURRY.finisherSlashScale);
                }
                continue;
            }
            const landed = api.landHit(scene, player, foe, { ability: true, ...DAGGER_FLURRY.stab, direction: { x: 0, y: -1 } });
            if (!landed) continue;
            api.clearQueuedStunTimers(scene, player, foe);
            holdInPlace(foe);
            carried.add(foe);
            const slashScales = DAGGER_FLURRY.slashScales;
            api.spawnSlashEffect(scene, foe, slashScales[index % slashScales.length]);
        }
    };

    const update = () => {
        if (finished) return;
        if (!player.active || player.eliminated || player.hitstun) {
            finish();
            return;
        }
        const elapsed = scene.time.now - startedAt;
        if (elapsed >= ms) {
            finish();
            return;
        }
        const progress = elapsed / ms;
        const velocity = { x: dirX * driftX, y: -riseSpeed * (1 - riseKeep * progress) };
        player.setVelocity(velocity.x, velocity.y);
        for (const foe of carried) {
            if (!foe.active || foe.eliminated || !foe.hitstun) {
                carried.delete(foe);
                releaseCarried(foe);
                continue;
            }
            foe.setVelocity(velocity.x, velocity.y);
        }
        while (stabbed < stabs && elapsed >= firstStabMs + stabbed * stabEveryMs) {
            stab(stabbed);
            stabbed += 1;
        }
    };

    const removeUpdate = api.addSceneUpdateListener(scene, update);

    const finish = () => {
        if (finished) return;
        finished = true;
        removeUpdate();
        for (const foe of carried) releaseCarried(foe);
        carried.clear();
        player.body.setAllowGravity(true);
        player.daggerAbilityActive = false;
        player.straightDash = false;
        player.isUsingSideAbility = false;
        player.atkAngleOverride = null;
        player.afterimage = false;
        if (!player.hitstun && player.active) {
            player.setVelocity(player.body.velocity.x / DAGGER_FLURRY.endSlowdown, player.body.velocity.y / DAGGER_FLURRY.endSlowdown);
        }
        api.hideAttackSprite(player);
    };
}

function daggerDiveHitbox(player) {
    const halfWidth = DAGGER_DIVE.hitbox.width / 2;
    const top = player.body.top;
    const bottom = top + DAGGER_DIVE.hitbox.height;
    return [
        { x: player.x - halfWidth, y: top },
        { x: player.x + halfWidth, y: top },
        { x: player.x + halfWidth, y: bottom },
        { x: player.x - halfWidth, y: bottom }
    ];
}

function tryDaggerDive(api, scene, player, currentTime) {
    if (player.hitstun || player.freeze || player.daggerAbilityActive) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const dirX = Math.sign(player.lastDir.x) || player.facingX || 1;
    const radians = Phaser.Math.DegToRad(DAGGER_DIVE.angleDegrees);
    const aim = { x: dirX * Math.cos(radians), y: Math.sin(radians) };
    const fromGround = daggerGrounded(player);
    let windupMs = DAGGER_DIVE.windupMs;
    if (fromGround) windupMs = DAGGER_DIVE.groundWindupMs;
    player.daggerAbilityActive = true;
    player.isUsingSideAbility = true;
    player.straightDash = true;
    player.lastDir = { x: dirX, y: 0 };
    api.setAttackSprite(player, 'daggeratk');
    player.atkAngleOverride = dirX * DAGGER_DIVE.angleDegrees;
    scene.sound.play('swosh');
    if (fromGround) {
        player.setVelocity(0, -DAGGER_DIVE.hopSpeed);
    } else {
        player.body.setAllowGravity(false);
        player.setVelocity(0, 0);
    }
    const startedAt = scene.time.now;
    let phase = 'windup';
    let diveStartedAt = null;
    let finished = false;

    const spikeFoe = foe => api.landHit(scene, player, foe, {
        ability: true,
        ...DAGGER_DIVE.spike,
        direction: aim,
        knockback: ({ kb, damageScale }) => ({
            x: dirX * DAGGER_DIVE.spikeLaunch.x * kb * damageScale,
            y: DAGGER_DIVE.spikeLaunch.y * kb * damageScale
        })
    });

    const landingShock = () => {
        const { radius, height, hit, popUp } = DAGGER_DIVE.landing;
        let hitAny = false;
        for (const foe of api.getEnemies(scene, player)) {
            if (!foe.active || foe.eliminated || !foe.body) continue;
            if (Math.abs(foe.x - player.x) > radius || Math.abs(foe.body.bottom - player.body.bottom) > height) continue;
            const away = Math.sign(foe.x - player.x) || dirX;
            const landed = api.landHit(scene, player, foe, {
                ability: true,
                ...hit,
                direction: { x: away, y: -1 },
                knockback: () => ({ x: away * popUp.x, y: -popUp.y })
            });
            if (landed) hitAny = true;
        }
        api.spawnDirtBurst(scene, player.x, player.body.bottom, 16, 6, 10, 1.5);
        api.triggerScreenShake(scene, 4, 150);
        return hitAny;
    };

    const update = () => {
        if (finished) return;
        if (!player.active || player.eliminated || player.hitstun) {
            finish(false);
            return;
        }
        const now = scene.time.now;
        if (phase === 'windup') {
            if (now - startedAt < windupMs) {
                if (!fromGround) player.setVelocity(0, 0);
                return;
            }
            phase = 'dive';
            diveStartedAt = now;
            player.body.setAllowGravity(false);
            player.afterimage = true;
            api.startDashTrail(player, DAGGER_DIVE.maxMs);
            scene.sound.play('lunge');
        }
        player.setVelocity(aim.x * DAGGER_DIVE.speed, aim.y * DAGGER_DIVE.speed);
        const foe = api.getEnemies(scene, player).find(enemy => enemy.active && !enemy.eliminated &&
            !daggerGrounded(enemy) && api.attackIsElligible(player, enemy, DAGGER_DIVE.reach, {
                ignoreCanAttack: true,
                silent: true,
                showHitbox: true,
                solidPlatforms: true,
                shape: [daggerDiveHitbox(player)]
            }));
        if (foe) {
            const landed = spikeFoe(foe);
            finish(landed);
            if (landed && player.active) {
                player.setVelocity(-dirX * DAGGER_DIVE.bounceBack.x, -DAGGER_DIVE.bounceBack.y);
                api.spawnSlashEffect(scene, foe);
            }
            return;
        }
        if (daggerGrounded(player) && now - diveStartedAt > 30) {
            const hitAny = landingShock();
            finish(hitAny);
            return;
        }
        if (now - diveStartedAt >= DAGGER_DIVE.maxMs) finish(false);
    };

    const removeUpdate = api.addSceneUpdateListener(scene, update);

    const finish = landed => {
        if (finished) return;
        finished = true;
        removeUpdate();
        player.body.setAllowGravity(true);
        player.daggerAbilityActive = false;
        player.straightDash = false;
        player.isUsingSideAbility = false;
        player.atkAngleOverride = null;
        player.afterimage = false;
        api.hideAttackSprite(player);
        if (!player.active || player.hitstun) return;
        player.setVelocity(player.body.velocity.x / 3, player.body.velocity.y / 3);
        if (!landed && daggerGrounded(player)) {
            player.canAttack = false;
            player.nextAttackTime = Math.max(player.nextAttackTime ?? 0, scene.time.now + DAGGER_DIVE.landingLagMs);
            scene.time.delayedCall(DAGGER_DIVE.landingLagMs, () => {
                if (player.active && !player.isUsingSideAbility) player.canAttack = true;
            });
        }
    };
}

function wantsDiagonalQuickstep(scene, player) {
    const input = scene.playerInputs?.[player.slot];
    return Boolean(input && (input.ability || input.abilityPressed) && (input.up || input.down));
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
    if (!doubleTap || currentTime < player.nextSideAbilityTime) return;

    let dir;
    if (direction === 'left') {
        dir = -1;
    } else {
        dir = 1;
    }
    const sequence = (player.plungeSequence ?? 0) + 1;
    player.plungeSequence = sequence;
    player.lastDir = { x: dir, y: 0 };
    player.isUsingSideAbility = true;
    player.plunging = true;
    player.hasHitSideAbility = true;
    player.hasDamagedPlanksThisDash = false;
    player.afterimage = true;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const stillPlunging = () => player.plungeSequence === sequence && player.active && !player.hitstun;
    const finish = () => {
        if (player.plungeSequence !== sequence) return;
        player.isUsingSideAbility = false;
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
        damage: 0.045,
        plankDamage: 0,
        windupPerfectBlock: true,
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
        damage: 0.0675,
        plankDamage: 0,
        windupPerfectBlock: true,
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
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const dirX = Math.sign(player.lastDir.x) || player.facingX || 1;
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const aim = { x: dirX * Math.cos(LUNGE_COMBO.angle), y: dirY * Math.sin(LUNGE_COMBO.angle) };
    lungeWindup(api, scene, player, aim, () => startLungeCombo(api, scene, player, direction, dirX), LUNGE_WINDUP.ms / 2);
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
    player.isUsingSideAbility = true;
    player.straightDash = true;
    player.hasHitSideAbility = true;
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
        combo.landed = api.strike(scene, player, foe, { ability: true, ...spec, range: LUNGE_COMBO.range, bypass, direction: combo.aim, singleTarget: true });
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
        player.isUsingSideAbility = false;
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
                api.landHit(scene, player, carried, { ability: true, ...LUNGE_COMBO.second, direction: combo.aim });
                api.clearQueuedStunTimers(scene, player, carried);
            }
            scene.sound.play('lunge');
            scene.time.delayedCall(LUNGE_COMBO.dashMs, finish);
        });
    });
}
function updateLungeTurn(scene, player) {
    if (!player.lungeSide || player.lungeTurned || !player.isUsingSideAbility || player.hitstun) return;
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
    const lungecd = player.dirAbilityCooldown;

    if (player.hitstun || player.freeze || player.lungeWindup) return;
    if (currentTime < player.nextSideAbilityTime) return;

    if (currentTime - player.lastTap[direction] < dtapDelay || player.isBot) {
        let side;
        if (direction === 'left') {
            side = -1;
        } else {
            side = 1;
        }
        api.startSideAbilityCooldown(player, currentTime, lungecd);
        lungeWindup(api, scene, player, { x: side, y: 0 }, () => startSideLunge(api, scene, player, side, animKey));
    }
    player.lastTap[direction] = currentTime;
}

function startSideLunge(api, scene, player, side, animKey) {
    api.setAttackSprite(player, animKey);
    player.atk.y = player.y + player.lastDir.y * 50 + api.getAttackSpriteOffset(player).y;
    player.isUsingSideAbility = true;
    player.afterimage = true;
    player.hasHitSideAbility = false;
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
    const lungeEndsAt = scene.time.now + LUNGE.dashMs;
    player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, lungeEndsAt + LUNGE.invincibleAfterMs);
    player.attackLockedUntil = Math.max(player.attackLockedUntil ?? 0, lungeEndsAt + LUNGE.attackLockAfterMs);

    scene.sound.play('lunge');

    scene.time.delayedCall(LUNGE.dashMs, () => {
        player.isUsingSideAbility = false;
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
            block: { stunStartMs: 1100, stunFloorMs: 500, stunHalfLifeMs: 255, repelAfterMs: Infinity, counter: true, deflects: true, stopsSmashes: true, sound: 'longswordparry', cueTexture: 'longswordblock' }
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
        if (player.daggerFlurrySpent && !player.daggerAbilityActive && daggerGrounded(player)) player.daggerFlurrySpent = false;
        if (player.quickstepAirUses && !player.quickstepping && daggerGrounded(player)) player.quickstepAirUses = 0;
        updateSheathe(api, scene, player);
        updateLungeTurn(scene, player);
    },
    handleAttack: unlessSheathed((api, scene, attacker, victim) =>
        attack(api, scene, attacker, victim)),
    aerialVariants: ['LONGSWORD', 'DAGGER'],
    upAbilityVariants: ['DAGGER', 'LONGSWORD'],
    downAbilityVariants: ['DAGGER', 'LONGSWORD'],
    handleDirAbility: (api, scene, attacker, direction, currentTime, victim) => {
        if (attacker.variant === 'DAGGER') {
            if (direction === 'up') tryDaggerFlurry(api, scene, attacker, currentTime);
            else if (direction === 'down') tryDaggerDive(api, scene, attacker, currentTime);
            else tryPlunge(api, scene, attacker, direction, victim, currentTime);
            return;
        }
        if (attacker.drawing) return;
        const sequence = attacker.attackSequence;
        if (direction === 'up' || direction === 'down') tryLungeCombo(api, scene, attacker, direction, currentTime);
        else tryLunge(api, scene, attacker, direction, currentTime);
        if (attacker.sheathed && attacker.attackSequence !== sequence) setSheathed(attacker, false);
    },
    handleNeutralAbility: neutralAbility,
    variantNeutralAbilities: { LONGSWORD: sheathe, DAGGER: quickstep },
    handleDirAbilityAttack: (api, scene, attacker, victim) => {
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
        if (api.distanceBetween(attacker, victim) > 150 && !api.punishesBlockStun(attacker, victim)) return;
        if (attacker.variant !== 'DAGGER') lungePush(api, scene, attacker, victim, 'swordatkthird');
    },
    handleHorizantalLightAttack: unlessSheathed((api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0.6, 1, 600)),
    handleDownLightAttack: unlessSheathed((api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0, 2, 300)),
    handleUpLightAttack: unlessSheathed((api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0, 0.88, 300))
};