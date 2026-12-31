// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { grindExplosion, grindTick, setGrindFloat, ALWAYS_ON_GRINDERS, interruptGrinder, grinderCanResume, holdGrinderInPlace } from '../combat/grinder.js';
import { MIN_ABILITY_COOLDOWN_MS, SIDE_ABILITY_POWER } from '../gameSettings.js';
import { isGrounded, pinTarget, slamImpact } from '../combat/pin.js';
import { addSceneUpdateListener } from '../combat/effects.js';
import { applySkin } from '../combat/skins.js';
import { jitterVictim } from '../combat/knockback.js';
import { startTumble } from '../combat/hitPose.js';
import { smackAftermath } from '../combat/universalMoves.js';
import { getAttackSpriteScale } from '../combat/attackSprite.js';
import { makeGrassMalevolent, ownGrassNear, getGrassPlatform, hasOwnGrassNear, plantGrass, grassCutsThisStock } from '../combat/grass.js';
import { queueGrassClipping } from '../combat/grassClippings.js';
import { getMapPlatforms } from '../attacks.js';
import { isHitFrozen } from '../combat/freezeState.js';

function lightAttack(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.lightAttack(scene, attacker, victim, {
        animKey: 'scytheatktilt', kb: 0.035, xMul, yMul,
        range: 150, freeze: 80, sfx: 'swosh', kbTime
    });
}

const SLAM_FINISHER = {
    hitFreeze: 0,
    knockback: { x: 600, y: 600, onDown: 'popUp' }
};
const LANDSCAPER_SWING = {
    reach: 135, comboLength: 4, attackCooldown: 550, swingSpeedScale: 0.35,
    slashScale: 1.5 * 1.3, soundRate: { min: 0.72, max: 0.88 }, step: { distance: 20, ms: 140 }
};

function landscaperHit(api, overrides = {}) {
    return { range: LANDSCAPER_SWING.reach, ...overrides, onHit: (hitScene, victim) => api.spawnSlashEffect(hitScene, victim, LANDSCAPER_SWING.slashScale) };
}

function landscaperSwingFeel(api, scene, attacker, { withSound, carry }) {
    const { soundRate, step } = LANDSCAPER_SWING;
    if (withSound) scene.sound.play('slash', { rate: Phaser.Math.FloatBetween(soundRate.min, soundRate.max) });
    const facing = attacker.facingX || 1;
    const now = scene.time.now;
    const { body } = attacker;
    const foes = api.getEnemies(scene, attacker).filter(foe => foe.active && foe.body);
    let carried;
    if (carry) {
        carried = foes.filter(foe => foe.lastHitAt === now);
    } else {
        carried = [];
    }
    let lead;
    if (facing > 0) {
        lead = body.right;
    } else {
        lead = body.left;
    }
    const blockingGap = foes
        .filter(foe => !carried.includes(foe) && foe.body.bottom > body.top && foe.body.top < body.bottom)
        .map(foe => {
            if (facing > 0) {
                return foe.body.left - lead;
            }
            return lead - foe.body.right;
        })
        .filter(gap => gap >= 0)
        .reduce((nearest, gap) => Math.min(nearest, gap), Infinity);
    const distance = Math.min(step.distance, blockingGap);
    if (distance <= 0) return;
    [attacker, ...carried].forEach(fighter => scene.tweens.add({
        targets: fighter,
        x: fighter.x + facing * distance,
        duration: step.ms,
        ease: 'Sine.easeOut'
    }));
}

function tryAttack2(api, scene, attacker, target, animKey, thirdAnimKey) {
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun) return;
    if (api.tryAerial(scene, attacker, target, animKey)) return;

    if (attacker.combo >= LANDSCAPER_SWING.comboLength - 1) {
        api.thirdAttack(scene, attacker, target, thirdAnimKey, landscaperHit(api, SLAM_FINISHER));
        landscaperSwingFeel(api, scene, attacker, { withSound: true, carry: false });
    } else if (api.aimsDown(attacker)) {
        api.spikeAttack(scene, attacker, target, animKey);
    } else if (api.wantsPush(attacker)) {
        api.pushAttack(scene, attacker, target, animKey, landscaperHit(api));
        landscaperSwingFeel(api, scene, attacker, { withSound: false, carry: true });
    } else {
        api.attack(scene, attacker, target, animKey, landscaperHit(api));
        landscaperSwingFeel(api, scene, attacker, { withSound: true, carry: true });
    }
    const cooldown = api.getAttackCooldown(attacker);
    api.slowWhileAttacking(scene, attacker, LANDSCAPER_SWING.swingSpeedScale, cooldown);
    attacker.nextAttackTime = scene.time.now + cooldown;
}
const GRASS_CUT_RESISTANCE = { perCut: 0.005, max: 0.5 };

const SLAM = {
    radius: 75,
    sweep: 110 * Math.PI / 180,
    swingMs: 150,
    scale: 2.5,
    range: 150,
    damage: 0.20,
    groundPinMs: 500,
    airPinMs: 1000,
    crashSpeed: 2200,
    crashTimeoutMs: 1500,
    recoveryMs: 350,
    hop: { x: 350, y: 380 }
};

function placeScythe(scythe, player, angle, facing) {
    scythe.setPosition(
        player.x + Math.sin(angle) * SLAM.radius * facing,
        player.y - Math.cos(angle) * SLAM.radius
    );
    scythe.setRotation(angle * facing);
}

function fadeScythe(scene, scythe, follow = null) {
    if (!scythe.active) return;
    let removeFollow;
    if (follow) {
        removeFollow = addSceneUpdateListener(scene, () => {
        if (scythe.active) follow();
    });
    } else {
        removeFollow = () => {};
    }
    scene.tweens.add({
        targets: scythe,
        alpha: 0,
        duration: 250,
        onComplete: () => {
            removeFollow();
            scythe.destroy();
        }
    });
}

const SCYTHE_VAULT = { tip: { x: 42.5, y: -30 }, pushScale: 0.7, maxSpeed: 800, pad: 8 };

function scytheTip(scythe, facing) {
    const cos = Math.cos(scythe.rotation);
    const sin = Math.sin(scythe.rotation);
    const x = SCYTHE_VAULT.tip.x * facing;
    const y = SCYTHE_VAULT.tip.y;
    return { x: scythe.x + x * cos - y * sin, y: scythe.y + x * sin + y * cos };
}

function tipInPlatform(scene, tip) {
    const pad = SCYTHE_VAULT.pad;
    return getMapPlatforms(scene).some(platform => {
        const body = platform.body;
        if (!platform.active || !body?.enable) return false;
        return tip.x >= body.left && tip.x <= body.right && tip.y >= body.top - pad && tip.y <= body.bottom + pad;
    });
}

function tipSweptIntoPlatform(scene, player, from, to) {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SCYTHE_VAULT.pad));
    for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const point = { x: player.x + from.x + (to.x - from.x) * t, y: player.y + from.y + (to.y - from.y) * t };
        if (tipInPlatform(scene, point)) return true;
    }
    return false;
}

function scytheVault(scene, player, scythe, facing) {
    const vault = { planted: false, launch: null };
    let previous = null;
    vault.step = () => {
        const tip = scytheTip(scythe, facing);
        const offset = { x: tip.x - player.x, y: tip.y - player.y };
        if (previous && !vault.planted && !isGrounded(player) && tipSweptIntoPlatform(scene, player, previous, offset)) {
            vault.planted = true;
            scene.sound.play('slamimpact');
        }
        if (vault.planted && previous) {
            const seconds = Math.max(scene.game.loop.delta, 1) / 1000;
            let x = -(offset.x - previous.x) / seconds * SCYTHE_VAULT.pushScale;
            let y = -(offset.y - previous.y) / seconds * SCYTHE_VAULT.pushScale;
            const speed = Math.hypot(x, y);
            if (speed > SCYTHE_VAULT.maxSpeed) {
                x = x / speed * SCYTHE_VAULT.maxSpeed;
                y = y / speed * SCYTHE_VAULT.maxSpeed;
            }
            if (speed > 1) {
                vault.launch = { x, y };
                player.setVelocity(x, y);
            }
        }
        previous = offset;
        return vault.planted;
    };
    return vault;
}

function tryGruelingSlam(api, scene, player, target, direction, currentTime) {
    const dtapDelay = 250;
    if (player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideAbilityTime) return;

    if (currentTime - player.lastTap[direction] < dtapDelay || player.isBot) {
        let facing;
        if (direction === 'left') {
            facing = -1;
        } else {
            facing = 1;
        }
        player.lastDir = { x: facing, y: 0 };
        player.isUsingSideAbility = true;
        player.canAttack = false;
        api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);

        const scythe = scene.add.image(player.x, player.y, 'whitescythe')
            .setScale(SLAM.scale)
            .setFlipX(facing > 0)
            .setDepth(player.depth + 1);

        api.applySkin(scythe, player.skin);
        scene.objs.add(scythe);
        placeScythe(scythe, player, 0, facing);
        scene.sound.play('scytheslam');

        const swing = { angle: 0 };
        let cancelled = false;
        const tweens = [];
        const vault = scytheVault(scene, player, scythe, facing);
        const removeFollow = api.addSceneUpdateListener(scene, () => {
            if (!scythe.active || cancelled) return;
            if (player.hitstun || !player.active) {
                cancelled = true;
                tweens.forEach(tween => tween.remove());
                removeFollow();
                fadeScythe(scene, scythe, () => placeScythe(scythe, player, swing.angle, facing));
                player.canAttack = true;
                player.isUsingSideAbility = false;
                return;
            }
            placeScythe(scythe, player, swing.angle, facing);
            vault.step();
        });
        tweens.push(scene.tweens.add({
            targets: swing,
            angle: SLAM.sweep,
            duration: SLAM.swingMs,
            ease: 'Cubic.easeIn',
            onComplete: () => {
                if (cancelled) return;
                removeFollow();
                placeScythe(scythe, player, SLAM.sweep, facing);
                landGruelingSlam(api, scene, player, target, scythe, facing);
                if (player.active && !player.hitstun) {
                    if (vault.launch) {
                        player.setVelocity(vault.launch.x, vault.launch.y);
                    } else {
                        player.setVelocity(facing * SLAM.hop.x, -SLAM.hop.y);
                    }
                }
                scene.time.delayedCall(SLAM.recoveryMs, () => {
                    player.canAttack = true;
                    player.isUsingSideAbility = false;
                });
            }
        }));
    }
    player.lastTap[direction] = currentTime;
}

function landGruelingSlam(api, scene, player, target, scythe, facing, options = {}) {
    const targetGrounded = isGrounded(target);
    let strikeArg;
    if (options.direction) {
        strikeArg = { direction: options.direction };
    } else {
        strikeArg = {};
    }
    let hitstunValue;
    if (targetGrounded) {
        hitstunValue = SLAM.groundPinMs;
    } else {
        hitstunValue = SLAM.airPinMs + SLAM.crashTimeoutMs;
    }
    const hit = api.strike(scene, player, target, {
        ability: true,
        windupPerfectBlock: Boolean(options.windupPerfectBlock),
        range: options.range ?? SLAM.range,
        bypass: { ignoreCanAttack: true, ignoreAttackerStun: true, allowTargetBelow: true, ...options.bypass },
        ...strikeArg,
        damage: options.damage ?? SLAM.damage * SIDE_ABILITY_POWER,
        plankDamage: 0.15,
        hitstun: hitstunValue,
        hitstunGrowth: false,
        hitFreeze: 90,
        sound: 'slamimpact',
        impact: options.impact ?? 'wee',
        noDeathRay: true,
        resetCombo: false,
        knockback: () => {
            let yValue;
            if (targetGrounded) {
                yValue = 0;
            } else {
                yValue = SLAM.crashSpeed;
            }
            return { x: 0, y: yValue };
        },
        holdsOnLanding: true,
        decelerateAfter: 50,
        onHit: () => target.flash(),
        missSound: 'miss'
    });
    if (!hit) {
        fadeScythe(scene, scythe, () => placeScythe(scythe, player, SLAM.sweep, facing));
        return;
    }
    if (targetGrounded) slamImpact(scene, target);
    pinTarget(scene, player, target, {
        ...SLAM,
        grounded: targetGrounded,
        onFrame: () => {
            if (scythe.active) scythe.setPosition(target.x - facing * 15, target.y - 20);
        },
        onEnd: () => fadeScythe(scene, scythe)
    });
}

