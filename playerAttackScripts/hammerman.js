// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { SIDE_SPECIAL_POWER } from '../gameSettings.js';
import { planksLastForever } from '../modifiers.js';

function attackAnim(attacker) {
    if (attacker.variant === 'SLEDGEHAMMER') {
        return 'sledgehammeratk';
    }
    return 'hammeratk';
}

function attack(api, scene, attacker, victim) {
    const animKey = attackAnim(attacker);
    tryAttack3(api, scene, attacker, victim, animKey, animKey);
}

// No tilt sheet yet, so tilts reuse the swing sprite; the swosh is what gives them away.
// SLEDGEHAMMER has no tilts: tilting just does his normal swing.
function tilt(api, scene, attacker, victim, xMul, yMul, kbTime) {
    if (attacker.variant === 'SLEDGEHAMMER') return attack(api, scene, attacker, victim);
    api.tiltAttack(scene, attacker, victim, {
        animKey: 'hammeratk', kb: 0.035, xMul, yMul,
        range: 120, freeze: 80, sfx: 'swosh', kbTime
    });
}

const neutralSpecial = () => {};
function destroyPlank(api, scene, plank) {
    if (!plank.active) return;
    plank.expireEvent?.remove(false);
    scene.planks.remove(plank, false, false);
    api.spawnDirtBurst(
        scene,
        plank.x,
        plank.y,
        12,
        3,
        7,
        1.3,
        [0xFFFFFF, 0xF0F0F0, 0xDCDCDC],
        180,
        320,
        false
    );
    plank.destroy();
    scene.sound.play('plankbreak');
}


function steelPlank(
    api,
    scene,
    attacker,
    { allowChainsawMode = false } = {}
) {
    if (attacker.hitstun || attacker.freeze) return;

    

    if (!attacker.steelPlanks) {
        attacker.steelPlanks = [];
    }

    attacker.steelPlanks = attacker.steelPlanks.filter(p => p.active);

    let maxPlanks;
    if (attacker.variant === 'SLEDGEHAMMER') {
        maxPlanks = 1;
    } else {
        maxPlanks = 2;
    }

    if (attacker.steelPlanks.length >= maxPlanks) return;

    const offset = 60; // Horizontal distance from attacker
    let xPart;
    if (attacker.lastDir.x >= 0) {
        xPart = offset;
    } else {
        xPart = -offset;
    }
    const x = attacker.x + xPart;
    const y = attacker.y - 75;

    const rotated = true;

    let createAnimation;
    if (attacker.variant === 'SLEDGEHAMMER') {
        createAnimation = 'sledgehammerquickslam1';
    } else {
        createAnimation = 'hammeratk';
    }
    api.setAttackSprite(attacker, createAnimation);

    let plankTexture;
    if (attacker.variant === 'SLEDGEHAMMER') {
        plankTexture = 'strongsteel';
    } else {
        plankTexture = 'lightsteel';
    }

    const plank = scene.physics.add.image(x, y, plankTexture);
    api.applySkin(plank, attacker.skin);

    let plankSound;
    if (attacker.variant === 'SLEDGEHAMMER') {
        plankSound = 'thicksteelplank';
    } else {
        plankSound = 'steelplank';
    }

    scene.sound.play(plankSound);

    plank.setOrigin(0.5);
    plank.setAngle(90);
    plank.setDepth(3);


    plank.body.allowGravity = false;
    plank.setImmovable(true);

    plank.body.setSize(10, 200);
    plank.body.setOffset(95, 0);

    if (attacker.variant === 'SLEDGEHAMMER') {
        plank.health = 0.50;
    } else {
        plank.health = 0.13;
    }
    plank.maxHealth = plank.health;
    plank.finalStand = attacker.variant === 'SLEDGEHAMMER';

    plank.owner = attacker;
    scene.objs.add(plank);
    scene.planks.add(plank);
    attacker.steelPlanks.push(plank);
    api.spawnDirtBurst(
        scene,
        plank.x,
        plank.y,
        12,
        3,
        7,
        1.3,
        [0xFFFFFF, 0xF0F0F0, 0xDCDCDC],
        180,
        320,
        false
    );

    let plankDeletionTime;
    if (attacker.variant === 'SLEDGEHAMMER') {
        plankDeletionTime = 20000;
    } else {
        plankDeletionTime = 10000;
    }
    if (!planksLastForever()) {
        plank.expireEvent = scene.time.delayedCall(plankDeletionTime, () => {
            destroyPlank(api, scene, plank);
        });
    }
}

const MALLET_SWING = {
    range: 100,
    damage: 0.20,
    plankDamage: 0.08,
    hitstun: 800,
    hitFreeze: 100,
    victimShake: 8,
    shieldCost: 0.2,
    sound: 'hammerhit',
    knockback: { x: 450, y: 300 },
    decelerateAfter: 1000,
    missSound: 'miss'
};
const SHIELD_BREAK_COST = 1.2;
const SLEDGEHAMMER_SWING = {
    range: 150,
    shieldCost: 0.5,
    armored: true,
    damage: 0.30,
    plankDamage: 0.30,
    hitstun: 400,
    hitFreeze: 100,
    sound: 'sledgehammerhit',
    knockback: { x: 1050, y: 500 },
    decelerateAfter: 1000
};

const SLEDGEHAMMER_SPIKE = {
    animScale: 0.6,
    launchSpeed: 900,
    launchGrowth: true,
    recoveryMs: 700,
    windupSound: 'sledgewhoosh',
    hitstunScale: 2 / 1.7,
    hit: {
        range: SLEDGEHAMMER_SWING.range + 20,
        shieldCost: SHIELD_BREAK_COST,
        damage: SLEDGEHAMMER_SWING.damage,
        plankDamage: SLEDGEHAMMER_SWING.plankDamage,
        hitstun: SLEDGEHAMMER_SWING.hitstun,
        hitstunGrowth: true,
        hitFreeze: SLEDGEHAMMER_SWING.hitFreeze,
        sound: SLEDGEHAMMER_SWING.sound,
        decelerateAfter: 300
    }
};

function hardSwing(api, scene, attacker, target, animKey) {
    api.setAttackSprite(attacker, animKey);
    //short windup before the mallet connects, like veryhardSwing but much quicker.
    api.afterWindup(scene, attacker, 150, () => {
        if (!api.strike(scene, attacker, target, MALLET_SWING)) attacker.combo = 0;
        attacker.canAttack = false;
        api.clearQueuedStunTimers(scene, attacker, target);
    });
    scene.time.delayedCall(250, () => {
        api.hideAttackSprite(attacker);
    });
    scene.time.delayedCall(550, () => {
        attacker.canAttack = true;
    });
}
const SWING_RETRACT = { fromFrame: 13, slowdown: 2, chargedSlowdown: 2.5 };

function slowSwingRetract(attacker, animKey, slowdown = SWING_RETRACT.slowdown) {
    const atk = attacker.atk;
    const sequence = attacker.attackSequence;
    const onUpdate = (anim, frame) => {
        if (anim.key !== animKey || attacker.attackSequence !== sequence) {
            atk.off('animationupdate', onUpdate);
            return;
        }
        if (frame.index < SWING_RETRACT.fromFrame) return;
        atk.anims.msPerFrame *= slowdown;
        atk.off('animationupdate', onUpdate);
    };
    atk.on('animationupdate', onUpdate);
}

const SLEDGE_SWING_TIMING = { hitMs: 800, whooshMs: 750, recoveryMs: 2000 };
const CHARGED_VERYHARDSWING = { startFrame: 7, frameRate: 24, hitMs: 240, recoveryMs: 1500, damage: 0.50 };

function chargedVeryhardSwing(api, scene, attacker, target, animKey) {
    api.setAttackSprite(attacker, animKey);
    attacker.atk.play({ key: animKey, startFrame: CHARGED_VERYHARDSWING.startFrame, frameRate: CHARGED_VERYHARDSWING.frameRate });
    slowSwingRetract(attacker, animKey, SWING_RETRACT.chargedSlowdown);
    attacker.sledgeSwingBusy = true;
    attacker.attackBypassesHitstun = true;
    attacker.sledgeSwingLandsAt = scene.time.now + CHARGED_VERYHARDSWING.hitMs;
    attacker.sledgeSwingRange = SLEDGEHAMMER_SWING.range;
    const swingSequence = attacker.attackSequence;
    scene.sound.play('sledgewhoosh');
    api.afterWindup(scene, attacker, CHARGED_VERYHARDSWING.hitMs, () => {
        if (attacker.attackSequence !== swingSequence) {
            attacker.sledgeSwingBusy = false;
            return;
        }
        const hit = attacker.active && attacker.variant === "SLEDGEHAMMER" &&
            api.strike(scene, attacker, target, { ...SLEDGEHAMMER_SWING, damage: CHARGED_VERYHARDSWING.damage, shieldCost: SHIELD_BREAK_COST,  bypass: { ignoreAttackerStun: true, ignoreCanAttack: true } });
        if (!hit) attacker.combo = 0;
        attacker.canAttack = false;
        attacker.sledgeSwingBusy = false;
        api.clearQueuedStunTimers(scene, attacker, target);
    });
    scene.time.delayedCall(CHARGED_VERYHARDSWING.recoveryMs, () => {
        attacker.canAttack = true;
    });
}

function interruptSwing(api, attacker) {
    attacker.sledgeSwingBusy = false;
    attacker.sledgeSwingLandsAt = 0;
    attacker.combo = 0;
    attacker.isAttacking = false;
    attacker.atk.stop();
    api.hideAttackSprite(attacker);
}