const UP_REAP = {
    windupMs: 380,
    windupFrom: -150 * Math.PI / 180,
    windupTo: -105 * Math.PI / 180,
    swingTo: 70 * Math.PI / 180,
    swingMs: 130,
    range: 180,
    minDot: 0.2,
    damage: 0.15,
    recoveryMs: 350
};

function tryUpReap(api, scene, player, target, currentTime) {
    if (player.hitstun || player.freeze || currentTime < player.nextSideAbilityTime) return;
    const facing = player.lastDir.x || player.facingX || 1;
    player.lastDir = { x: facing, y: 0 };
    player.isUsingSideAbility = true;
    player.canAttack = false;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);

    const scythe = scene.add.image(player.x, player.y, 'whitescythe')
        .setScale(SLAM.scale)
        .setFlipX(facing > 0)
        .setDepth(player.depth + 1);

    api.applySkin(scythe, player.skin);
    scene.objs.add(scythe);
    const swing = { angle: UP_REAP.windupFrom };
    placeScythe(scythe, player, swing.angle, facing);
    scene.sound.play('slice');

    let cancelled = false;
    const tweens = [];
    const release = () => {
        player.canAttack = true;
        player.isUsingSideAbility = false;
    };
    const vault = scytheVault(scene, player, scythe, facing);
    const removeFollow = api.addSceneUpdateListener(scene, () => {
        if (!scythe.active || cancelled) return;
        if (!player.active) {
            cancelled = true;
            tweens.forEach(tween => tween.remove());
            removeFollow();
            fadeScythe(scene, scythe, () => placeScythe(scythe, player, swing.angle, facing));
            release();
            return;
        }
        placeScythe(scythe, player, swing.angle, facing);
        if (!player.hitstun) vault.step();
    });
    tweens.push(scene.tweens.chain({
        targets: swing,
        tweens: [
            { angle: UP_REAP.windupTo, duration: UP_REAP.windupMs, ease: 'Sine.easeOut' },
            {
                angle: UP_REAP.swingTo,
                duration: UP_REAP.swingMs,
                ease: 'Cubic.easeIn',
                onStart: () => scene.sound.play('scytheslam'),
                onComplete: () => {
                    if (cancelled) return;
                    removeFollow();
                    placeScythe(scythe, player, UP_REAP.swingTo, facing);
                    if (vault.launch && player.active && !player.hitstun) player.setVelocity(vault.launch.x, vault.launch.y);
                    landGruelingSlam(api, scene, player, target, scythe, facing, {
                        range: UP_REAP.range,
                        damage: UP_REAP.damage,
                        windupPerfectBlock: true,
                        impact: 'blunt',
                        direction: { x: 0, y: -1 },
                        bypass: { allowTargetBelow: false, direction: { x: 0, y: -1 }, minDot: UP_REAP.minDot }
                    });
                    scene.time.delayedCall(UP_REAP.recoveryMs, release);
                }
            }
        ]
    }));
}

const WHIRL_DROP = {
    fallSpeed: 1300,
    keepX: 0.3,
    spinPerMs: 1.6 * Math.PI / 100,
    reach: { x: 90, below: 130, above: 20 },
    damage: 0.15,
    bounce: 380,
    maxMs: 1500,
    endLockMs: 200,
    sound: 'whirlingloop',
    soundRate: 0.75
};

function canPlaySound(scene, key) {
    return Boolean(scene.game.config.audio?.noAudio || scene.cache.audio.exists(key));
}

function tryWhirlDrop(api, scene, player, currentTime) {
    if (player.hitstun || player.freeze || player.whirlDropping || isGrounded(player)) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const facing = player.lastDir.x || player.facingX || 1;
    player.lastDir = { x: facing, y: 0 };
    player.whirlDropping = true;
    player.isUsingSideAbility = true;
    player.canAttack = false;
    player.afterimage = true;

    const scythe = scene.add.image(player.x, player.y, 'whitescythe')
        .setScale(SLAM.scale)
        .setFlipX(facing > 0)
        .setDepth(player.depth + 1);

    api.applySkin(scythe, player.skin);
    scene.objs.add(scythe);
    const startedAt = scene.time.now;
    const vault = scytheVault(scene, player, scythe, facing);
    let whirl;
    if (canPlaySound(scene, WHIRL_DROP.sound)) {
        whirl = scene.sound.add(WHIRL_DROP.sound, { loop: true, rate: WHIRL_DROP.soundRate });
    } else {
        whirl = null;
    }
    whirl?.play();
    scene.sound.play('whoosh');

    let ended = false;
    const end = () => {
        if (ended) return;
        ended = true;
        removeUpdate();
        whirl?.stop();
        whirl?.destroy();
        player.whirlDropping = false;
        player.afterimage = false;
        player.isUsingSideAbility = false;
        scene.time.delayedCall(WHIRL_DROP.endLockMs, () => { player.canAttack = true; });
    };
    const landOn = foe => {
        const foeGrounded = isGrounded(foe);
        let hitstunValue2;
        if (foeGrounded) {
            hitstunValue2 = SLAM.groundPinMs;
        } else {
            hitstunValue2 = SLAM.airPinMs + SLAM.crashTimeoutMs;
        }
        const hit = api.landHit(scene, player, foe, {
            ability: true,
            damage: WHIRL_DROP.damage,
            plankDamage: 0,
            hitstun: hitstunValue2,
            hitstunGrowth: false,
            hitFreeze: 90,
            sound: 'slamimpact',
            impact: 'wee',
            noDeathRay: true,
            resetCombo: false,
            direction: { x: 0, y: 1 },
            knockback: () => {
                let yValue2;
                if (foeGrounded) {
                    yValue2 = 0;
                } else {
                    yValue2 = SLAM.crashSpeed;
                }
                return { x: 0, y: yValue2 };
            },
            holdsOnLanding: true,
            decelerateAfter: 50,
            onHit: () => foe.flash()
        });
        if (!hit) return false;
        if (foeGrounded) slamImpact(scene, foe);
        placeScythe(scythe, player, Math.PI, facing);
        pinTarget(scene, player, foe, {
            ...SLAM,
            grounded: foeGrounded,
            onFrame: () => {
                if (scythe.active) scythe.setPosition(foe.x - facing * 15, foe.y - 20);
            },
            onEnd: () => fadeScythe(scene, scythe)
        });
        player.setVelocity(player.body.velocity.x, -WHIRL_DROP.bounce);
        return true;
    };
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        const now = scene.time.now;
        if (!player.active || player.hitstun || now - startedAt > WHIRL_DROP.maxMs) {
            fadeScythe(scene, scythe);
            end();
            return;
        }
        player.setVelocity(player.body.velocity.x * WHIRL_DROP.keepX, WHIRL_DROP.fallSpeed);
        placeScythe(scythe, player, (now - startedAt) * WHIRL_DROP.spinPerMs, facing);
        if (vault.step()) {
            if (!vault.launch) player.setVelocity(0, 0);
            fadeScythe(scene, scythe);
            end();
            return;
        }
        for (const foe of api.getEnemies(scene, player)) {
            if (!foe.active || api.isInvincible(foe)) continue;
            const dx = Math.abs(foe.x - player.x);
            const dy = foe.y - player.y;
            if (dx > WHIRL_DROP.reach.x || dy > WHIRL_DROP.reach.below || dy < -WHIRL_DROP.reach.above) continue;
            if (landOn(foe)) {
                end();
                return;
            }
        }
        if (isGrounded(player)) {
            slamImpact(scene, player);
            api.spawnGroundImpact(scene, player, 0, -1);
            scene.sound.play('slamimpact');
            fadeScythe(scene, scythe);
            end();
        }
    });
}

const SOW = {
    seeds: 11,
    cooldownMs: 250,
    spreadX: { min: 120, step: 70 },
    launchY: { min: -480, max: -300 },
    speedDeviation: 60,
    lifetimeMs: 3000,
    radius: 4,
    color: 0x8a5a2b,
    grassSpacing: 40
};

const PLANTATION = {
    chargeMs: 1000,
    maxHoldMs: 1500,
    botChargeMs: 500,
    maxScale: 2,
    chargeDegrees: -105,
    pivotInMs: 200,
    chargeTint: 0xff1a1a,
    chargeMoveScale: 0.5,
    range: LANDSCAPER_SWING.reach,
    damage: { min: 0.08, max: 0.16 },
    hitstun: 980,
    hitFreeze: 90,
    recoveryMs: 350,
    tintClearMs: 400,
    slamMs: 80,
    slamSpeed: 2.2,
    seedColor: 0xb3121f,
    impact: { style: 'sharp', tint: 0xff2a2a }
};

const HIT_SEEDS = { min: 1, max: 2, speedX: { min: 80, max: 260 } };
const SEED_HELPERS = { getMapPlatforms, getGrassPlatform, hasOwnGrassNear, plantGrass, addSceneUpdateListener };

function spurtHitSeeds(scene, attacker, target, spec) {
    if (spec.seeds === false || !target?.active) return;
    const count = Phaser.Math.Between(HIT_SEEDS.min, HIT_SEEDS.max);
    for (let i = 0; i < count; i++) {
        let side = 1;
        if (Math.random() < 0.5) side = -1;
        const speed = Phaser.Math.Between(HIT_SEEDS.speedX.min, HIT_SEEDS.speedX.max);
        throwSeed(SEED_HELPERS, scene, attacker, side * speed, { from: target });
    }
}

function sowFacing(player) {
    let facingPart;
    if (player.flipX) {
        facingPart = -1;
    } else {
        facingPart = 1;
    }
    return player.lastDir.x || facingPart;
}

function throwSowSeeds(api, scene, player, facing) {
    scene.sound.play('whoosh');
    for (let i = 0; i < SOW.seeds; i++) {
        throwSeed(api, scene, player, facing * (SOW.spreadX.min + i * SOW.spreadX.step));
    }
}

function spurtMalevolentSeeds(api, scene, player, target) {
    for (let i = 0; i < SOW.seeds; i++) {
        let side = 1;
        if (i % 2 === 1) side = -1;
        const speed = SOW.spreadX.min + Math.floor(i / 2) * SOW.spreadX.step;
        throwSeed(api, scene, player, side * speed, { from: target, malevolent: true });
    }
}

function plantationScale(charge, fraction) {
    return charge.baseScale * (1 + (PLANTATION.maxScale - 1) * fraction);
}

function malevolentPlantation(api, scene, player) {
    const now = scene.time.now;
    if (player.plantationCharge || player.hitstun || player.freeze || !player.canAttack) return;
    if (now < (player.nextSowTime ?? 0)) return;
    const facing = sowFacing(player);
    player.plantationCharge = { startedAt: now, facing, baseScale: getAttackSpriteScale(player, 'scytheatk') };
    player.aimLock = { x: facing, y: 0 };
    player.lastDir = { x: facing, y: 0 };
    player.canAttack = false;
    player.atk.stop();
    api.positionAttackSprite(player, 'scytheatk');
    player.atk.setTexture('scytheatk', 0);
    player.isAttacking = true;
    player.atkPose = null;
    player.atkAngleOverride = 0;
    player.weaponPivot = { degrees: 0 };
}

function endPlantationCharge(player) {
    player.plantationCharge = null;
    player.atkAngleOverride = null;
    player.weaponPivot = null;
    if (player.aimLock?.y === 0) player.aimLock = null;
}

function cancelPlantation(api, player) {
    endPlantationCharge(player);
    player.atk.clearTint();
    player.isAttacking = false;
    player.canAttack = true;
    api.hideAttackSprite(player);
}

function updatePlantationCharge(api, scene, player) {
    const charge = player.plantationCharge;
    if (!charge) return;
    if (!player.active || player.hitstun || player.freeze) {
        cancelPlantation(api, player);
        return;
    }
    const now = scene.time.now;
    const elapsed = now - charge.startedAt;
    const fraction = Math.min(1, elapsed / PLANTATION.chargeMs);
    player.atk.setScale(plantationScale(charge, fraction));
    player.atk.setTint(lerpColor(0xffffff, PLANTATION.chargeTint, fraction));
    const pivotDegrees = charge.facing * PLANTATION.chargeDegrees * Math.min(1, elapsed / PLANTATION.pivotInMs);
    player.atkAngleOverride = pivotDegrees;
    player.weaponPivot = { degrees: pivotDegrees };
    player.attackSlowUntil = now + 50;
    player.attackSlowScale = PLANTATION.chargeMoveScale;
    let held = Boolean(scene.playerInputs?.[player.slot]?.ability);
    if (player.isBot) held = elapsed < PLANTATION.botChargeMs;
    if (held && elapsed < PLANTATION.maxHoldMs) return;
    releasePlantation(api, scene, player, charge, fraction);
}