function veryhardSwing(api, scene, attacker, target, animKey) {
    if (api.isChargedAttack(attacker) && api.chargeFraction(attacker) >= 1) return chargedVeryhardSwing(api, scene, attacker, target, animKey);
    api.setAttackSprite(attacker, animKey);
    slowSwingRetract(attacker, animKey);
    const swingSequence = attacker.attackSequence;
    attacker.sledgeSwingBusy = true;
    attacker.sledgeSwingLandsAt = scene.time.now + SLEDGE_SWING_TIMING.hitMs;
    attacker.sledgeSwingRange = SLEDGEHAMMER_SWING.range;
    let interrupted = false;
    const stopWatching = api.addSceneUpdateListener(scene, () => {
        if (!attacker.sledgeSwingBusy) {
            stopWatching();
            return;
        }
        if (attacker.attackSequence !== swingSequence) {
            interrupted = true;
            attacker.sledgeSwingBusy = false;
            attacker.sledgeSwingLandsAt = 0;
            stopWatching();
            return;
        }
        if (!attacker.active || !attacker.hitstun) return;
        interrupted = true;
        stopWatching();
        interruptSwing(api, attacker);
    });
    api.afterWindup(scene, attacker, SLEDGE_SWING_TIMING.hitMs, () => {
        stopWatching();
        if (interrupted || attacker.attackSequence !== swingSequence) return;
        const hit = attacker.active && attacker.variant === "SLEDGEHAMMER" &&
            api.strike(scene, attacker, target, { ...SLEDGEHAMMER_SWING, bypass: { ignoreCanAttack: true } });
        if (!hit) attacker.combo = 0;
        attacker.canAttack = false;
        attacker.sledgeSwingBusy = false;
        api.clearQueuedStunTimers(scene, attacker, target);
    });
    scene.time.delayedCall(SLEDGE_SWING_TIMING.recoveryMs, () => {
        attacker.canAttack = true;
    });
    scene.time.delayedCall(SLEDGE_SWING_TIMING.whooshMs, () => {
        if (!interrupted && attacker.active && attacker.attackSequence === swingSequence) {
            scene.sound.play('sledgewhoosh');
        }
    });
}
function tryAttack3(api, scene, attacker, target, animKey, thirdAnimKey) {
    //handles some other stuff before calling either attack functions
    //such as checking if the attack is on cooldown, and whether to use the third attack or not
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun || attacker.sledgeSwingBusy) return;

    if (api.aimsDown(attacker)) {
        let spikeAttackArg;
        if (attacker.variant === 'SLEDGEHAMMER') {
            spikeAttackArg = 'sledgehammerquickslam1';
        } else {
            spikeAttackArg = animKey;
        }
        let spikeAttackArg2;
        if (attacker.variant === 'SLEDGEHAMMER') {
            spikeAttackArg2 = SLEDGEHAMMER_SPIKE;
        } else {
            spikeAttackArg2 = {};
        }
        api.spikeAttack(scene, attacker, target, spikeAttackArg,
            spikeAttackArg2);
    } else if (attacker.variant == 'MALLET') {
        hardSwing(api, scene, attacker, target, animKey);
    } else if (attacker.variant == 'SLEDGEHAMMER') {
        veryhardSwing(api, scene, attacker, target, animKey);
    }


    attacker.nextAttackTime = scene.time.now + 400; // Attack cooldown
}
const REPAIR_BASE_HEAL = 0.0375;
const REPAIR_SIPHON_HEAL = 0.1875;
function tryRepair(api, scene, player, target, direction, currentTime) {
    const dtapDelay = 250;
    const repairCD = player.dirSpecialCooldown;
    if (player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideSpecialTime) return;

    if (currentTime - player.lastTap[direction] < dtapDelay || player.isBot) {

        player.isUsingSideSpecial = true;
        player.hasHitSideSpecial = false;

        // One heal swing covers all 3 hits; the hits themselves are invisible.
        api.setAttackSprite(player, "hammeratkheal");
        player.isUsingSideSpecial = false;

        const spawnRepairBox = () => api.spawnHealFlash(scene, player);

        const repairStrike = () => {
            scene.sound.play("repair");
            const hasAttacked = api.pushAttack(scene, player, target, null, { special: true });
            if (hasAttacked) {
                player.KBmultiplier -= REPAIR_SIPHON_HEAL;
            } else {
                player.KBmultiplier -= REPAIR_BASE_HEAL;
            }
            spawnRepairBox();
        };
        const unlockAim = api.lockAimDuringWindup(player);
        scene.time.delayedCall(300, () => {
            repairStrike();
            scene.time.delayedCall(100, () => {
                repairStrike();
                scene.time.delayedCall(150, () => {
                    repairStrike();
                    unlockAim();
                });
            });
        });
        api.startSideSpecialCooldown(player, currentTime, repairCD);
    }

    player.lastTap[direction] = currentTime;
}
// Quickslam's first hit pops the target straight up for the follow-up jump.
const QUICKSLAM_POWER = SIDE_SPECIAL_POWER;
const QUICKSLAM_HITSTUN_SCALE = 1.3;
function quickslamLaunchUp({ attacker, kb, damageScale, grounded, side }) {
    let dirY;
    if (attacker.lastDir.y === 0) {
        dirY = -1;
    } else {
        dirY = attacker.lastDir.y;
    } //always launch upwards if on same level
    if (grounded && dirY > 0.7) return { x: 50 * kb * side * QUICKSLAM_POWER, y: -1500 * kb * QUICKSLAM_POWER };
    return { x: 50 * kb * damageScale * attacker.lastDir.x * QUICKSLAM_POWER, y: -1000 * QUICKSLAM_POWER };
}

function quickslamSpikeDown({ attacker, kb, damageScale, grounded }) {
    const dirX = attacker.quickslamDirX;
    let dirY;
    if (attacker.lastDir.y === 0) {
        dirY = 1;
    } else {
        dirY = attacker.lastDir.y;
    } //special case
    if (grounded && dirY > 0.7) return { x: 200 * kb * dirX * QUICKSLAM_POWER, y: -1500 * kb * QUICKSLAM_POWER };
    return { x: 500 * kb * damageScale * dirX * QUICKSLAM_POWER, y: 1000 * QUICKSLAM_POWER };
}

const QUICKSLAM_DASH = { speed: 1000, ms: 112, endSlowdown: 5, riseFrame: 1 };
const QUICKSLAM_INVINCIBLE_MS = { dash: 320, followUp: 300 };

function quickslamDash(api, scene, attacker, target, animKey = 'sledgehammerquickslam1') {
    const dirX = attacker.quickslamDirX;
    const sequence = (attacker.attackSequence ?? 0) + 1;
    attacker.quickslamJumpUntil = 0;
    attacker.quickslamJumpTarget = null;
    api.setAttackSprite(attacker, animKey);
    attacker.atk.anims.pause(attacker.atk.anims.currentAnim.frames[QUICKSLAM_DASH.riseFrame]);
    attacker.isUsingSideSpecial = true;
    attacker.afterimage = true;
    attacker.invincibleUntil = Math.max(attacker.invincibleUntil ?? 0, scene.time.now + QUICKSLAM_INVINCIBLE_MS.dash);
    attacker.lastDir = { x: dirX, y: 0 };
    attacker.setVelocityX(dirX * QUICKSLAM_DASH.speed);
    scene.time.delayedCall(QUICKSLAM_DASH.ms, () => {
        if (!attacker.active) return;
        attacker.isUsingSideSpecial = false;
        attacker.afterimage = false;
        if (attacker.attackSequence !== sequence) return;
        if (attacker.hitstun) {
            attacker.isAttacking = false;
            api.hideAttackSprite(attacker);
            return;
        }
        attacker.setVelocityX(attacker.body.velocity.x / QUICKSLAM_DASH.endSlowdown);
        attacker.atk.anims.resume();
        quickslam1(api, scene, attacker, target);
    });
}

function quickslam1(api, scene, attacker, target) {
    //quickslam is a special attack that does less knockback and damage then the normal attack.
    //This is only for sledgehammer.
    //Used as a quick move that contrast's sledgehammer's slow, telegraphed, and easily punishable attacks.
    const hit = attacker.variant === "SLEDGEHAMMER" && api.strike(scene, attacker, target, {
        special: true,
        range: 250,
        bypass: { ignoreCanAttack: true },
        damage: 0.25 * QUICKSLAM_POWER,
        hitstun: 400,
        hitFreeze: 100,
        knockback: quickslamLaunchUp,
        decelerateAfter: 1000,
        onHit: () => {
            attacker.quickslamJumpUntil = scene.time.now + 1000;
            attacker.quickslamJumpTarget = target;
            scene.time.delayedCall(QUICKSLAM_FOLLOW_MS, () => quickslamFollowUp(api, scene, attacker));
            target.canAttack = false;
            scene.time.delayedCall(800, () => {
                target.canAttack = true;
            });
        }
    });
    if (!hit) attacker.combo = 0;
    api.clearQueuedStunTimers(scene, attacker, target);

    scene.sound.play('sledgewhoosh');
    scene.time.delayedCall(203, () => {
        api.spawnDirtBurst(
            scene,
            attacker.x + (attacker.lastDir.x * 150),
            attacker.y,
            28,
            5,
            6,
            1.5,
            [0xff6a00, 0xff8c00, 0xffb000],
            1000,
            1500,
            true
        );
        scene.sound.play('sledgehammerquickslam');
    });

}
const QUICKSLAM_FOLLOW_MS = 400;
const QUICKSLAM_LEAP = { side: 70, above: 130, ms: 200 };

function quickslamFollowUp(api, scene, attacker) {
    const target = attacker.quickslamJumpTarget;
    const expired = scene.time.now > attacker.quickslamJumpUntil;
    attacker.quickslamJumpUntil = 0;
    attacker.quickslamJumpTarget = null;
    if (attacker.variant !== 'SLEDGEHAMMER' || !target || expired || !attacker.active ||
        attacker.hitstun || !target.active || target.eliminated) {
        return false;
    }

    attacker.canAttack = true;

    const startX = attacker.x;
    const startY = attacker.y;
    const sideX = attacker.quickslamDirX || attacker.lastDir.x || 1;
    attacker.moveDirLock = sideX;
    attacker.lastDir = { x: sideX, y: 0 };
    const endX = () => target.x - sideX * QUICKSLAM_LEAP.side;
    const endY = () => target.y - QUICKSLAM_LEAP.above;
    const movement = { progress: 0 };
    const originalGravity = attacker.body.allowGravity;
    const wasUsingSideSpecial = attacker.isUsingSideSpecial;
    const wasDecelerating = attacker.willDecelerate;

    attacker.setVelocity(0, 0);
    attacker.body.allowGravity = false;
    attacker.isUsingSideSpecial = true;
    attacker.willDecelerate = false;
    attacker.invincibleUntil = Math.max(attacker.invincibleUntil ?? 0, scene.time.now + QUICKSLAM_INVINCIBLE_MS.followUp);

    scene.tweens.add({
        targets: movement,
        progress: 1,
        duration: QUICKSLAM_LEAP.ms,
        ease: 'Linear',
        onUpdate: () => {
            if (!attacker.active) return;
            attacker.setPosition(
                Phaser.Math.Linear(startX, endX(), movement.progress),
                Phaser.Math.Linear(startY, endY(), movement.progress)
            );
        },
        onComplete: () => {
            if (!attacker.active) {
                attacker.moveDirLock = null;
                return;
            }
            attacker.setPosition(endX(), endY());
            attacker.setVelocity(0, 0);
            attacker.body.allowGravity = originalGravity;
            attacker.isUsingSideSpecial = wasUsingSideSpecial;
            attacker.willDecelerate = wasDecelerating;
            quickslam2(api, scene, attacker, target);

        }
    });

    return true;
}
const QUICKSLAM2_LOCK_MS = 250;
const QUICKSLAM2_REACH = { range: 280, minDot: 0.5 };

function aimAt(attacker, target) {
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length };
}

function quickslam2(api, scene, attacker, target, animKey = 'sledgehammerquickslam2') {
    const sideX = attacker.moveDirLock;
    api.setAttackSprite(attacker, animKey);
    scene.time.delayedCall(QUICKSLAM2_LOCK_MS, () => {
        if (attacker.moveDirLock === sideX) attacker.moveDirLock = null;
    });
    //The second quickslam is the aerial version, instead of sending the target flying up, it sends them flying down.
    api.afterWindup(scene, attacker, 50, () => {
        let aim;
        if (target?.active) {
            aim = aimAt(attacker, target);
        } else {
            aim = attacker.lastDir;
        }
        const hit = api.strike(scene, attacker, target, {
            special: true,
            range: QUICKSLAM2_REACH.range,
            bypass: { ignoreCanAttack: true, allowTargetBelow: true, direction: aim, minDot: QUICKSLAM2_REACH.minDot },
            damage: 0.25 * QUICKSLAM_POWER,
            hitstun: 400,
            hitstunGrowth: false,
            shieldCost: SHIELD_BREAK_COST,
            hitFreeze: 100,
            sound: 'sledgehammerquickslam',
            knockback: quickslamSpikeDown,
            decelerateAfter: 1000,
            onHit: () => scene.sound.play('damn', { volume: 2 })
        });
        if (!hit) attacker.combo = 0;
        else api.stretchHitstun(scene, target, QUICKSLAM_HITSTUN_SCALE);
        attacker.canAttack = true;
        api.clearQueuedStunTimers(scene, attacker, target);
    });
}
const SLEDGE_DOWN_SLAM = {
    range: 200,
    extraDownReach: 50,
    minDot: 0.2,
    aim: { x: 0.8, y: 0.6 },
    damage: 0.15,
    hitstun: 350,
    hitFreeze: 80,
    ground: { x: 150, y: 700 },
    air: { x: 250, y: 600 }
};