function releasePlantation(api, scene, player, charge, fraction) {
    endPlantationCharge(player);
    const now = scene.time.now;
    player.nextSowTime = now + SOW.cooldownMs;
    const scale = plantationScale(charge, fraction);
    api.setAttackSprite(player, 'scytheatk');
    player.atk.setScale(scale);
    player.atk.setTint(lerpColor(0xffffff, PLANTATION.chargeTint, fraction));
    scene.sound.play('whoosh', { rate: 1 - 0.25 * fraction });
    const sequence = player.attackSequence;
    scene.time.delayedCall(PLANTATION.tintClearMs, () => {
        if (player.attackSequence === sequence) player.atk.clearTint();
    });
    const target = api.nearestEnemy(scene, player);
    let hit = false;
    if (target) {
        hit = api.strike(scene, player, target, {
            ability: true,
            range: PLANTATION.range * scale / charge.baseScale,
            damage: Phaser.Math.Linear(PLANTATION.damage.min, PLANTATION.damage.max, fraction),
            plankDamage: 0.1,
            hitstun: PLANTATION.hitstun,
            hitstunGrowth: false,
            hitFreeze: PLANTATION.hitFreeze,
            sound: 'slamimpact',
            impact: PLANTATION.impact,
            noDeathRay: true,
            resetCombo: false,
            bypass: { ignoreCanAttack: true },
            onHit: (hitScene, victim) => victim.flash(),
            seeds: false,
            missSound: 'miss'
        });
    }
    if (hit) {
        plantationSlam(api, scene, player, target, charge.facing);
    } else {
        throwSowSeeds(api, scene, player, charge.facing);
    }
    scene.time.delayedCall(PLANTATION.recoveryMs, () => {
        if (!player.plantationCharge) player.canAttack = true;
    });
}

function groundBelow(api, scene, target) {
    const body = target.body;
    let best = null;
    for (const platform of api.getMapPlatforms(scene)) {
        if (!platform.active || !platform.body?.enable) continue;
        if (target.x < platform.body.left || target.x > platform.body.right) continue;
        if (platform.body.top < body.bottom - 4) continue;
        if (!best || platform.body.top < best.body.top) best = platform;
    }
    return best;
}

function plantationSlam(api, scene, player, target, facing) {
    const ground = groundBelow(api, scene, target);
    if (!ground) {
        api.applyKnockback(scene, target, 0, SLAM.crashSpeed, { noDeathRay: true, attacker: player });
        spurtMalevolentSeeds(api, scene, player, target);
        return;
    }
    const fromY = target.y;
    const landY = ground.body.top - target.body.height / 2 - 1;
    const slamMs = Math.max(PLANTATION.slamMs, Math.abs(landY - fromY) / PLANTATION.slamSpeed);
    const hitAt = target.lastHitAt;
    const startedAt = scene.time.now;
    target.body.allowGravity = false;
    target.setVelocity(0, 0);
    const stop = api.addSceneUpdateListener(scene, () => {
        if (!target.active || target.lastHitAt !== hitAt) {
            stop();
            if (target.body) target.body.allowGravity = true;
            return;
        }
        const t = Math.min(1, (scene.time.now - startedAt) / slamMs);
        target.setVelocity(0, 0);
        target.y = Phaser.Math.Linear(fromY, landY, Phaser.Math.Easing.Quadratic.In(t));
        if (t < 1) return;
        stop();
        target.body.allowGravity = true;
        smackAftermath(scene, target, facing, ground.body.top);
        spurtMalevolentSeeds(api, scene, player, target);
    });
}

function throwSeed(api, scene, player, velocityX, { from = player, malevolent = false } = {}) {
    let color = SOW.color;
    if (malevolent) color = PLANTATION.seedColor;
    const seed = scene.add.circle(from.x, from.y - 10, SOW.radius, color)
        .setStrokeStyle(1, 0x000000)
        .setDepth(player.depth + 1);
    scene.physics.add.existing(seed);
    const deviation = Phaser.Math.Between(-SOW.speedDeviation, SOW.speedDeviation);
    seed.body.setVelocity(velocityX + deviation, Phaser.Math.Between(SOW.launchY.min, SOW.launchY.max));
    scene.objs.add(seed);

    const feetOffset = player.body.bottom - player.y;
    const landsFromAbove = (_seed, platform) =>
        seed.body.velocity.y >= 0 && seed.body.prev.y + seed.body.height <= platform.body.top + 8;
    let landedOn = null;
    const collider = scene.physics.add.collider(seed, api.getMapPlatforms(scene), (_seed, platform) => {
        landedOn ??= platform;
    }, landsFromAbove);

    let removeUpdate = () => {};
    const removeSeed = () => {
        if (!seed.active) return;
        removeUpdate();
        collider.destroy();
        expire.remove(false);
        scene.events.off('shutdown', removeSeed);
        seed.destroy();
    };
    const expire = scene.time.delayedCall(SOW.lifetimeMs, removeSeed);
    scene.events.once('shutdown', removeSeed);

    removeUpdate = api.addSceneUpdateListener(scene, () => {
        if (!seed.active || !landedOn) return;
        const platform = api.getGrassPlatform(scene, seed.x, landedOn.body.top);
        const grassY = landedOn.body.top - feetOffset;
        if (platform && malevolent) {
            const near = ownGrassNear(scene, player, seed.x, grassY, SOW.grassSpacing);
            if (near) {
                makeGrassMalevolent(near);
            } else {
                api.plantGrass(scene, player, seed.x, grassY, true);
            }
        } else if (platform && !api.hasOwnGrassNear(scene, player, seed.x, grassY, SOW.grassSpacing)) {
            api.plantGrass(scene, player, seed.x, grassY);
        }
        removeSeed();
    });
}

// DONT REMOVE COMMENT: will be used for a joke boss fight
function tryMowLegacy(api, scene, player, target, direction, currentTime) {
    const dtapDelay = 250;
    const mowCD = player.dirAbilityCooldown;
    if (player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideAbilityTime) return;

    if (currentTime - player.lastTap[direction] < dtapDelay || player.isBot) {
        player.isUsingSideAbility = true;
        player.isAttacking = true;
        player.hasHitSideAbility = false;

        if (direction === 'left') {
            player.lastDir = { x: -1, y: 0 };
        } else {
            player.lastDir = { x: 1, y: 0 };
        }

        const fakescythe = scene.add.image(player.x, player.y, 'whitescythe');
        fakescythe.setScale(2);

        scene.physics.add.existing(fakescythe);

        const speed = 1500;

        fakescythe.body.setVelocity(
            player.lastDir.x * speed,
            -100
        );
        fakescythe.body.allowGravity = false;
        scene.objs.add(fakescythe);
        const removePlatformColliders = api.addProjectilePlatformColliders(
            scene,
            fakescythe,
            player
        );

        let spinSpeed;
        if (player.lastDir.x > 0) {
            spinSpeed = 0.45;
        } else {
            spinSpeed = -0.45;
        }

        let returning = false;

        scene.time.delayedCall(550, () => {
            returning = true;
        });
        let canhit = true;
        let mowsound = scene.sound.add('twirl', {
            loop: true
        });
        mowsound.play();
        player.isUsingSideAbility = false;
        let dir;
        if (direction === 'left') {
            dir = -1;
        } else {
            dir = 1;
        }
        api.overlapEnemies(scene, fakescythe, player, target => {
            if (player.hasHitSideAbility) return;
            if (!canhit || api.isInvincible(target)) return;
            if (api.blocksHit(scene, target, player, 0.08, { ranged: true, ability: true })) {
                player.hasHitSideAbility = true;
                return;
            }
            target.hitstunUntil = 100 + scene.time.now;
            const slash = scene.add.image(target.x, target.y, 'slasheffect');
            slash.setScale(1.5);
            scene.tweens.add({
                targets: slash,
                alpha: 0,
                duration: 100,
                onComplete: () => slash.destroy()
            });
            canhit = false;
            scene.time.delayedCall(40, () => {
                canhit = true;
            });
            if (target.revokeMowStun) {
                scene.time.removeEvent(target.revokeMowStun);
            }

            const mowStunToken = ++target.mowStunToken;
            const mowStunDuration = 1000;

            target.revokeMowStun = scene.time.delayedCall(mowStunDuration, () => {
                if (target.mowStunToken !== mowStunToken) return;
                player.hasHitSideAbility = true;
                target.willDecelerate = true;
                target.revokeMowStun = null;
            });

            scene.sound.play('slash');
            target.KBmultiplier += 0.08 * api.getAttackDamageScale(player);
            target.lastHitBy = player;
            api.applyKnockback(scene, target, 500 * dir, 300);
            target.flash();

        });
        const scytheUpdate = () => {

            if (!fakescythe.active) return;

            fakescythe.rotation += spinSpeed;

            if (returning) {
                dir = dir * -1;
                const dx = player.x - fakescythe.x;
                const dy = player.y - fakescythe.y;

                const dist = Math.hypot(dx, dy);

                fakescythe.body.setVelocity(
                    (dx / dist) * 1500,
                    (dy / dist) * 1500
                );

                if (dist < 60) {

                    removeScytheUpdate();
                    removePlatformColliders();

                    fakescythe.destroy();

                    player.isUsingSideAbility = false;
                    player.isAttacking = false;

                    mowsound.stop();
                }
            }
        };

        const removeScytheUpdate = api.addSceneUpdateListener(scene, scytheUpdate);

        scene.time.delayedCall(3000, () => {

            if (fakescythe.active) {

                removeScytheUpdate();
                removePlatformColliders();

                fakescythe.destroy();

                player.isUsingSideAbility = false;
                player.isAttacking = false;
            }
        });

        api.startSideAbilityCooldown(player, currentTime, mowCD);

    }

    player.lastTap[direction] = currentTime;

}

const SHIELD = { from: 0xffffff, to: 0x2f5bff, alpha: 0.85, inMs: 120, holdMs: 700, outMs: 450 };

function lerpColor(from, to, t) {
    const channel = shift => {
        const a = (from >> shift) & 0xff;
        const b = (to >> shift) & 0xff;
        return Math.round(a + (b - a) * t) << shift;
    };
    return channel(16) | channel(8) | channel(0);
}

function updateResistanceShield(scene, player, texture = 'resistanceshield') {
    let shield = player.resistanceShield;
    if (!shield?.active) {
        shield = player.resistanceShield = scene.add.image(player.x, player.y, texture)
            .setDepth(player.depth + 1)
            .setAlpha(0);
        scene.objs.add(shield);
        player.shieldCutCount = player.grassCutCount;
    }
    shield.setPosition(player.x, player.y);
    shield.setScale(Math.abs(player.scaleX), Math.abs(player.scaleY));

    if (player.grassCutCount <= player.shieldCutCount) {
        player.shieldCutCount = player.grassCutCount;
        return;
    }
    player.shieldCutCount = player.grassCutCount;
    const { perCut, max } = GRASS_CUT_RESISTANCE;
    shield.setTint(lerpColor(SHIELD.from, SHIELD.to, Math.min(grassCutsThisStock(player) * perCut, max) / max));

    player.shieldTween?.stop();
    player.shieldTween = scene.tweens.chain({
        targets: shield,
        tweens: [
            { alpha: SHIELD.alpha, duration: SHIELD.inMs },
            { alpha: 0, delay: SHIELD.holdMs, duration: SHIELD.outMs }
        ]
    });
}
const MOWER_EXPLOSION_BONUS_DAMAGE = 0.15;