function sledgeDownSlamKnockback({ attacker, target, kb, damageScale, grounded }) {
    const dirX = Math.sign(target.x - attacker.x) || attacker.lastDir.x || 1;
    if (grounded) return { x: SLEDGE_DOWN_SLAM.ground.x * kb * dirX, y: -SLEDGE_DOWN_SLAM.ground.y * kb };
    return { x: SLEDGE_DOWN_SLAM.air.x * kb * damageScale * dirX, y: SLEDGE_DOWN_SLAM.air.y * kb };
}

function trySledgeDownSlam(api, scene, attacker, target, currentTime) {
    if (attacker.hitstun || attacker.freeze || currentTime < attacker.nextSideSpecialTime) return;
    api.startSideSpecialCooldown(attacker, currentTime, attacker.dirSpecialCooldown);
    const facing = attacker.lastDir.x || attacker.facingX || 1;
    attacker.lastDir = { x: facing, y: 0 };
    api.setAttackSprite(attacker, 'sledgehammerquickslam2');
    api.afterWindup(scene, attacker, 50, () => {
        if (!attacker.active || attacker.hitstun) return;
        const inReach = foe => {
            const dy = foe.y - attacker.y;
            let reachDy;
            if (dy > 0) {
                reachDy = Math.max(0, dy - SLEDGE_DOWN_SLAM.extraDownReach);
            } else {
                reachDy = dy;
            }
            return Math.hypot(foe.x - attacker.x, reachDy) <= SLEDGE_DOWN_SLAM.range;
        };
        let plankDamage = SLEDGE_DOWN_SLAM.damage;
        for (const foe of api.getEnemies(scene, attacker).filter(inReach)) {
            api.strike(scene, attacker, foe, {
                special: true,
                singleTarget: true,
                plankDamage,
                range: SLEDGE_DOWN_SLAM.range + SLEDGE_DOWN_SLAM.extraDownReach,
                direction: { x: facing * SLEDGE_DOWN_SLAM.aim.x, y: SLEDGE_DOWN_SLAM.aim.y },
                bypass: { ignoreCanAttack: true, allowTargetBelow: true, minDot: SLEDGE_DOWN_SLAM.minDot },
                damage: SLEDGE_DOWN_SLAM.damage,
                hitstun: SLEDGE_DOWN_SLAM.hitstun,
                hitFreeze: SLEDGE_DOWN_SLAM.hitFreeze,
                sound: 'sledgehammerquickslam',
                knockback: sledgeDownSlamKnockback,
                decelerateAfter: target => SLEDGE_DOWN_SLAM.hitstun * target.KBmultiplier,
                resetCombo: false
            });
            plankDamage = 0;
        }
        if (plankDamage) api.damagePlanksInAttack(attacker, plankDamage * api.getAttackDamageScale(attacker));
        attacker.canAttack = true;
    });
}

const WHIRLWIND = {
    anim: 'whirlwind',
    hits: 3,
    firstHitMs: 157,
    hitEveryMs: 179,
    endAfterLastHitMs: 45,
    holdLastFrameMs: 200,
    tiltDegrees: 10,
    riseHeight: 340,
    riseEase: 'Quad.easeOut',
    range: 115,
    extraDownReach: 50,
    sound: { key: 'twirl', seek: 0.2, rate: 1.5, volume: 0.8 },
    hitSound: { key: 'hammerhit', rate: 0.7 },
    carry: {
        damage: 0.05,
        plankDamage: 0.05,
        hitstun: 300,
        hitstunGrowth: false,
        hitFreeze: 40,
        noDeathRay: true,
        resetCombo: false
    },
    launch: {
        damage: 0.12,
        plankDamage: 0.12,
        hitstun: 450,
        hitFreeze: 90,
        x: 700,
        y: 250,
        resetCombo: false
    }
};

function whirlwindLaunch(launchX) {
    return ({ kb }) => ({ x: WHIRLWIND.launch.x * kb * launchX, y: -WHIRLWIND.launch.y * kb });
}