const MOWER = {
    scale: 0.8,
    meterColor: 0x4caf50,
    heldArm: { x: 21 / 130, y: 22 / 75 },
    heldOffset: { x: 18, y: -14 },
    heldCutReach: 53,
    backWheel: { x: 64, y: 22 },
    body: { width: 110, height: 50, offsetX: 10, offsetY: 23 },
    engineVolume: 0.6,
    cordMs: 10000,
    cordFastCuts: 150,
    cordFastScale: 0.5,
    plowTickMs: 50,
    plowExplodeMs: 2000,
    plowCutRange: 45,
    plowGrindRange: 150,
    plowHitbox: { left: 22, right: 124, top: 36, bottom: 74 },
    plowChipDamage: 0.001,
    plowBlockCost: 0.004,
    steelPlankDamage: 0.01,
    rideLift: 14,
    rideMowerDrop: 4,
    botPlowIdleMs: 800,
    rideSpeed: 1.6,
    rideCutRange: 50,
    rideRunSpeed: 1.2,
    boost: 1.4,
    boostMs: 400,
    wreckRemountMs: 1000,
    wreckSelfDamage: 0.08,
    ejectKbScale: 1.5,
    ejectDamage: 0.4 + MOWER_EXPLOSION_BONUS_DAMAGE,
    ejectShieldCost: 0.45,
    ejectSplashRange: 110,
    doubleTapMs: 250
};

const EJECT = {
    startSpeed: 600,
    maxSpeed: 2000,
    growthPerSec: 2.2,
    pushPerSec: 1200,
    lifetimeMs: 2500,
    minRate: 0.6,
    maxRate: 1.5,
    rateCurve: 0.5,
    rateStep: 0.05,
    cutRange: 50,
    grassSpeedScale: 1.5,
    grassBoostMs: 200
};

const PLOW_EXPLOSION = { damage: 0.25, force: 450, hitstun: 400, hitFreeze: 60, explosionScale: 0.7 };
const PLOW_HIT = { ...PLOW_EXPLOSION, damage: 0.45 + MOWER_EXPLOSION_BONUS_DAMAGE, force: 412.5, hitstun: 500 };
const BLOCKED_PLOW_HIT = {
    noPerfectBlock: true,
    damage: 0,
    plankDamage: 0,
    hitstun: 250,
    hitstunGrowth: false,
    hitFreeze: PLOW_HIT.hitFreeze,
    sound: 'explosion',
    knockback: { x: PLOW_HIT.force * 0.5, y: PLOW_HIT.force, lift: -0.05 },
    decelerateAfter: 400,
    resetCombo: false,
    noDeathRay: true
};

const CORD_PUSH = {
    comboHit: false,
    range: 140,
    damage: 0.04,
    plankDamage: 0.03,
    knockback: { x: 750, y: 450, growth: false, scaleWithDamage: false },
    noDeathRay: true,
    noGrassCut: true
};
const CORD_COOLDOWN_MS = 400;

const RIDE_PUSH = {
    reachX: 70,
    reachY: 50,
    minSpeed: 60,
    cooldownMs: 500,
    hit: {
        damage: 0.02,
        plankDamage: 0,
        hitstun: 300,
        hitstunGrowth: false,
        sound: 'anyhit',
        knockback: { x: 300, y: 450, lift: -1, growth: false, scaleWithDamage: false },
        resetCombo: false,
        noDeathRay: true
    }
};

const CLIPPINGS = {
    max: 80,
    perCut: 3,
    perSpray: 5,
    cooldownMs: 50,
    spreadDeg: 18,
    speed: 900,
    straightMs: 380,
    fall: { ms: 1000, gravity: 900, drag: 500 },
    size: 6,
    color: 0x2f7d1f,
    damage: 0.01,
    push: { everyHits: 2, x: 200, y: 100, maxX: 500, maxY: 250, ms: 200 }
};

const DIRT = {
    speed: { min: 90, max: 170 },
    gravityY: 700,
    scale: { start: 1.6, end: 0.4 },
    alpha: { start: 0.9, end: 0 },
    tint: [0x6b4a2b, 0x8b5a2b, 0x5a3d1e],
    lifespan: 450,
    frequency: 30,
    quantity: 1,
    emitting: false
};

function isMower(player) {
    return player.variant === 'LAWNMOWER';
}

function isWithoutMower(player) {
    return player.mowerState === 'cord' || player.mowerState === 'dismounted';
}

function facingOf(player) {
    return player.lastDir.x || player.facingX || 1;
}

function setupMower(scene, player) {
    if (player.mower) return;
    player.mower = scene.add.sprite(player.x, player.y, 'lawnmower-held')
        .setScale(MOWER.scale)
        .setDepth(player.depth + 1)
        .setVisible(false);
    applySkin(player.mower, player.skin);
    scene.objs.add(player.mower);
    const dirt = angle => {
        const emitter = scene.add.particles(0, 0, '__WHITE', { ...DIRT, angle });
        scene.objs.add(emitter);
        return emitter;
    };
    player.mowerDirt = { 1: dirt({ min: 200, max: 235 }), [-1]: dirt({ min: 305, max: 340 }) };
    player.mowerLoopSFX = scene.sound.add('lawnmower-loop', { volume: MOWER.engineVolume, loop: true });
    player.mowerEndSFX = scene.sound.add('lawnmower-end', { volume: MOWER.engineVolume });
    player.mowerState = 'ready';
    player.mowerCordUntil = 0;
    player.mowerRemountAt = 0;
    player.mowerBoostUntil = 0;
    player.clippings = 0;
    player.nextClippingsTime = 0;
    player.onGrassCut = () => onGrassCut(scene, player);
}

function onGrassCut(scene, player) {
    if (isWithoutMower(player)) return;
    player.clippings = Math.min(CLIPPINGS.max, player.clippings + CLIPPINGS.perCut);
    if (player.mowerState === 'ride') player.mowerBoostUntil = scene.time.now + MOWER.boostMs;
}

function startEngine(scene, player) {
    if (player.engineOn) return;
    player.engineOn = true;
    player.mowerEndSFX.stop();
    player.mowerLoopSFX.play();
}

function stopEngine(player, { quiet = false } = {}) {
    if (!player.engineOn) return;
    player.engineOn = false;
    player.mowerLoopSFX.stop();
    if (!quiet) player.mowerEndSFX.play();
}

function cordMs(player) {
    if (player.noAbilityCooldown) return MIN_ABILITY_COOLDOWN_MS;
    const progress = Math.min(1, (player.grassCutCount ?? 0) / MOWER.cordFastCuts);
    return MOWER.cordMs * (1 - (1 - MOWER.cordFastScale) * progress);
}

function startCord(scene, player, { quiet = false } = {}) {
    player.mowerState = 'cord';
    player.joyrideHits = 0;
    player.clippings = 0;
    player.mowerCordMs = cordMs(player);
    player.mowerCordUntil = scene.time.now + player.mowerCordMs;
    player.mower.stop().setVisible(false);
    stopEngine(player, { quiet });
}

function layerMower(player, inFront) {
    const objs = player.scene?.objs;
    if (!objs || objs.getIndex(player.mower) < 0) return;
    if (inFront) objs.moveAbove(player.mower, player);
    else objs.moveBelow(player.mower, player);
}

function showHeldMower(player) {
    player.mower.stop().setTexture('lawnmower-held').setVisible(true);
    layerMower(player, true);
}

function showRideMower(player, running) {
    if (running) {
        if (player.mower.anims.currentAnim?.key !== 'lawnmowerrun' || !player.mower.anims.isPlaying) {
            player.mower.play('lawnmowerrun', true);
        }
    } else if (player.mower.texture.key !== 'lawnmower-only') {
        player.mower.stop().setTexture('lawnmower-only');
    }
    player.mower.setVisible(true);
}

function startPlow(api, scene, player, victim) {
    player.mowerState = 'plow';
    player.plowContactMs = 0;
    player.plowLastContactAt = 0;
    player.plowLastHitAt = scene.time.now;
    showHeldMower(player);
    startEngine(scene, player);
    player.plowEvent = scene.time.addEvent({
        delay: MOWER.plowTickMs,
        loop: true,
        callback: () => plowTick(api, scene, player, api.nearestEnemy(scene, player) ?? victim)
    });
}

function stopPlow(scene, player, nextState = 'ready') {
    player.plowEvent?.remove(false);
    player.plowEvent = null;
    setGrindFloat(scene, player, false);
    player.mower.stop().setVisible(false);
    stopEngine(player);
    player.mowerState = nextState;
}

function plowThroughPlanks(api, scene, player) {
    const bounds = player.mower.getBounds();
    for (const plank of [...(scene.planks?.getChildren() ?? [])]) {
        if (!plank.active || !plank.body?.enable) continue;
        if (!Phaser.Geom.Intersects.RectangleToRectangle(bounds, plank.body)) continue;
        const wallKey = plank.wallTexture ?? plank.texture.key;
        const steel = wallKey === 'strongsteel' || wallKey === 'lightsteel';
        let damagePlankArg;
        if (steel) {
            damagePlankArg = MOWER.steelPlankDamage;
        } else {
            damagePlankArg = plank.health;
        }
        api.damagePlank(scene, plank, damagePlankArg, player.x);
    }
}

function mowerPlowHitbox(player) {
    const height = player.body.height / Math.abs(player.mower.scaleY || 1);
    return { ...MOWER.plowHitbox, top: MOWER.plowHitbox.bottom - height };
}

function heldCutPoint(player) {
    return { x: player.x + facingOf(player) * MOWER.heldCutReach, y: player.body.bottom - 15 };
}

function plowTick(api, scene, player, victim) {
    if (player.mowerState !== 'plow') return;
    if (!player.active || player.hitstun || player.freeze) {
        stopPlow(scene, player);
        interruptGrinder(scene, player);
        return;
    }
    if (player.ledge || player.blocking) return;
    plowThroughPlanks(api, scene, player);
    const cut = heldCutPoint(player);
    api.cutNearbyGrass(scene, cut.x, cut.y, MOWER.plowCutRange, player);
    const victimBlocking = Boolean(victim.blocking);
    const contact = grindTick(api, scene, player, victim, player.plowLastContactAt, {
        range: MOWER.plowGrindRange,
        chipDamage: MOWER.plowChipDamage,
        blockCost: MOWER.plowBlockCost,
        blockedBuildsContact: false,
        shape: () => [api.spriteRegion(player.mower, mowerPlowHitbox(player))]
    });
    if (contact === null) {
        player.plowLastContactAt = 0;
        if (!ALWAYS_ON_GRINDERS && player.isBot && scene.time.now - player.plowLastHitAt > MOWER.botPlowIdleMs) {
            stopPlow(scene, player);
        }
        return;
    }
    if (victimBlocking) {
        blockedPlowExplosion(api, scene, player, victim);
        return;
    }
    player.plowContactMs += contact;
    player.plowLastContactAt = scene.time.now;
    player.plowLastHitAt = scene.time.now;
    if (player.plowContactMs < MOWER.plowExplodeMs || api.isInvincible(victim)) return;
    grindExplosion(api, scene, player, victim, PLOW_HIT);
    stopPlow(scene, player);
    startCord(scene, player);
}

function blockedPlowExplosion(api, scene, player, victim) {
    stopPlow(scene, player);
    startCord(scene, player);
    if (api.isInvincible(victim)) return;
    api.landHit(scene, player, victim, {
        ...BLOCKED_PLOW_HIT,
        direction: { x: Math.sign(victim.x - player.x) || facingOf(player), y: 0 }
    });
    victim.flash();
    api.spawnExplosion(scene, victim, PLOW_HIT.explosionScale);
}

function startRide(scene, player) {
    player.mowerState = 'ride';
    player.noGrassTrail = true;
    player.renderLiftY = MOWER.rideLift;
    showRideMower(player, false);
    layerMower(player, true);
    startEngine(scene, player);
}

function stopRide(player, nextState = 'ready', { quiet = false } = {}) {
    player.noGrassTrail = false;
    player.renderLiftY = 0;
    player.mowerBoostUntil = 0;
    player.mower.stop().setVisible(false).setRotation(0);
    stopEngine(player, { quiet });
    player.mowerState = nextState;
}

function wreckMower(api, scene, player) {
    stopRide(player, 'dismounted', { quiet: true });
    player.joyrideHits = 0;
    player.clippings = 0;
    let mowerRemountAtPart;
    if (player.noAbilityCooldown) {
        mowerRemountAtPart = MIN_ABILITY_COOLDOWN_MS;
    } else {
        mowerRemountAtPart = MOWER.wreckRemountMs;
    }
    player.mowerRemountAt = scene.time.now + mowerRemountAtPart;
    if (!player.active) return;
    api.spawnExplosion(scene, { x: player.x, y: player.body.bottom - 20 }, 0.7);
    scene.sound.play('explosion');
    player.flash();
    player.KBmultiplier += MOWER.wreckSelfDamage;
}