function trySledgeWhirlwind(api, scene, player, victim, currentTime) {
    if (player.hitstun || player.freeze || player.sledgeWhirling) return;
    if (currentTime < player.nextSideSpecialTime) return;
    api.startSideSpecialCooldown(player, currentTime, player.dirSpecialCooldown);
    const facing = player.lastDir.x || player.facingX || 1;
    const lastHitMs = WHIRLWIND.firstHitMs + WHIRLWIND.hitEveryMs * (WHIRLWIND.hits - 1);
    const riseMs = lastHitMs + WHIRLWIND.endAfterLastHitMs;
    const riseEase = Phaser.Tweens.Builders.GetEaseFunction(WHIRLWIND.riseEase);
    const startY = player.y;
    const startedAt = scene.time.now;
    const sequence = (player.whirlwindSequence ?? 0) + 1;
    const launchX = facing;
    const carried = new Map();

    player.whirlwindSequence = sequence;
    player.sledgeWhirling = true;
    player.isUsingSideSpecial = true;
    player.hasHitSideSpecial = true;
    player.canAttack = false;
    player.lastDir = { x: facing, y: 0 };
    player.aimLock = { x: facing, y: 0 };
    player.atkAngleOverride = -WHIRLWIND.tiltDegrees * facing;
    player.body.setAllowGravity(false);
    api.setAttackSprite(player, WHIRLWIND.anim);
    player.atk.setAngle(player.atkAngleOverride);
    const twirl = scene.sound.add(WHIRLWIND.sound.key);
    twirl.play({ seek: WHIRLWIND.sound.seek, rate: WHIRLWIND.sound.rate, volume: WHIRLWIND.sound.volume });

    const stillWhirling = () => player.whirlwindSequence === sequence && player.sledgeWhirling;
    const release = foe => {
        carried.delete(foe);
        if (foe.body) foe.body.setAllowGravity(true);
    };
    const finish = () => {
        if (!stillWhirling()) return;
        removeUpdate();
        twirl.stop();
        twirl.destroy();
        [...carried.keys()].forEach(release);
        player.sledgeWhirling = false;
        player.isUsingSideSpecial = false;
        player.canAttack = true;
        player.aimLock = null;
        player.atkAngleOverride = null;
        player.body.setAllowGravity(true);
        player.isAttacking = false;
        player.atk.stop();
        player.atk.setTexture('sledge_idle');
        player.atk.setAngle(0);
        api.hideAttackSprite(player);
        if (!player.hitstun) player.setVelocity(0, 0);
    };
    const finishAfterFreeze = () => {
        const frozenFor = (scene.hitFreezeUntil ?? 0) - scene.time.now;
        if (frozenFor > 0) {
            scene.time.delayedCall(frozenFor + WHIRLWIND.endAfterLastHitMs, finishAfterFreeze);
            return;
        }
        if (!stillWhirling()) return;
        player.atk.anims.pause();
        scene.time.delayedCall(WHIRLWIND.holdLastFrameMs, finish);
    };
    const playHitSound = () => scene.sound.play(WHIRLWIND.hitSound.key, { rate: WHIRLWIND.hitSound.rate });
    const whirlBypass = { ignoreCanAttack: true, allowTargetBelow: true, ignoreFacing: true };
    const whirlRange = WHIRLWIND.range + WHIRLWIND.extraDownReach;
    const inWhirlReach = foe => {
        const dy = foe.y - player.y;
        let reachDy;
        if (dy > 0) {
            reachDy = Math.max(0, dy - WHIRLWIND.extraDownReach);
        } else {
            reachDy = dy;
        }
        return Math.hypot(foe.x - player.x, reachDy) <= WHIRLWIND.range;
    };
    const carrySpec = {
        ...WHIRLWIND.carry,
        onHit: (hitScene, target) => {
            carried.set(target, { x: target.x - player.x, y: target.y - player.y, hitAt: hitScene.time.now });
            target.body.setAllowGravity(false);
            target.willDecelerate = false;
            target.setVelocity(0, 0);
            playHitSound();
        }
    };
    const whirlHit = index => {
        if (!stillWhirling() || !player.active || player.hitstun) return;
        const last = index === WHIRLWIND.hits - 1;
        let spec;
        if (last) {
            spec = {
                ...WHIRLWIND.launch,
                knockback: whirlwindLaunch(launchX),
                decelerateAfter: target => WHIRLWIND.launch.hitstun * target.KBmultiplier,
                onHit: (hitScene, target) => {
                    release(target);
                    playHitSound();
                }
            };
        } else {
            spec = carrySpec;
        }
        let plankDamage = spec.plankDamage;
        for (const foe of api.getEnemies(scene, player).filter(inWhirlReach)) {
            api.strike(scene, player, foe, {
                special: true,
                ...spec,
                plankDamage,
                range: whirlRange,
                bypass: whirlBypass,
                direction: { x: launchX, y: 0 },
                singleTarget: true
            });
            plankDamage = 0;
        }
        if (plankDamage) api.damagePlanksInAttack(player, plankDamage * api.getAttackDamageScale(player));
        if (last) scene.time.delayedCall(WHIRLWIND.endAfterLastHitMs, finishAfterFreeze);
    };
    const catchTries = new Map();
    const catchTouching = () => {
        if (player.hitstun || scene.time.now - startedAt >= lastHitMs) return;
        for (const foe of api.getEnemies(scene, player)) {
            if (carried.has(foe) || scene.time.now < (catchTries.get(foe) ?? 0)) continue;
            if (!inWhirlReach(foe) || !api.attackIsElligible(player, foe, whirlRange, { ...whirlBypass, silent: true })) continue;
            catchTries.set(foe, scene.time.now + WHIRLWIND.hitEveryMs);
            api.strike(scene, player, foe, {
                special: true,
                ...carrySpec,
                range: whirlRange,
                bypass: whirlBypass,
                direction: { x: launchX, y: 0 },
                singleTarget: true
            });
        }
    };
    const removeUpdate = api.addSceneUpdateListener(scene, (time, delta) => {
        if (!stillWhirling() || scene.hitFreezeUntil > scene.time.now) return;
        if (!player.active || player.hitstun || scene.time.now - startedAt > lastHitMs + 1000) {
            finish();
            return;
        }
        const progress = Math.min(1, (scene.time.now - startedAt) / riseMs);
        const targetY = startY - WHIRLWIND.riseHeight * riseEase(progress);
        player.setVelocity(0, Math.min(0, (targetY - player.y) * 1000 / Math.max(delta, 1)));
        for (const [foe, hold] of carried) {
            if (!foe.active || foe.eliminated || foe.lastHitAt !== hold.hitAt) {
                release(foe);
                continue;
            }
            foe.setPosition(player.x + hold.x, player.y + hold.y);
            foe.setVelocity(0, 0);
        }
        catchTouching();
    });
    for (let index = 0; index < WHIRLWIND.hits; index++) {
        scene.time.delayedCall(WHIRLWIND.firstHitMs + WHIRLWIND.hitEveryMs * index, () => whirlHit(index));
    }
}