function addMowerBody(scene, player, x, texture) {
    const halfHeight = 75 * MOWER.scale / 2;
    const mower = scene.physics.add.sprite(x, player.body.bottom - halfHeight - 1, texture)
        .setScale(MOWER.scale)
        .setDepth(player.depth + 1);
    mower.body.setSize(MOWER.body.width, MOWER.body.height).setOffset(MOWER.body.offsetX, MOWER.body.offsetY);
    applySkin(mower, player.skin);
    scene.objs.add(mower);
    return { mower, solid: scene.gameState.map.platforms };
}

function eject(api, scene, player, victim, direction) {
    if (player.mowerState === 'ride') stopRide(player, 'ready', { quiet: true });
    if (player.mowerState === 'plow') stopPlow(scene, player);
    player.lastDir = { x: direction, y: 0 };
    startCord(scene, player, { quiet: true });
    scene.sound.play('whoosh');

    const { mower, solid } = addMowerBody(scene, player, player.x + direction * 60, 'lawnmowerrun');
    mower.play('lawnmowerrun');
    mower.setFlipX(direction < 0);
    mower.body.setAllowGravity(false);
    mower.setCollideWorldBounds(true);
    mower.body.onWorldBounds = true;
    let speed = EJECT.startSpeed;
    let owner = player;
    let damageScale = 1;
    let grassBoostUntil = 0;
    mower.setVelocity(direction * speed, 0);
    api.trackDeflectable(scene, mower, player);
    const engine = scene.sound.add('lawnmower-loop', { volume: MOWER.engineVolume, loop: true });
    player.ejectEngines ??= new Set();
    player.ejectEngines.add(engine);
    let rate = EJECT.minRate;
    engine.play();
    engine.setRate(rate);

    let exploded = false;
    const colliders = [];
    let enemyOverlaps = [];
    const explode = directHit => {
        if (exploded || !mower.active) return;
        exploded = true;
        [...colliders, ...enemyOverlaps].forEach(collider => collider.destroy());
        scene.physics.world.off('worldbounds', explodeAtBounds);
        removeUpdate();
        expire.remove(false);
        player.ejectEngines?.delete(engine);
        engine.stop();
        engine.destroy();
        const caught = api.getEnemies(scene, owner).filter(enemy => !api.isInvincible(enemy) && (enemy === directHit ||
            Phaser.Math.Distance.Between(mower.x, mower.y, enemy.x, enemy.y) <= MOWER.ejectSplashRange));
        if (caught.length) {
            for (const enemy of caught) {
                grindExplosion(api, scene, owner, enemy, {
                    ability: true,
                    ...PLOW_EXPLOSION,
                    damage: MOWER.ejectDamage * damageScale * SIDE_ABILITY_POWER,
                    shieldCost: MOWER.ejectShieldCost,
                    force: PLOW_EXPLOSION.force * MOWER.ejectKbScale * SIDE_ABILITY_POWER,
                    ranged: true,
                    explosionScale: 0.9,
                    direction: { x: Math.sign(enemy.x - mower.x) || direction, y: 0 }
                });
            }
        } else {
            api.spawnExplosion(scene, mower, 0.9);
            scene.sound.play('explosion');
        }
        mower.destroy();
    };
    const explodeAtBounds = body => {
        if (body === mower.body) explode(false);
    };
    const hitsWall = () => {
        const touching = mower.body.touching;
        const blocked = mower.body.blocked;
        if (touching.left || touching.right || blocked.left || blocked.right) explode(false);
    };
    const watchEnemies = () => api.overlapEnemies(scene, mower, owner, enemy => {
        if (exploded || !mower.active) return;
        let deflectScale;
        if (api.isInvincible(enemy)) {
            deflectScale = 0;
        } else {
            deflectScale = api.deflects(scene, enemy, owner, MOWER.ejectDamage * damageScale, { shieldCost: MOWER.ejectShieldCost });
        }
        if (!deflectScale) {
            explode(enemy);
            return;
        }
        damageScale *= deflectScale;
        direction = Math.sign(owner.x - enemy.x) || -direction;
        owner = enemy;
        mower.deflectOwner = owner;
        mower.setFlipX(direction < 0);
        mower.setVelocity(direction * speed, 0);
        enemyOverlaps.forEach(overlap => overlap.destroy());
        enemyOverlaps = watchEnemies();
    });
    enemyOverlaps = watchEnemies();
    colliders.push(
        scene.physics.add.collider(mower, solid, hitsWall),
        scene.physics.add.collider(mower, scene.planks, (_mower, plank) => {
            if (plank.health > 0) api.damagePlank(scene, plank, plank.health, mower.x);
            explode(false);
        })
    );
    scene.physics.world.on('worldbounds', explodeAtBounds);
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        if (!mower.active) return;
        const frozen = scene.gamePaused || isHitFrozen(scene, player);
        let dt;
        if (frozen) {
            dt = 0;
        } else {
            dt = Math.min(scene.game.loop.delta, 50) / 1000;
        }
        speed = Math.min(EJECT.maxSpeed, speed * Math.pow(EJECT.growthPerSec, dt) + EJECT.pushPerSec * dt);
        if (api.cutNearbyGrass(scene, mower.x, mower.body.bottom - 15, EJECT.cutRange, player) > 0) {
            grassBoostUntil = scene.time.now + EJECT.grassBoostMs;
        }
        let grassBoost;
        if (scene.time.now < grassBoostUntil) {
            grassBoost = EJECT.grassSpeedScale;
        } else {
            grassBoost = 1;
        }
        mower.setVelocity(direction * speed * grassBoost, 0);
        const progress = (speed - EJECT.startSpeed) / (EJECT.maxSpeed - EJECT.startSpeed);
        const nextRate = EJECT.minRate + (EJECT.maxRate - EJECT.minRate) * Math.pow(progress, EJECT.rateCurve);
        if (Math.abs(nextRate - rate) >= EJECT.rateStep) {
            rate = nextRate;
            engine.setRate(rate);
        }
    });
    const expire = scene.time.delayedCall(EJECT.lifetimeMs, () => explode(false));
}

function ridePush(api, scene, player, victim) {
    const now = scene.time.now;
    if (now < (player.nextRidePushAt ?? 0) || !victim?.active || api.isInvincible(victim)) return;
    const dx = victim.x - player.x;
    const vx = player.body.velocity.x;
    const drivingInto = Math.sign(vx) === Math.sign(dx) && Math.abs(vx) >= RIDE_PUSH.minSpeed;
    if (!drivingInto || Math.abs(dx) > RIDE_PUSH.reachX || Math.abs(victim.y - player.y) > RIDE_PUSH.reachY) return;
    if (api.isBlockedByWall(player, victim)) return;
    player.nextRidePushAt = now + RIDE_PUSH.cooldownMs;
    victim.flash();
    api.landHit(scene, player, victim, { ...RIDE_PUSH.hit, direction: { x: Math.sign(dx) || 1, y: 0 } });
}

function cordPush(api, scene, player, victim) {
    if (scene.time.now < player.nextAttackTime) return;
    if (!player.canAttack || player.hitstun) return;
    api.pushAttack(scene, player, victim, 'pullcord', CORD_PUSH);
    player.nextAttackTime = scene.time.now + CORD_COOLDOWN_MS;
}

function lawnmowerAttack(api, scene, player, victim) {
    setupMower(scene, player);
    if (player.hitstun || player.freeze) return;
    switch (player.mowerState) {
        case 'ride':
        case 'launch':
            return;
        case 'cord':
        case 'dismounted':
            return cordPush(api, scene, player, victim);
        case 'plow':
            if (!player.isBot && !ALWAYS_ON_GRINDERS) stopPlow(scene, player);
            return;
        default:
            return startPlow(api, scene, player, victim);
    }
}

function lawnmowerMisc(api, scene, player) {
    setupMower(scene, player);
    if (player.hitstun || player.freeze || player.mowerRamming || player.mowerLaunching) return;
    if (player.mowerState === 'ride') {
        stopRide(player);
        return;
    }
    if (player.mowerState === 'plow') stopPlow(scene, player);
    if (player.mowerState === 'ready') startRide(scene, player);
}

function lawnmowerDirAbility(api, scene, player, direction, currentTime, victim) {
    setupMower(scene, player);
    const doubleTap = currentTime - player.lastTap[direction] < MOWER.doubleTapMs || player.isBot;
    player.lastTap[direction] = currentTime;
    if (!doubleTap || player.hitstun || player.freeze || player.mowerRamming) return;
    if (!['ready', 'ride', 'plow'].includes(player.mowerState)) return;
    if (direction === 'up') return tryMowerLaunch(api, scene, player, victim, currentTime);
    if (direction === 'down') return tryCrashRide(api, scene, player, victim, currentTime);
    let ejectArg;
    if (direction === 'left') {
        ejectArg = -1;
    } else {
        ejectArg = 1;
    }
    if (player.mowerState === 'ride') return tryMowerRam(api, scene, player, ejectArg, currentTime);
    eject(api, scene, player, victim, ejectArg);
}

const MOWER_LAUNCH = {
    chargeMs: 500,
    tilt: Math.PI / 4,
    rate: { from: 0.8, to: 2.4 },
    speed: 1500,
    fastMs: 320,
    curveMs: 450,
    curveFallSpeed: 180,
    curveSpeedScale: 0.2,
    hitRange: 100,
    minDot: 0.3,
    hit: {
        damage: 0.18,
        plankDamage: 0,
        hitstun: 500,
        hitFreeze: 120,
        sound: 'slamimpact',
        knockback: { x: 950, y: 950 },
        decelerateAfter: target => 500 * target.KBmultiplier,
        resetCombo: false
    },
    dirtFrequency: { from: 25, to: 250 },
    sparkFrequency: { from: 120, to: 8 },
    sparks: {
        speed: { min: 180, max: 420 },
        gravityY: 500,
        scale: { start: 1.3, end: 0.2 },
        alpha: { start: 1, end: 0 },
        tint: [0xffd700, 0xffc400, 0xfff08a],
        lifespan: 380,
        quantity: 2,
        emitting: false
    }
};

function mowerLaunchEmitters(scene, facing) {
    let back;
    if (facing > 0) {
        back = { min: 170, max: 250 };
    } else {
        back = { min: 290, max: 370 };
    }
    let wide;
    if (facing > 0) {
        wide = { min: 130, max: 290 };
    } else {
        wide = { min: 250, max: 410 };
    }
    const dirt = scene.add.particles(0, 0, '__WHITE', { ...DIRT, angle: back });
    const sparks = scene.add.particles(0, 0, '__WHITE', { ...MOWER_LAUNCH.sparks, angle: wide });
    scene.objs.add(dirt);
    scene.objs.add(sparks);
    return { dirt, sparks };
}