const MALLET_DASH = {
    stops: 3,
    angle: Math.PI / 4,
    speed: 850,
    dashMs: 70,
    pauseMs: 110,
    endSlowdown: 3,
    range: 130,
    minDot: 0.2,
    carryDistance: 70,
    carryHoldMs: 150,
    swing: { anim: 'hammerdash', segmentEnds: [4, 8, 12], endHoldMs: 300 },
    whoosh: { key: 'whoosh', volume: 0.6, rates: [0.9, 1.05, 1.2], jitter: 0.05 },
    hit: {
        damage: 0.06,
        plankDamage: 0,
        hitstun: 350,
        hitstunGrowth: false,
        stun: { target: 250, attacker: 0 },
        hitFreeze: 40,
        sound: 'light',
        knockback: { x: 200, y: 200, growth: false, scaleWithDamage: false },
        resetCombo: false,
        noDeathRay: true
    },
    finalHit: {
        damage: 0.12,
        plankDamage: 0,
        hitstun: 400,
        hitFreeze: 70,
        sound: 'light',
        knockback: { x: 350, y: 450 },
        decelerateAfter: 900
    }
};

function carryMalletVictim(scene, player, foe, aim) {
    foe.body.setAllowGravity(false);
    foe.setVelocity(0, 0);
    foe.setPosition(player.x + aim.x * MALLET_DASH.carryDistance, player.y + aim.y * MALLET_DASH.carryDistance);
    foe.hitstunUntil = Math.max(foe.hitstunUntil ?? 0, scene.time.now + MALLET_DASH.carryHoldMs);
    foe.willDecelerate = false;
}

function releaseMalletVictim(foe) {
    if (foe?.body) foe.body.setAllowGravity(true);
}

function malletDashSwing(api, player, stop, dashState) {
    const atk = player.atk;
    const holdAt = MALLET_DASH.swing.segmentEnds[stop];
    const sequence = dashState.swingSequence;
    const continuing = stop > 0 && atk.anims.isPaused && player.attackSequence === sequence;
    if (continuing) {
        atk.anims.resume();
    } else {
        api.setAttackSprite(player, MALLET_DASH.swing.anim);
        dashState.swingSequence = player.attackSequence;
        let startFrame;
        if (stop > 0) {
            startFrame = MALLET_DASH.swing.segmentEnds[stop - 1];
        } else {
            startFrame = 0;
        }
        if (startFrame) atk.play({ key: MALLET_DASH.swing.anim, startFrame });
    }
    atk.setFlipY(dashState.flipY);
    const last = stop === MALLET_DASH.stops - 1;
    const swingSequence = dashState.swingSequence;
    const hold = (anim, frame) => {
        if (player.attackSequence !== swingSequence || anim.key !== MALLET_DASH.swing.anim) {
            atk.off('animationupdate', hold);
            return;
        }
        if (frame.index - 1 < holdAt) return;
        atk.off('animationupdate', hold);
        atk.anims.pause();
        if (!last) return;
        dashState.endHolding = true;
        player.scene.time.delayedCall(MALLET_DASH.swing.endHoldMs, () => endMalletSwing(api, player, dashState));
    };
    atk.on('animationupdate', hold);
}

function endMalletSwing(api, player, dashState) {
    dashState.endHolding = false;
    player.atk.setFlipY(false);
    if (player.attackSequence !== dashState.swingSequence || !player.atk.anims.isPaused) return;
    player.isAttacking = false;
    api.hideAttackSprite(player);
}

function malletDashStop(api, scene, player, victim, aim, stop, dashState) {
    const last = stop === MALLET_DASH.stops - 1;
    player.setVelocity(0, 0);
    malletDashSwing(api, player, stop, dashState);
    player.atk.setAngle(player.atkAngleOverride);
    const whoosh = MALLET_DASH.whoosh;
    const whooshRate = whoosh.rates[stop] + Phaser.Math.FloatBetween(-whoosh.jitter, whoosh.jitter);
    scene.sound.play(whoosh.key, { volume: whoosh.volume, rate: whooshRate });
    let specPart;
    if (last) {
        specPart = MALLET_DASH.finalHit;
    } else {
        specPart = MALLET_DASH.hit;
    }
    const spec = { special: true, ...specPart, direction: aim };
    const carried = dashState.carried;
    if (carried) {
        carryMalletVictim(scene, player, carried, aim);
        if (last) {
            releaseMalletVictim(carried);
            dashState.carried = null;
        }
        api.landHit(scene, player, carried, spec);
        api.clearQueuedStunTimers(scene, player, carried);
        return;
    }
    const bypass = { ignoreCanAttack: true, allowTargetBelow: true, direction: aim, minDot: MALLET_DASH.minDot };
    const hit = api.strike(scene, player, victim, { ...spec, range: MALLET_DASH.range, bypass });
    if (!hit) return;
    api.clearQueuedStunTimers(scene, player, victim);
    if (!last) {
        dashState.carried = victim;
        carryMalletVictim(scene, player, victim, aim);
    }
}