function tryMowerLaunch(api, scene, player, victim, currentTime) {
    if (player.hitstun || player.freeze || player.mowerLaunching) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const riding = player.mowerState === 'ride';
    if (riding) stopEngine(player, { quiet: true });
    if (player.mowerState === 'plow') stopPlow(scene, player);
    const facing = facingOf(player);
    player.lastDir = { x: facing, y: 0 };
    player.mowerState = 'launch';
    player.mowerLaunching = true;
    player.isUsingSideAbility = true;
    player.canAttack = false;
    if (riding) {
        updateMowerDirt(player, facing, false);
        showRideMower(player, true);
        poseRideMower(player, facing, 0);
    } else {
        showHeldMower(player);
    }
    const engine = scene.sound.add('lawnmower-loop', { volume: MOWER.engineVolume, loop: true, rate: MOWER_LAUNCH.rate.from });
    engine.play();
    const { dirt, sparks } = mowerLaunchEmitters(scene, facing);
    dirt.setFrequency(MOWER_LAUNCH.dirtFrequency.from);
    sparks.setFrequency(MOWER_LAUNCH.sparkFrequency.from, MOWER_LAUNCH.sparks.quantity);
    dirt.start();
    sparks.start();
    const aim = { x: facing * Math.cos(MOWER_LAUNCH.tilt), y: -Math.sin(MOWER_LAUNCH.tilt) };
    const startedAt = scene.time.now;
    let phase = 'charge';
    let dashStartedAt = 0;
    let landed = false;
    let rideMounted = riding;

    const stopEffects = () => {
        engine.stop();
        engine.destroy();
        dirt.stop();
        sparks.stop();
        scene.time.delayedCall(MOWER_LAUNCH.sparks.lifespan, () => {
            dirt.destroy();
            sparks.destroy();
        });
    };
    const blowUpRide = () => {
        if (!rideMounted) return;
        rideMounted = false;
        const mowerAt = { x: player.mower.x, y: player.mower.y };
        player.noGrassTrail = false;
        player.renderLiftY = 0;
        player.mowerBoostUntil = 0;
        player.mower.setRotation(0);
        if (!player.hitstun) player.setRotation(0);
        startCord(scene, player, { quiet: true });
        api.spawnExplosion(scene, mowerAt, 0.9);
        api.triggerScreenShake(scene, 6, 200);
        scene.sound.play('explosion');
    };
    const finish = () => {
        removeUpdate();
        blowUpRide();
        player.mower.setRotation(0);
        player.mowerLaunching = false;
        player.isUsingSideAbility = false;
        player.afterimage = false;
        player.canAttack = true;
        player.body.setAllowGravity(true);
    };
    const abortCharge = () => {
        stopEffects();
        player.mowerState = 'ready';
        if (rideMounted) {
            rideMounted = false;
            player.mowerState = 'ride';
            if (!player.hitstun) player.setRotation(0);
            wreckMower(api, scene, player);
        }
        finish();
    };
    const launch = () => {
        phase = 'dash';
        dashStartedAt = scene.time.now;
        stopEffects();
        if (rideMounted) {
            scene.sound.play('whoosh');
        } else {
            const mowerAt = { x: player.mower.x, y: player.mower.y };
            startCord(scene, player, { quiet: true });
            player.mower.setRotation(0);
            api.spawnExplosion(scene, mowerAt, 0.9);
            api.triggerScreenShake(scene, 6, 200);
            scene.sound.play('explosion');
        }
        player.afterimage = true;
        player.body.setAllowGravity(false);
        api.startDashTrail(player, MOWER_LAUNCH.fastMs);
    };
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        const now = scene.time.now;
        if (!player.active || player.hitstun) {
            if (phase === 'charge') abortCharge();
            else finish();
            return;
        }
        if (phase === 'charge') {
            const t = Math.min(1, (now - startedAt) / MOWER_LAUNCH.chargeMs);
            if (rideMounted) {
                poseRideMower(player, facing, MOWER_LAUNCH.tilt * Math.min(1, t * 2));
            } else {
                player.mower.setRotation(-facing * MOWER_LAUNCH.tilt * Math.min(1, t * 2));
                let origin;
                if (facing > 0) {
                    origin = MOWER.heldArm.x;
                } else {
                    origin = 1 - MOWER.heldArm.x;
                }
                player.mower.setOrigin(origin, MOWER.heldArm.y)
                    .setPosition(player.x + facing * MOWER.heldOffset.x, player.y + MOWER.heldOffset.y)
                    .setFlipX(facing < 0);
            }
            const backX = player.x - facing * 10;
            const backY = player.body.bottom - 10;
            dirt.setPosition(backX, backY);
            sparks.setPosition(backX, backY);
            const lerp = (from, to) => Math.round(from + (to - from) * t);
            dirt.setFrequency(lerp(MOWER_LAUNCH.dirtFrequency.from, MOWER_LAUNCH.dirtFrequency.to));
            sparks.setFrequency(lerp(MOWER_LAUNCH.sparkFrequency.from, MOWER_LAUNCH.sparkFrequency.to), MOWER_LAUNCH.sparks.quantity);
            engine.setRate(MOWER_LAUNCH.rate.from + (MOWER_LAUNCH.rate.to - MOWER_LAUNCH.rate.from) * t);
            player.setVelocity(0, Math.min(player.body.velocity.y, 0));
            if (t >= 1) launch();
            return;
        }
        const elapsed = now - dashStartedAt;
        if (rideMounted) poseRideMower(player, facing, MOWER_LAUNCH.tilt);
        if (elapsed < MOWER_LAUNCH.fastMs && !landed) {
            player.setVelocity(aim.x * MOWER_LAUNCH.speed, aim.y * MOWER_LAUNCH.speed);
            const bypass = { ignoreCanAttack: true, direction: aim, minDot: MOWER_LAUNCH.minDot };
            const foe = api.getEnemies(scene, player).find(enemy =>
                api.attackIsElligible(player, enemy, MOWER_LAUNCH.hitRange, { ...bypass, silent: true, showHitbox: true }));
            if (foe && api.strike(scene, player, foe, { ability: true, ...MOWER_LAUNCH.hit, range: MOWER_LAUNCH.hitRange, bypass, direction: aim, singleTarget: true })) {
                landed = true;
                dashStartedAt = now - MOWER_LAUNCH.fastMs;
                api.clearQueuedStunTimers(scene, player, foe);
                blowUpRide();
            }
            return;
        }
        const curve = Math.min(1, (elapsed - MOWER_LAUNCH.fastMs) / MOWER_LAUNCH.curveMs);
        const eased = 1 - (1 - curve) * (1 - curve);
        const speedScale = 1 - (1 - MOWER_LAUNCH.curveSpeedScale) * eased;
        const rise = 1 - eased;
        player.setVelocity(
            aim.x * MOWER_LAUNCH.speed * speedScale,
            aim.y * MOWER_LAUNCH.speed * speedScale * rise + MOWER_LAUNCH.curveFallSpeed * curve * curve
        );
        if (curve >= 1) finish();
    });
}

const CRASH_RIDE = {
    fallSpeed: 1100,
    keepX: 0.4,
    reach: { x: 80, below: 110, above: 10 },
    grindRange: 130,
    grindMs: 450,
    tickMs: 50,
    chipDamage: 0.012,
    jitter: 8,
    maxFallMs: 1500,
    bounce: 350,
    sideOffset: 38,
    dropY: 10,
    rebound: { x: 320, y: 380 },
    explosion: { ...PLOW_EXPLOSION, damage: 0.2 + MOWER_EXPLOSION_BONUS_DAMAGE, force: 500 }
};

function tryCrashRide(api, scene, player, victim, currentTime) {
    if (player.hitstun || player.freeze || player.crashRiding || isGrounded(player)) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    if (player.mowerState === 'plow') stopPlow(scene, player);
    if (player.mowerState !== 'ride') startRide(scene, player);
    player.crashRiding = true;
    player.noSpeedStretch = true;
    if (player.squash) player.squash.motion = 0;
    player.renderLiftY = 0;
    player.isUsingSideAbility = true;
    player.afterimage = true;
    scene.sound.play('whoosh');
    const startedAt = scene.time.now;
    let grind = null;

    const finish = () => {
        removeUpdate();
        setGrindFloat(scene, player, false);
        player.body.setAllowGravity(true);
        player.crashRiding = false;
        player.noSpeedStretch = false;
        player.mower.setRotation(0);
        if (player.mowerState === 'ride') player.renderLiftY = MOWER.rideLift;
        player.isUsingSideAbility = false;
        player.afterimage = false;
    };
    const explodeOn = foe => {
        grindExplosion(api, scene, player, foe, {
            ability: true,
            ...CRASH_RIDE.explosion,
            direction: { x: Math.sign(foe.x - player.x) || facingOf(player), y: 0 }
        });
        stopRide(player, 'ready', { quiet: true });
        startCord(scene, player);
        player.setVelocity(player.body.velocity.x, -CRASH_RIDE.bounce);
        finish();
    };
    const findFoeBelow = () => api.getEnemies(scene, player).find(foe => {
        if (!foe.active || api.isInvincible(foe)) return false;
        const dy = foe.y - player.y;
        return Math.abs(foe.x - player.x) <= CRASH_RIDE.reach.x && dy <= CRASH_RIDE.reach.below && dy >= -CRASH_RIDE.reach.above;
    });
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        const now = scene.time.now;
        if (!player.active || player.hitstun || player.mowerState !== 'ride') {
            finish();
            return;
        }
        if (grind) {
            player.setVelocity(0, 0);
            if (now < grind.nextTickAt) return;
            grind.nextTickAt = now + CRASH_RIDE.tickMs;
            const contact = grindTick(api, scene, player, grind.foe, grind.lastContactAt, {
                ability: true,
                range: CRASH_RIDE.grindRange,
                chipDamage: CRASH_RIDE.chipDamage,
                hitstun: CRASH_RIDE.tickMs * 3,
                freeze: CRASH_RIDE.tickMs * 2,
                eligibility: { allowTargetBelow: true, ignoreFacing: true }
            });
            if (contact === null) {
                grind = null;
                player.body.setAllowGravity(true);
                setGrindFloat(scene, player, false);
                return;
            }
            grind.lastContactAt = now;
            jitterVictim(grind.foe, CRASH_RIDE.jitter, CRASH_RIDE.tickMs * 2);
            if (now - grind.startedAt >= CRASH_RIDE.grindMs) explodeOn(grind.foe);
            return;
        }
        const foe = findFoeBelow();
        if (foe) {
            grind = { foe, startedAt: now, nextTickAt: now, lastContactAt: 0 };
            player.body.setAllowGravity(false);
            player.setVelocity(0, 0);
            scene.sound.play('slamimpact');
            return;
        }
        if (isGrounded(player)) {
            const facing = facingOf(player);
            api.spawnDirtBurst(scene, player.x - facing * CRASH_RIDE.sideOffset, player.body.bottom, 10, 4, 7, 1.2);
            api.spawnGroundImpact(scene, player, 0, -1);
            scene.sound.play('swosh');
            stopRide(player, 'ready', { quiet: true });
            player.setVelocity(-facing * CRASH_RIDE.rebound.x, -CRASH_RIDE.rebound.y);
            finish();
            return;
        }
        if (now - startedAt > CRASH_RIDE.maxFallMs) {
            finish();
            return;
        }
        player.setVelocity(player.body.velocity.x * CRASH_RIDE.keepX, CRASH_RIDE.fallSpeed);
    });
}

const RAM_KNOCKBACK = { normal: 1 / 1.5, explode: 1.3 };

const MOWER_RAM = {
    chargeMs: 800,
    ring: { from: 60, to: 10, lineWidth: 3, color: 0xff6a1a, alpha: { from: 0.35, to: 0.95 } },
    rate: { from: 0.9, to: 2.2, revDownTo: 1 },
    speed: 1150,
    speedUpPerRam: 1.15,
    dashMs: 520,
    maxTilt: Math.PI * 40 / 180,
    tiltRiseMs: 420,
    crashMs: 90,
    missLagMs: 250,
    missSlide: 0.35,
    reach: { x: 75, y: 55 },
    rebound: { x: 840, y: 560 },
    reboundGravity: 1500,
    reboundTilt: Math.PI * 60 / 180,
    reboundLandTilt: Math.PI * 25 / 180,
    reboundMaxMs: 700,
    landLagMs: 300,
    explosionScale: 0.8,
    shake: { intensity: 6, ms: 200 },
    hitsToExplode: 3,
    hit: {
        damage: 0.14,
        plankDamage: 0.1,
        hitstun: 450,
        hitFreeze: 100,
        sound: 'lawnmower-crash',
        knockback: { x: 950 * RAM_KNOCKBACK.normal, y: 950 * RAM_KNOCKBACK.normal },
        decelerateAfter: target => 450 * target.KBmultiplier,
        resetCombo: false
    },
    explodeHit: {
        damage: 0.14 + MOWER_EXPLOSION_BONUS_DAMAGE,
        hitFreeze: 140,
        sound: 'explosion',
        knockback: { x: 1200 * RAM_KNOCKBACK.explode, y: 1200 * RAM_KNOCKBACK.explode }
    },
    selfLaunch: { x: 750, y: 800, hitstunMs: 650, extraStunMs: 400 }
};

function poseRideMower(player, facing, tilt) {
    const angle = -facing * tilt;
    player.renderLiftY = MOWER.rideLift;
    player.setRotation(angle);
    const centerY = player.y - player.renderLiftY;
    const drop = player.body.bottom + MOWER.rideMowerDrop - centerY;
    player.mower.setOrigin(0.5, 73 / 75)
        .setRotation(angle)
        .setPosition(player.x - drop * Math.sin(angle), centerY + drop * Math.cos(angle))
        .setDepth(player.depth + 1)
        .setFlipX(facing < 0);
}

function ramTarget(api, scene, player, facing) {
    return api.getEnemies(scene, player).find(foe => {
        if (!foe.active || api.isInvincible(foe)) return false;
        const dx = foe.x - player.x;
        if (Math.sign(dx) !== facing && Math.abs(dx) > 10) return false;
        if (Math.abs(dx) > MOWER_RAM.reach.x || Math.abs(foe.y - player.y) > MOWER_RAM.reach.y) return false;
        return !api.isBlockedByWall(player, foe);
    });
}

function shrugOffRamHit(player) {
    player.hitstunUntil = 0;
    player.freezeUntil = 0;
    player.forcedTumble = null;
    player.spinSpeed = 0;
    player.hitPosed = false;
    player.downLaunch = null;
    player.heavyLaunch = false;
    player.setVelocityY(0);
}

function ramHitWall(player, facing) {
    if (facing > 0) return player.body.blocked.right;
    return player.body.blocked.left;
}

function tryMowerRam(api, scene, player, facing, currentTime) {
    if (player.mowerRamming || player.mowerState !== 'ride') return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    player.lastDir = { x: facing, y: 0 };
    player.mowerRamming = true;
    player.mowerRamArmored = true;
    player.isUsingSideAbility = true;
    player.canAttack = false;
    player.noSpeedStretch = true;
    if (player.squash) player.squash.motion = 0;
    stopEngine(player, { quiet: true });
    const engine = scene.sound.add('lawnmower-loop', { volume: MOWER.engineVolume, loop: true, rate: MOWER_RAM.rate.from });
    engine.play();
    const ring = scene.add.circle(player.x, player.y, MOWER_RAM.ring.from)
        .setStrokeStyle(MOWER_RAM.ring.lineWidth, MOWER_RAM.ring.color, MOWER_RAM.ring.alpha.from)
        .setDepth(player.depth + 2);
    scene.objs.add(ring);
    const startedAt = scene.time.now;
    let phase = 'charge';
    let phaseAt = startedAt;
    let crashFrom = 0;
    let reboundAirborne = false;
    let armorSeenHitAt = player.lastHitAt;
    const ramSpeed = MOWER_RAM.speed * Math.pow(MOWER_RAM.speedUpPerRam, player.joyrideHits ?? 0);

    const setPhase = next => {
        phase = next;
        phaseAt = scene.time.now;
    };
    const stopEngineSound = () => {
        if (!engine.isPlaying && !engine.isPaused) return;
        engine.stop();
        engine.destroy();
    };
    const finish = () => {
        removeUpdate();
        stopEngineSound();
        if (ring.active) ring.destroy();
        player.mowerRamming = false;
        player.mowerRamArmored = false;
        player.mowerRamLag = false;
        player.inputLocked = false;
        player.noSpeedStretch = false;
        player.ignoreJumpRelease = false;
        player.body.gravity.y = 0;
        player.isUsingSideAbility = false;
        player.canAttack = true;
        player.afterimage = false;
        if (!player.hitstun) player.setRotation(0);
        if (player.mowerState === 'ride') {
            poseRideMower(player, facingOf(player), 0);
            startEngine(scene, player);
        }
    };
    const explode = (foe, mowerAt) => {
        foe.flash();
        api.landHit(scene, player, foe, {
            ability: true,
            windupPerfectBlock: true,
            armored: true,
            joyride: true,
            ...MOWER_RAM.hit,
            ...MOWER_RAM.explodeHit,
            direction: { x: facing * 0.85, y: -0.5 }
        });
        stopEngineSound();
        stopRide(player, 'ready', { quiet: true });
        startCord(scene, player, { quiet: true });
        api.spawnExplosion(scene, mowerAt, MOWER_RAM.explosionScale);
        api.triggerScreenShake(scene, MOWER_RAM.shake.intensity, MOWER_RAM.shake.ms);
        scene.sound.play('explosion');
        player.setRotation(0);
        player.hitstunUntil = scene.time.now + MOWER_RAM.selfLaunch.hitstunMs;
        api.applyKnockback(scene, player, -facing * MOWER_RAM.selfLaunch.x, -MOWER_RAM.selfLaunch.y, { noDeathRay: true, fixedLaunch: true });
        startTumble(player, -facing, MOWER_RAM.selfLaunch.hitstunMs);
        api.applyStun(scene, player, MOWER_RAM.selfLaunch.hitstunMs + MOWER_RAM.selfLaunch.extraStunMs);
        finish();
    };
    const collide = foe => {
        const mowerAt = { x: player.mower.x, y: player.mower.y };
        let landed = false;
        if (foe) {
            foe.flash();
            const nextHits = (player.joyrideHits ?? 0) + 1;
            if (nextHits >= MOWER_RAM.hitsToExplode) {
                explode(foe, mowerAt);
                return;
            }
            landed = api.landHit(scene, player, foe, {
                ability: true,
                windupPerfectBlock: true,
                armored: true,
                joyride: true,
                ...MOWER_RAM.hit,
                direction: { x: facing * 0.85, y: -0.5 }
            });
        }
        if (landed) player.joyrideHits = (player.joyrideHits ?? 0) + 1;
        if (landed || !foe) scene.sound.play('cannonexplosion');
        if (!foe) scene.sound.play('lawnmower-crash');
        player.mowerRamArmored = false;
        stopEngineSound();
        api.triggerScreenShake(scene, MOWER_RAM.shake.intensity / 2, MOWER_RAM.shake.ms);
        player.afterimage = false;
        player.mowerRamLag = true;
        player.inputLocked = true;
        player.inputLockReleasableAt = Infinity;
        player.releaseInputLock = null;
        player.ignoreJumpRelease = true;
        player.body.gravity.y = MOWER_RAM.reboundGravity;
        player.setVelocity(-facing * MOWER_RAM.rebound.x, -MOWER_RAM.rebound.y);
        setPhase('rebound');
    };
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        const now = scene.time.now;
        const elapsed = now - phaseAt;
        const armored = player.mowerRamArmored;
        if (armored && player.lastHitAt !== armorSeenHitAt) {
            armorSeenHitAt = player.lastHitAt;
            shrugOffRamHit(player);
            player.afterimage = phase !== 'charge';
        }
        if (!player.active || player.hitstun) {
            finish();
            return;
        }
        if (phase === 'charge') {
            if (player.mowerState !== 'ride') {
                finish();
                return;
            }
            const t = Math.min(1, elapsed / MOWER_RAM.chargeMs);
            ring.setPosition(player.x, player.y - player.renderLiftY)
                .setRadius(MOWER_RAM.ring.from + (MOWER_RAM.ring.to - MOWER_RAM.ring.from) * t)
                .setStrokeStyle(MOWER_RAM.ring.lineWidth, MOWER_RAM.ring.color,
                    MOWER_RAM.ring.alpha.from + (MOWER_RAM.ring.alpha.to - MOWER_RAM.ring.alpha.from) * t);
            engine.setRate(MOWER_RAM.rate.from + (MOWER_RAM.rate.to - MOWER_RAM.rate.from) * t);
            player.setVelocity(0, Math.min(player.body.velocity.y, 0));
            poseRideMower(player, facing, 0);
            if (t < 1) return;
            ring.destroy();
            player.afterimage = true;
            api.startDashTrail(player, MOWER_RAM.dashMs);
            scene.sound.play('whoosh');
            setPhase('dash');
            return;
        }
        if (phase === 'dash') {
            if (player.mowerState !== 'ride') {
                finish();
                return;
            }
            const rise = Math.min(1, elapsed / MOWER_RAM.tiltRiseMs);
            crashFrom = MOWER_RAM.maxTilt * (1 - (1 - rise) * (1 - rise));
            player.setVelocityX(facing * ramSpeed);
            poseRideMower(player, facing, crashFrom);
            api.cutNearbyGrass(scene, player.x, player.y, MOWER.rideCutRange, player);
            const foe = ramTarget(api, scene, player, facing);
            if (foe || ramHitWall(player, facing)) {
                collide(foe);
                return;
            }
            if (elapsed >= MOWER_RAM.dashMs) {
                player.afterimage = false;
                setPhase('crash');
            }
            return;
        }
        if (phase === 'crash') {
            if (player.mowerState !== 'ride') {
                finish();
                return;
            }
            const t = Math.min(1, elapsed / MOWER_RAM.crashMs);
            player.setVelocityX(facing * ramSpeed * MOWER_RAM.missSlide);
            poseRideMower(player, facing, crashFrom * (1 - t * t));
            if (t < 1) return;
            if (isGrounded(player)) {
                api.spawnDirtBurst(scene, player.x + facing * 30, player.body.bottom, 8, 3, 6, 1);
                api.spawnGroundImpact(scene, player, 0, -1, 0.6);
            }
            player.mowerRamArmored = false;
            player.inputLocked = true;
            player.inputLockReleasableAt = Infinity;
            player.releaseInputLock = null;
            setPhase('missLag');
            return;
        }
        if (phase === 'missLag') {
            const revDown = Math.min(1, elapsed / MOWER_RAM.missLagMs);
            engine.setRate(MOWER_RAM.rate.to + (MOWER_RAM.rate.revDownTo - MOWER_RAM.rate.to) * revDown);
            player.setVelocityX(facing * ramSpeed * MOWER_RAM.missSlide * (1 - Math.min(1, elapsed / MOWER_RAM.missLagMs)));
            if (player.mowerState === 'ride') poseRideMower(player, facing, 0);
            if (elapsed >= MOWER_RAM.missLagMs) finish();
            return;
        }
        if (phase === 'rebound') {
            const grounded = isGrounded(player);
            if (!reboundAirborne && grounded) player.setVelocityY(-MOWER_RAM.rebound.y);
            if (!grounded) reboundAirborne = true;
            const landed = reboundAirborne && grounded;
            if (!landed && elapsed >= MOWER_RAM.reboundMaxMs) {
                player.setRotation(0);
                if (player.mowerState === 'ride') poseRideMower(player, facing, 0);
                finish();
                return;
            }
            const push = 1 - Math.min(1, elapsed / MOWER_RAM.reboundMaxMs);
            player.setVelocityX(-facing * MOWER_RAM.rebound.x * push);
            const arc = Phaser.Math.Clamp((player.body.velocity.y + MOWER_RAM.rebound.y) / (2 * MOWER_RAM.rebound.y), 0, 1);
            let settle = 0;
            if (reboundAirborne) settle = arc * arc * (3 - 2 * arc);
            const tilt = MOWER_RAM.reboundTilt + (MOWER_RAM.reboundLandTilt - MOWER_RAM.reboundTilt) * settle;
            if (player.mowerState === 'ride') poseRideMower(player, facing, tilt);
            else player.setRotation(-facing * tilt);
            if (!landed) return;
            player.setVelocityX(0);
            player.setRotation(0);
            if (player.mowerState === 'ride') poseRideMower(player, facing, 0);
            player.body.gravity.y = 0;
            player.ignoreJumpRelease = false;
            api.spawnDirtBurst(scene, player.x, player.body.bottom, 8, 3, 6, 1);
            setPhase('landLag');
            return;
        }
        player.setVelocityX(0);
        if (player.mowerState === 'ride') poseRideMower(player, facing, 0);
        if (elapsed >= MOWER_RAM.landLagMs) finish();
    });
}

function lawnmowerClippings(api, scene, player, victim) {
    setupMower(scene, player);
    const now = scene.time.now;
    if (player.hitstun || player.freeze || player.clippings < 1 || isWithoutMower(player) || player.mowerRamming) return;
    if (now < player.nextClippingsTime) return;
    player.nextClippingsTime = now + CLIPPINGS.cooldownMs;
    player.clippings -= 1;
    scene.sound.play('whoosh');
    const facing = facingOf(player);
    for (let i = 0; i < CLIPPINGS.perSpray; i++) {
        const spread = (i / (CLIPPINGS.perSpray - 1) - 0.5) * 2 * CLIPPINGS.spreadDeg;
        const angle = Phaser.Math.DegToRad(spread + Phaser.Math.Between(-4, 4));
        throwClipping(api, scene, player, victim, Math.cos(angle) * facing, Math.sin(angle));
    }
}