function tryMalletDash(api, scene, player, victim, direction, currentTime) {
    if (player.hitstun || player.freeze || player.malletDashing) return;
    if (currentTime < player.nextSideSpecialTime) return;
    api.startSideSpecialCooldown(player, currentTime, player.dirSpecialCooldown);
    const dirX = player.lastDir.x || player.facingX || 1;
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const aim = { x: dirX * Math.cos(MALLET_DASH.angle), y: dirY * Math.sin(MALLET_DASH.angle) };
    const sequence = (player.malletDashSequence ?? 0) + 1;
    const dashState = { carried: null, swingSequence: null, flipY: dirY > 0, endHolding: false };
    player.malletDashSequence = sequence;
    player.malletDashing = true;
    player.isUsingSideSpecial = true;
    player.hasHitSideSpecial = true;
    player.afterimage = true;
    player.lastDir = { x: dirX, y: 0 };
    player.aimLock = { x: dirX, y: 0 };
    player.clipThroughPlayers = true;
    player.atkAngleOverride = 0;
    player.body.setAllowGravity(false);
    scene.sound.play('lunge');

    const stillDashing = () => player.malletDashSequence === sequence && player.active && !player.hitstun;
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        const foe = dashState.carried;
        if (!foe) return;
        if (!stillDashing() || !foe.active || foe.eliminated) {
            releaseMalletVictim(foe);
            dashState.carried = null;
            return;
        }
        carryMalletVictim(scene, player, foe, aim);
    });
    const finish = () => {
        if (player.malletDashSequence !== sequence || !player.malletDashing) return;
        removeUpdate();
        player.clipThroughPlayers = false;
        if (!dashState.endHolding) endMalletSwing(api, player, dashState);
        releaseMalletVictim(dashState.carried);
        dashState.carried = null;
        player.malletDashing = false;
        player.isUsingSideSpecial = false;
        player.afterimage = false;
        player.atkAngleOverride = null;
        player.aimLock = null;
        player.lastDir = { x: dirX, y: 0 };
        player.body.setAllowGravity(true);
        if (!player.hitstun) {
            player.setVelocity(player.body.velocity.x / MALLET_DASH.endSlowdown, player.body.velocity.y / MALLET_DASH.endSlowdown);
        }
    };
    const dash = stop => {
        if (!stillDashing()) {
            finish();
            return;
        }
        api.startDashTrail(player, MALLET_DASH.dashMs);
        player.setVelocity(aim.x * MALLET_DASH.speed, aim.y * MALLET_DASH.speed);
        scene.time.delayedCall(MALLET_DASH.dashMs, () => {
            if (!stillDashing()) {
                finish();
                return;
            }
            malletDashStop(api, scene, player, victim, aim, stop, dashState);
            if (stop === MALLET_DASH.stops - 1) {
                scene.time.delayedCall(MALLET_DASH.pauseMs, finish);
                return;
            }
            scene.time.delayedCall(MALLET_DASH.pauseMs, () => dash(stop + 1));
        });
    };
    dash(0);
}

function tryQuickslam(api, scene, attacker, target, direction, currentTime) {
    const dtapDelay = 250;
    const slamCD = attacker.dirSpecialCooldown;

    if (attacker.hitstun || attacker.freeze) return;
    if (currentTime < attacker.nextSideSpecialTime) return;

    if (currentTime - attacker.lastTap[direction] < dtapDelay || attacker.isBot) {
        if (direction === 'left') {
            attacker.quickslamDirX = -1;
        } else {
            attacker.quickslamDirX = 1;
        }
        quickslamDash(api, scene, attacker, target);
        api.startSideSpecialCooldown(attacker, currentTime, slamCD);
    }
    attacker.lastTap[direction] = currentTime;
}

export default {
    spikeAnimation: attackAnim,
    variantAttackSpriteScales: { MALLET: 0.75 },
    variantDemoAnimations: {
        MALLET: ['hammeratk', 'hammeratkheal'],
        SLEDGEHAMMER: ['sledgehammeratk', 'sledgehammerquickslam1']
    },
    variantDemoIdle: { MALLET: 'hammeratk', SLEDGEHAMMER: 'sledge_idle' },
    variantDemoAnchors: { SLEDGEHAMMER: { x: 0, y: 0 } },
    armColor: 0x072900,
    impact: { style: 'blunt' },
    variantStats: { SLEDGEHAMMER: { armColor: 0x8a8a8a, chargePose: 'pull', chargePullFrames: 6, chargeStyle: 'pull'} },
    hitSounds: { light: 'hammerhit' },
    // Mallet swing sheets are drawn facing right and need their own nudge so
    // the arm sits behind the body with the handle out the front.
    rightFacingAttackSprites: ['hammeratk', 'hammeratkheal', 'whirlwind', 'hammerdash'],
    textureAttackSpriteOffsets: {
        whirlwind: { x: -45, y: 5 },
        hammeratk: { x: -52, y: 20 },
        hammerdash: { x: -30, y: 12 },
        hammeratkheal: { x: -6, y: -5 }
    },
    handleAttack: attack,
    upSpecialVariants: ['MALLET', 'SLEDGEHAMMER'],
    downSpecialVariants: ['MALLET', 'SLEDGEHAMMER'],
    handleDirSpecial: (api, scene, attacker, direction, currentTime, victim) => {
        if (attacker.variant !== 'SLEDGEHAMMER') {
            if (direction === 'up' || direction === 'down') return tryMalletDash(api, scene, attacker, victim, direction, currentTime);
            return tryRepair(api, scene, attacker, victim, direction, currentTime);
        }
        if (direction === 'up') return trySledgeWhirlwind(api, scene, attacker, victim, currentTime);
        if (direction === 'down') return trySledgeDownSlam(api, scene, attacker, victim, currentTime);
        return tryQuickslam(api, scene, attacker, victim, direction, currentTime);
    },
    handleNeutralSpecial: neutralSpecial,
    variantNeutralSpecials: {
        MALLET: steelPlank,
        SLEDGEHAMMER: steelPlank
    },
    handleHorizantalTilt: (api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0.6, 1, 600),
    handleDownTilt: (api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0, 2, 300),
    handleUpTilt: (api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0, 0.88, 300)
};