function throwClipping(api, scene, player, victim, dirX, dirY) {
    const clipping = scene.add.rectangle(
        player.x + dirX * 30, player.y + 5, CLIPPINGS.size, CLIPPINGS.size / 2, CLIPPINGS.color
    ).setDepth(player.depth + 1).setRotation(Math.atan2(dirY, dirX));
    scene.physics.add.existing(clipping);
    clipping.body.setAllowGravity(false);
    clipping.body.setVelocity(dirX * CLIPPINGS.speed, dirY * CLIPPINGS.speed);
    scene.objs.add(clipping);

    const remove = () => {
        if (!clipping.active) return;
        colliders.forEach(collider => collider.destroy());
        timer.remove(false);
        clipping.destroy();
    };
    const colliders = [
        scene.physics.add.collider(clipping, api.getMapPlatforms(scene), remove),
        ...api.overlapEnemies(scene, clipping, player, foe => {
            if (api.isInvincible(foe)) return;
            hitWithSpray(api, scene, player, foe, Math.sign(dirX));
            remove();
        })
    ];
    const curveDown = () => {
        clipping.body.setAllowGravity(true);
        clipping.body.setGravityY(CLIPPINGS.fall.gravity);
        clipping.body.setDragX(CLIPPINGS.fall.drag);
        timer = scene.time.delayedCall(CLIPPINGS.fall.ms, remove);
    };
    let timer = scene.time.delayedCall(CLIPPINGS.straightMs, curveDown);
}

function hitWithSpray(api, scene, player, foe, side) {
    const stunnedUntil = foe.hitstunUntil ?? 0;
    foe.flash();
    api.landHit(scene, player, foe, {
        ability: true,
        damage: CLIPPINGS.damage,
        plankDamage: 0,
        shieldCost: 0,
        hitstun: 0,
        hitstunGrowth: false,
        sound: 'anyhit',
        resetCombo: false,
        ranged: true,
        onHit: () => {
            foe.hitstunUntil = Math.max(foe.hitstunUntil, stunnedUntil);
            foe.sprayHits = (foe.sprayHits ?? 0) + 1;
            if (foe.sprayHits % CLIPPINGS.push.everyHits === 0) pushWithSpray(scene, foe, side);
        }
    });
}

function pushWithSpray(scene, foe, side) {
    const { x, y, maxX, maxY, ms } = CLIPPINGS.push;
    if (foe.hitstunUntil > scene.time.now) return;
    const velocity = foe.body.velocity;
    const awaySpeed = Math.max(0, velocity.x * side);
    const upSpeed = Math.max(0, -velocity.y);
    foe.setVelocity(
        side * Math.max(awaySpeed, Math.min(maxX, awaySpeed + x)),
        -Math.max(upSpeed, Math.min(maxY, upSpeed + y))
    );
    foe.blockPushUntil = scene.time.now + ms;
}

function updateMowerDirt(player, facing, active) {
    for (const side of [1, -1]) {
        const emitter = player.mowerDirt[side];
        const on = active && side === facing;
        if (on) {
            emitter.setPosition(player.x + facing * MOWER.backWheel.x, player.y + MOWER.backWheel.y);
            if (!emitter.emitting) emitter.start();
        } else if (emitter.emitting) {
            emitter.stop();
        }
    }
}

function holdClippings(api, scene, player, victim) {
    if (player.isBot || player.blocking || player.ledge) return;
    const input = scene.playerInputs?.[player.slot];
    let heldDirection;
    if (input?.ability) {
        if (input.up) {
            heldDirection = 'up';
        } else if (input.down) {
            heldDirection = 'down';
        } else {
            heldDirection = null;
        }
    } else {
        heldDirection = null;
    }
    if (heldDirection && heldDirection !== player.mowerHeldAbilityDirection) {
        player.lastTap[heldDirection] = scene.time.now - 1;
        lawnmowerDirAbility(api, scene, player, heldDirection, scene.time.now, victim);
    }
    player.mowerHeldAbilityDirection = heldDirection;
    if (!input?.ability || input.left || input.right || heldDirection) return;
    lawnmowerClippings(api, scene, player, victim);
}

function updateLawnmower(api, scene, player, victim) {
    if (!isMower(player)) return;
    updateResistanceShield(scene, player, 'timeclock');
    setupMower(scene, player);
    player.mowerApi = api;
    holdClippings(api, scene, player, victim);
    const now = scene.time.now;
    const facing = facingOf(player);

    if (player.mowerState === 'cord' && now >= player.mowerCordUntil) player.mowerState = 'ready';
    if (player.mowerState === 'dismounted' && now >= player.mowerRemountAt) player.mowerState = 'ready';
    if (player.mowerState === 'ready' && grinderCanResume(scene, player)) startPlow(api, scene, player, victim);
    let holdGrinderInPlaceArg;
    if (player.mowerState === 'plow') {
        holdGrinderInPlaceArg = player.plowLastContactAt;
    } else {
        holdGrinderInPlaceArg = 0;
    }
    holdGrinderInPlace(scene, player, holdGrinderInPlaceArg);

    if (player.mowerState === 'ride') {
        if (!player.mowerRamArmored && (player.hitstun || player.freeze || !player.active)) {
            wreckMower(api, scene, player);
            updateMowerDirt(player, facing, false);
            return;
        }
        let boost;
        if (now < player.mowerBoostUntil) {
            boost = MOWER.boost;
        } else {
            boost = 1;
        }
        player.movementSpeed = player.baseMovementSpeed * player.playerSpeedScaling * MOWER.rideSpeed * boost;
        const running = boost > 1 ||
            Math.abs(player.body.velocity.x) > player.baseMovementSpeed * MOWER.rideRunSpeed;
        showRideMower(player, running);
        if (player.mowerRamming) {
            updateMowerDirt(player, facing, false);
            return;
        }
        if (player.crashRiding) {
            player.mower.setOrigin(0.5, 0.5)
                .setRotation(facing * Math.PI / 2)
                .setPosition(player.x - facing * CRASH_RIDE.sideOffset, player.y + CRASH_RIDE.dropY)
                .setDepth(player.depth + 1)
                .setFlipX(facing < 0);
        } else {
            player.mower.setOrigin(0.5, 73 / 75)
                .setRotation(0)
                .setPosition(player.x, player.body.bottom + MOWER.rideMowerDrop)
                .setDepth(player.depth + 1)
                .setFlipX(facing < 0);
        }
        api.cutNearbyGrass(scene, player.x, player.y, MOWER.rideCutRange, player);
        ridePush(api, scene, player, victim);
    } else if (player.mowerState === 'plow' || player.mowerState === 'ready') {
        if (player.mower.texture.key !== 'lawnmower-held' || !player.mower.visible) showHeldMower(player);
        let originValue;
        if (facing > 0) {
            originValue = MOWER.heldArm.x;
        } else {
            originValue = 1 - MOWER.heldArm.x;
        }
        player.mower.setOrigin(originValue, MOWER.heldArm.y)
            .setPosition(player.x + facing * MOWER.heldOffset.x, player.y + MOWER.heldOffset.y)
            .setDepth(player.depth + 1)
            .setFlipX(facing < 0);
    }
    updateMowerDirt(player, facing, player.mowerState === 'plow' && !player.ledge && !player.smack && !player.smackedBy);

    updatePullCord(player);
}

function updatePullCord(player) {
    const cordOut = player.mowerState === 'cord' || player.mowerState === 'dismounted';
    if (cordOut) {
        player.idleWeaponTexture = 'pullcord';
        return;
    }
    if (player.idleWeaponTexture !== 'pullcord') return;
    player.idleWeaponTexture = null;
    if (!player.isAttacking) player.atk.setVisible(false);
}


function lawnmowerMeter(scene, player) {
    if (!isMower(player)) return null;
    const now = scene.time.now;
    const clips = `CLIPS ${player.clippings ?? 0}`;
    if (player.mowerState === 'cord') {
        const remaining = Math.max(0, player.mowerCordUntil - now);
        return {
            progress: 1 - remaining / (player.mowerCordMs ?? MOWER.cordMs),
            color: 0x777777,
            text: `PULL CORD ${Math.ceil(remaining / 1000)}s  ${clips}`,
            textColor: '#bbbbbb'
        };
    }
    if (player.mowerState === 'dismounted') {
        const remaining = Math.max(0, player.mowerRemountAt - now);
        return {
            progress: 1 - remaining / MOWER.wreckRemountMs,
            color: 0x777777,
            text: `REMOUNTING  ${clips}`,
            textColor: '#bbbbbb'
        };
    }
    let label;
    if (player.mowerState === 'ride') {
        label = `RIDING  RAMS ${player.joyrideHits ?? 0}/${MOWER_RAM.hitsToExplode}`;
    } else if (player.mowerState === 'plow') {
        label = 'PLOWING';
    } else if (player.mowerState === 'launch') {
        label = 'LAUNCHING';
    } else {
        label = 'MOWER READY';
    }
    return { progress: 1, color: MOWER.meterColor, text: `${label}  ${clips}`, textColor: '#ffffff' };
}

function silenceLawnmower(scene, player) {
    if (!isMower(player) || !player.mower) return;
    player.plowEvent?.remove(false);
    player.plowEvent = null;
    stopEngine(player, { quiet: true });
    player.mowerEndSFX.stop();
    for (const engine of player.ejectEngines ?? []) engine.stop();
    updateMowerDirt(player, facingOf(player), false);
}

function forVariant(lawnmower, landscaper) {
    return (api, scene, attacker, ...rest) => {
        if (attacker.variant === 'LAWNMOWER') {
            return lawnmower(api, scene, attacker, ...rest);
        }
        return landscaper(api, scene, attacker, ...rest);
    };
}

export default {
    spikeAnimation: () => 'scytheatk',
    variantDemoAnimations: {
        LANDSCAPER: ['scytheatk', 'scytheatktilt'],
        LAWNMOWER: ['pullcord', { prop: 'lawnmower-held', ms: 1400 }]
    },
    variantDemoIdle: { LAWNMOWER: 'pullcord' },
    variantDemoProps: {
        LAWNMOWER: [{
            texture: 'lawnmower-held',
            x: MOWER.heldOffset.x,
            y: MOWER.heldOffset.y,
            originX: MOWER.heldArm.x,
            originY: MOWER.heldArm.y,
            scale: MOWER.scale
        }]
    },
    armColor: 0x1e1e1e,
    hitSounds: {
        light: ['axeslash1', 'axeslash2'],
        finisher: 'scythethirdhitsfx'
    },
    grassCutResistance: GRASS_CUT_RESISTANCE,
    variantStats: {
        LANDSCAPER: { impact: { style: 'sharp', tiltUp: 65 }, onLandedHit: spurtHitSeeds, onCutGrass: queueGrassClipping, grassTrail: false, comboLength: LANDSCAPER_SWING.comboLength, attackCooldown: LANDSCAPER_SWING.attackCooldown, chargedHit: { range: LANDSCAPER_SWING.reach } },
        LAWNMOWER: { grassCutResistance: false, armColor: 0x303b00 }
    },
    variantAttackSpriteScales: { LANDSCAPER: 1.35 },
    aerialVariants: ['LANDSCAPER'],
    rightFacingAttackSprites: ['pullcord'],
    textureAttackSpriteOffsets: { pullcord: { x: 18, y: 20 } },
    toggleAttackVariants: ['LAWNMOWER'],
    miscVariants: ['LAWNMOWER'],
    handleMisc: lawnmowerMisc,
    abilityMeter: lawnmowerMeter,
    onMatchEnd: silenceLawnmower,
    handleAttack: forVariant(lawnmowerAttack, (api, scene, attacker, victim) =>
        tryAttack2(api, scene, attacker, victim, 'scytheatk', 'scytheatk')),
    upAbilityVariants: ['LANDSCAPER', 'LAWNMOWER'],
    downAbilityVariants: ['LANDSCAPER', 'LAWNMOWER'],
    handleDirAbility: forVariant(lawnmowerDirAbility, (api, scene, attacker, direction, currentTime, victim) => {
        if (direction === 'up') return tryUpReap(api, scene, attacker, victim, currentTime);
        if (direction === 'down') return tryWhirlDrop(api, scene, attacker, currentTime);
        return tryGruelingSlam(api, scene, attacker, victim, direction, currentTime);
    }),
    handleNeutralAbility: malevolentPlantation,
    variantNeutralAbilities: { LANDSCAPER: malevolentPlantation, LAWNMOWER: lawnmowerClippings },
    update: forVariant(updateLawnmower, (api, scene, player) => {
        updateResistanceShield(scene, player);
        updatePlantationCharge(api, scene, player);
    }),
    handleHorizantalLightAttack: forVariant(lawnmowerAttack, (api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0.6, 1, 600)),
    handleDownLightAttack: forVariant(lawnmowerAttack, (api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0, 2, 300)),
    handleUpLightAttack: forVariant(lawnmowerAttack, (api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0, 0.88, 300))
};
