// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

// Public attack API. The building blocks live in combat/:
//   blueprints.js    strike()/landHit(), the one hit pipeline every attack uses
//   eligibility.js   attackIsElligible() and its bypassOptions
//   knockback.js     knockback, hitstop and the death ray
//   effects.js       particles, shake, explosions
//   characterStats.js per-character tuning read from playerAttackScripts/
// Character-exclusive moves live in playerAttackScripts/ and get everything
// through the `api` object at the bottom of this file.
import { getEnemies, nearestEnemy, overlapEnemies } from './combat/targets.js';
import { getCharacterScript, getCharacterStat, getAttackCooldown, getAttackDamageScale, getHeatStat, isSuppressed } from './combat/characterStats.js';
import { kickSquash } from './combat/squash.js';
import {
    addSceneUpdateListener,
    spawnSlashEffect,
    spawnDirtBurst,
    spawnCrater,
    spawnExplosion,
    spawnHealFlash,
    spawnHitParticles,
    triggerScreenShake
} from './combat/effects.js';
import { spawnImpact, spawnGroundImpact } from './combat/impacts.js';
import {
    applyKnockback,
    lethalKnockbackScale,
    stretchHitstun,
    deathRayAttackLocked,
    hitFreeze,
    isInvincible,
    jitterVictim,
    HEAVY_KB_PERCENT,
    VIOLENT_KB_PERCENT,
    ULTRA_KB_PERCENT
} from './combat/knockback.js';
import {
    removeGrass,
    cutNearbyGrass,
    updateScythemanGrass,
    plantGrass,
    hasOwnGrassNear,
    getGrassPlatform
} from './combat/grass.js';
import { damagePlank, damagePlanksInAttack, damagePlanksInBounds, isBlockedByWall, fadeOutWall } from './combat/planks.js';
import { attackIsElligible, DEFAULT_BYPASS_OPTIONS, HITBOX, punishesBlockStun, spriteRegion } from './combat/eligibility.js';
import { blocksHit, deflects, releaseCounter, trackDeflectable, attackLockedByBlock } from './combat/block.js';
import { startUpLightAttackArc, startUppercutArc, UP_LIGHT_ATTACK_RANGE } from './combat/universalMoves.js';
import { startTumble } from './combat/hitPose.js';
import { applyStun } from './combat/stun.js';
import { applySkin } from './combat/skins.js';
import {
    hasIdleAttackSprite,
    hideAttackSprite,
    getAttackSpriteOffset,
    getAttackSpriteFlipX,
    getAttackSpriteScale,
    positionAttackSprite,
    getAttackSpriteAngle,
    setAttackSprite
} from './combat/attackSprite.js';
import {
    NET_IMMUNITY_MS,
    CHARGE_REACH_X,
    strike,
    landHit,
    capHorizontalLaunchY,
    queueStunRelease,
    clearQueuedStunTimers,
    scheduleDecelerate,
    recoverAfterAttack,
    afterWindup,
    lockAimDuringWindup,
    playHitSound
} from './combat/blueprints.js';

export {
    spawnDirtBurst,
    spawnExplosion,
    spawnHitParticles,
    triggerScreenShake,
    applyKnockback,
    isInvincible,
    HEAVY_KB_PERCENT,
    VIOLENT_KB_PERCENT,
    ULTRA_KB_PERCENT,
    updateScythemanGrass,
    attackIsElligible,
    DEFAULT_BYPASS_OPTIONS,
    hasIdleAttackSprite,
    getAttackSpriteOffset,
    getAttackSpriteFlipX,
    getAttackSpriteScale,
    positionAttackSprite,
    getAttackSpriteAngle,
    setAttackSprite
};

function startSideAbilityCooldown(player, currentTime, duration) {
    player.hasUsedSideAbility = true;
    player.sideAbilityCooldownDuration = duration;
    player.nextSideAbilityTime = currentTime + duration;
}

export function getMapPlatforms(scene) {
    return [
        ...scene.gameState.map.platforms.getChildren(),
        ...scene.gameState.map.topPlatforms.getChildren()
    ].filter(platform => platform.active && platform.body?.enable);
}
function platformsWithoutStandingPlatform(scene, player) {
    const platforms = getMapPlatforms(scene);

    return platforms.filter(platform => platform !== player.currentPlatform);
}

function getGroundedPlatform(scene, attacker, platforms = getMapPlatforms(scene)) {
    const playerBody = attacker.body;

    if (!playerBody?.blocked.down && !playerBody?.touching.down) return null;

    return platforms
        .filter(platform =>
            playerBody.right > platform.body.left &&
            playerBody.left < platform.body.right &&
            Math.abs(playerBody.bottom - platform.body.top) <= 4
        )
        .sort((first, second) =>
            Math.abs(playerBody.bottom - first.body.top) -
            Math.abs(playerBody.bottom - second.body.top)
        )[0];
}

function getProjectileBlockingPlatforms(scene, attacker) {
    const platforms = getMapPlatforms(scene);
    const supportingPlatform = getGroundedPlatform(scene, attacker, platforms);

    if (!supportingPlatform) return platforms;
    return platforms.filter(platform =>
        platform.body.top >= supportingPlatform.body.top - 1
    );
}

function addProjectilePlatformColliders(scene, projectile, attacker) {
    const platforms = getMapPlatforms(scene);
    if (!getGroundedPlatform(scene, attacker, platforms)) return () => { };

    const colliders = getProjectileBlockingPlatforms(scene, attacker)
        .map(platform => scene.physics.add.collider(projectile, platform));

    return () => colliders.forEach(collider => collider.destroy());
}

function missCombo(attacker) {
    if (attacker.name === 'SWORDMAN') {
        attacker.combo = (attacker.combo || 0) + 1;
        attacker.comboTimer = 600;
    } else {
        attacker.combo = 0;
    }
}

export const STANDARD_HITS = Object.freeze({
    jab: {
        range: 100,
        damage: 0.03,
        hitstun: 650,
        hitstunGrowth: false,
        stun: { target: 650, attacker: 400 },
        knockback: { x: 100, y: 100, growth: false, scaleWithDamage: false, lift: 0, delay: 50 },
        sound: 'light',
        resetCombo: false
    },
    push: {
        range: 100,
        damage: 0.05,
        plankDamage: 0.03,
        hitstun: 450,
        hitstunGrowth: false,
        hitFreeze: 50,
        sound: 'light',
        knockback: { x: 400, y: 500 },
        decelerateAfter: 600,
        noDeathRay: true
    },
    finisher: {
        range: 100,
        damage: 0.07,
        plankDamage: 0.10,
        hitstun: 500,
        hitFreeze: 100,
        sound: 'finisher',
        knockback: { x: 600, y: 400, onDown: 'popUp' },
        decelerateAfter: 1000
    }
});

export const CHARGED_HIT = { extraLaunchX: 275, damageBonus: 2.29, extraHitstunMs: 200 };


export function attack(scene, attacker, target, animKey, overrides = {}) {
    if (!attacker.canAttack || attacker.hitstun) return;

    setAttackSprite(attacker, animKey);
    const hit = strike(scene, attacker, target, { ...STANDARD_HITS.jab, comboHit: true, ...overrides });
    if (hit) {
        attacker.combo = (attacker.combo || 0) + 1;
    } else {
        missCombo(attacker);
        scene.sound.play('miss');
    }
    if (attacker.combo >= getCharacterStat(attacker, 'comboLength', 3)) attacker.combo = 0;

    attacker.canAttack = false;
    scene.time.delayedCall(150, () => {
        hideAttackSprite(attacker);
    });
    queueStunRelease(scene, attacker, target, getAttackCooldown(attacker), 650);
    return hit;
}

export function pushAttack(scene, attacker, target, animKey, overrides = {}) {
    if (animKey) {
        setAttackSprite(attacker, animKey);
    } else {
        attacker.attackSequence = (attacker.attackSequence ?? 0) + 1;
    }
    const keepsCombo = Boolean(getCharacterScript(attacker)?.pushKeepsCombo);
    let comboOverride = {};
    if (keepsCombo) comboOverride = { resetCombo: false };
    const hit = strike(scene, attacker, target, { ...STANDARD_HITS.push, comboHit: true, missSound: 'miss', ...comboOverride, ...overrides });
    if (hit && keepsCombo) attacker.combo = (attacker.combo || 0) + 1;
    if (!hit) missCombo(attacker);
    clearQueuedStunTimers(scene, attacker, target);

    const isDagger = attacker.name === "SWORDMAN" && attacker.variant === "DAGGER";
    let recoveryValue;
    if (isDagger) {
        recoveryValue = 400;
    } else {
        recoveryValue = getAttackCooldown(attacker);
    }
    recoverAfterAttack(scene, attacker, { recovery: recoveryValue });
    return hit;
}

export const UPPERCUT = { orbitDegrees: 65, localDegrees: 35, swingMs: 150, returnMs: 50, aimDegrees: 40, hitstun: 1000, hitbox: { stretchDown: 100 } };

function aimsUp(attacker) {
    return (attacker.lastDir?.y ?? 0) < 0;
}

function uppercutSpec(attacker, facing, overrides) {
    const radians = Phaser.Math.DegToRad(UPPERCUT.aimDegrees);
    return {
        ...STANDARD_HITS.finisher,
        ...overrides,
        bypass: { ...overrides.bypass, hitbox: { ...overrides.bypass?.hitbox, ...UPPERCUT.hitbox } },
        direction: { x: facing * Math.cos(radians), y: -Math.sin(radians) },
        knockback: null,
        hitstun: UPPERCUT.hitstun,
        hitstunGrowth: false,
        decelerateAfter: null,
        uppercut: true,
        onHit: (hitScene, victim) => {
            overrides.onHit?.(hitScene, victim);
            startUppercutArc(hitScene, attacker, victim);
            startTumble(victim, facing, UPPERCUT.hitstun);
        }
    };
}

const FINISHER_HIDE_MS = 250;

export function thirdAttack(scene, attacker, target, animKey, overrides = {}) {
    let spec;
    const aimedUp = aimsUp(attacker);
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const forward = { x: facing, y: 0 };
    if (aimedUp) {
        attacker.lastDir = { ...forward };
        attacker.aimLock = forward;
    }
    if (aimedUp && !attacker.uppercutLocked) {
        setAttackSprite(attacker, animKey);
        swingUppercut(scene, attacker, facing, forward);
        spec = uppercutSpec(attacker, facing, overrides);
    } else {
        setAttackSprite(attacker, animKey);
        spec = { ...STANDARD_HITS.finisher, ...overrides };
        if (aimedUp) {
            scene.time.delayedCall(FINISHER_HIDE_MS, () => {
                if (attacker.aimLock === forward) attacker.aimLock = null;
            });
        }
    }

    const hit = strike(scene, attacker, target, { ...spec, comboHit: true });
    if (hit) {
        if (attacker.name === 'SWORDMAN') scene.anims.get(animKey)?.resume();
    } else {
        const whiffSound = getCharacterScript(attacker)?.hitSounds?.finisherMiss;
        if (whiffSound) {
            scene.sound.play(whiffSound);
            attacker.combo = 0;
            attacker.comboTimer = 0;
        }
    }
    clearQueuedStunTimers(scene, attacker, target);

    if (hit && spec.uppercut) attacker.uppercutRecovering = true;
    let hideAfter = FINISHER_HIDE_MS;
    if (spec.uppercut) hideAfter = null;
    recoverAfterAttack(scene, attacker, { recovery: 400, hideAfter });
    return hit;
}

function isUpLightAttack(xMul, yMul) {
    return xMul === 0 && yMul > 0 && yMul < 1;
}

export const SPIKE = {
    leanDegrees: 35,
    weaponExtraDegrees: 25,
    launchDegrees: 65,
    launchSpeed: 750 * 2 / 1.35,
    range: 170,
    verticalReach: { up: 60, down: 110 },
    poseHoldMs: 150,
    hitstunScale: 0.8,
    diveSpeed: 150,
    diveGravity: 700,
    smashMs: 60,
    minDot: 0.05,
    recoveryMs: 400,
    hit: {
        damage: 0.05,
        plankDamage: 0.03,
        hitstun: 600,
        hitstunGrowth: false,
        hitFreeze: 80,
        sound: 'light',
        decelerateAfter: 300,
        missSound: 'miss'
    }
};

export const AERIALS = {
    neutral: { range: 95, damage: 0.04, hitstun: 300, launch: { x: 0.6, y: -0.8, speed: 260, growth: 0.3 }, landingLagMs: 100 },
    forward: { range: 115, damage: 0.05, hitstun: 380, launch: { x: 0.8, y: -0.6, speed: 380, growth: 0.5 }, landingLagMs: 170 },
    back: { range: 105, damage: 0.07, hitstun: 420, launch: { x: 1, y: -0.35, speed: 480, growth: 0.9 }, landingLagMs: 200 },
    up: { range: 105, extraReach: { back: 75, towardMove: 50 }, damage: 0.045, hitstun: 360, launch: { x: 0.15, y: -1, speed: 420, growth: 0.3 }, landingLagMs: 130 }
};
const AERIAL = { minMs: 220, recoveryMs: 350, hitFreeze: 0, landingSpeedScale: 0.4, landingSquash: -0.2, directionGraceMs: 90, maxExtraStunMs: 500, extraStunFullKB: 2, extraHitstunMs: 100, jitter: 4, jitterMs: 180, impact: { heavyAboveKbPercent: 80 } };
const NEUTRAL_AIR = { speed: 2, holdExtraMs: 120, aimRange: 220, maxDownDegrees: 20, recatchGraceMs: 200, firstHit: { damage: 0.02, hitstun: 250, hold: true } };
const BACK_AIR = { sweepDegrees: 180, sweepMs: 200, ease: 'Sine.easeOut' };

export function hasAerials(attacker) {
    return Boolean(getCharacterScript(attacker)?.aerialVariants?.includes(attacker.variant));
}

export function isAirborne(attacker) {
    const body = attacker.body;
    if (!body) return false;
    if (attacker.frozeOnGround) return false;
    if (attacker.scene.time.now < (attacker.groundGraceUntil ?? 0) && body.velocity.y >= 0) return false;
    return !body.blocked.down && !body.touching.down && !attacker.onRamp;
}

export function airLockedAim(player, aim, input = null) {
    if (player.ledge || !hasAerials(player) || !isAirborne(player)) return aim;
    if (input?.up) return { x: 0, y: -1 };
    if (input?.down) return { x: 0, y: 1 };
    if (!aim?.x) return aim;
    return { x: player.facingX || aim.x, y: 0 };
}

function aerialLaunch(launch, sideOf) {
    return ({ target, kb, damageScale }) => {
        const power = launch.speed * damageScale * (1 + (kb - 1) * launch.growth);
        return { x: sideOf(target) * launch.x * power, y: launch.y * power };
    };
}

function aerialKind(scene, attacker) {
    let input;
    if (attacker.isBot) {
        input = null;
    } else {
        input = scene.playerInputs?.[attacker.slot];
    }
    const heldAt = attacker.dirHeldAt ?? {};
    const recently = dir => scene.time.now - (heldAt[dir] ?? -Infinity) <= AERIAL.directionGraceMs;
    let up;
    if (input) {
        up = input.up || recently('up');
    } else {
        up = attacker.lastDir.y < 0;
    }
    let horizontal;
    if (input) {
        if (input.right && !input.left) {
            horizontal = 1;
        } else if (input.left && !input.right) {
            horizontal = -1;
        } else if (input.left || input.right) {
            horizontal = 0;
        } else if (recently('right') && (heldAt.right ?? 0) >= (heldAt.left ?? 0)) {
            horizontal = 1;
        } else if (recently('left')) {
            horizontal = -1;
        } else {
            horizontal = 0;
        }
    } else {
        horizontal = Math.sign(attacker.lastDir.x);
    }
    if (up) return 'up';
    if (!horizontal) return 'neutral';
    if (horizontal === (attacker.facingX || 1)) {
        return 'forward';
    }
    return 'back';
}

function aerialExtraStunMs(victim) {
    const progress = Phaser.Math.Clamp((victim.KBmultiplier - 1) / (AERIAL.extraStunFullKB - 1), 0, 1);
    return progress * AERIAL.maxExtraStunMs;
}

function holdInPlace(scene, victim, ms) {
    const hitAt = victim.lastHitAt;
    const until = scene.time.now + ms;
    const release = addSceneUpdateListener(scene, () => {
        if (!victim.active || victim.lastHitAt !== hitAt || scene.time.now >= until) {
            release();
            return;
        }
        victim.setVelocity(0, 0);
    });
}

function neutralAirAim(attacker, target) {
    if (!target?.active) return null;
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const length = Math.hypot(dx, dy);
    if (!length || length > NEUTRAL_AIR.aimRange) return null;
    let side = Math.sign(dx);
    if (!side) side = attacker.facingX || 1;
    const below = Phaser.Math.RadToDeg(Math.atan2(dy, Math.abs(dx)));
    const elevation = Phaser.Math.DegToRad(Math.min(below, NEUTRAL_AIR.maxDownDegrees));
    const aim = { x: side * Math.cos(elevation), y: Math.sin(elevation) };
    return { aim, degrees: Phaser.Math.RadToDeg(Math.atan2(aim.y, aim.x)) };
}

function weaponAngleToward(attacker, degrees) {
    const facesRight = getCharacterScript(attacker)?.rightFacingAttackSprites?.includes(attacker.atk.texture.key) ?? false;
    let angle = degrees;
    if (attacker.atk.flipX === facesRight) angle -= 180;
    return Phaser.Math.Angle.WrapDegrees(angle);
}

function sweepBackAerial(scene, attacker, facing) {
    const sweep = { sequence: attacker.attackSequence, angle: 0, local: 0, keepVisible: true };
    attacker.chargeCrash = sweep;
    attacker.atk.anims.pause();
    const apply = () => applyChargeCrash(attacker, sweep);
    apply();
    scene.tweens.add({
        targets: sweep,
        angle: -facing * BACK_AIR.sweepDegrees,
        duration: BACK_AIR.sweepMs,
        ease: BACK_AIR.ease,
        onUpdate: apply,
        onComplete: () => {
            const ours = attacker.chargeCrash === sweep && attacker.active && attacker.attackSequence === sweep.sequence;
            endChargeCrash(attacker, sweep);
            if (ours) attacker.atk.anims.complete();
        }
    });
}

function secondJabAnim(scene, animKey) {
    for (const key of [`${animKey}second`, `${animKey}third`]) {
        if (scene.anims.exists(key)) return key;
    }
    return animKey;
}

function neutralAirJabs(scene, attacker, target, animKey) {
    const gapMs = getAttackCooldown(attacker) / NEUTRAL_AIR.speed;
    const firstAnim = getCharacterStat(attacker, 'neutralAirFirstAnim', null) ?? animKey;
    aerialAttack(scene, attacker, target, firstAnim, 'neutral', { speed: NEUTRAL_AIR.speed, spec: NEUTRAL_AIR.firstHit, holdMs: gapMs + NEUTRAL_AIR.holdExtraMs, attackerHoldMs: gapMs });
    const sequence = attacker.attackSequence;
    scene.time.delayedCall(gapMs, () => {
        if (!attacker.active || attacker.hitstun || attacker.attackSequence !== sequence || !isAirborne(attacker)) return;
        aerialAttack(scene, attacker, target, secondJabAnim(scene, animKey), 'neutral', { speed: NEUTRAL_AIR.speed, followUp: true });
    });
    return gapMs * 2;
}

export function aerialAttack(scene, attacker, target, animKey, kind, options = {}) {
    const spec = { ...AERIALS[kind], ...getCharacterStat(attacker, 'aerials', null)?.[kind], ...options.spec };
    const speed = options.speed ?? 1;
    const facing = attacker.facingX || 1;
    let aim;
    if (kind === 'back') {
        aim = { x: -facing, y: 0 };
    } else if (kind === 'up') {
        aim = { x: 0, y: -1 };
    } else {
        aim = { x: facing, y: 0 };
    }
    const sideOf = {
        neutral: foe => Math.sign(foe.x - attacker.x) || facing,
        forward: () => facing,
        back: () => -facing,
        up: () => facing
    }[kind];
    let aimDegrees = null;
    if (kind === 'neutral') {
        const toward = neutralAirAim(attacker, target);
        if (toward) {
            aim = toward.aim;
            aimDegrees = toward.degrees;
        }
    }
    let spriteAim = aim;
    if (kind === 'back') spriteAim = { x: facing, y: 0 };
    const durationMs = Math.max(AERIAL.minMs, scene.anims.get(animKey)?.duration ?? 0) / speed;
    attacker.aerialActive = true;
    attacker.aimLock = spriteAim;
    attacker.lastDir = { ...spriteAim };
    setAttackSprite(attacker, animKey);
    const sequence = attacker.attackSequence;
    if (speed !== 1) attacker.atk.anims.timeScale = speed;
    let aimAngle = null;
    if (aimDegrees !== null) {
        aimAngle = weaponAngleToward(attacker, aimDegrees);
        attacker.atkAngleOverride = aimAngle;
        attacker.atk.setAngle(aimAngle);
        if (attacker.atkPose?.sequence === sequence) attacker.atkPose.angle = aimAngle;
    }
    if (kind === 'back') sweepBackAerial(scene, attacker, facing);
    let spinTween = null;
    if (spec.spin) {
        attacker.atkAngleOverride = 0;
        spinTween = scene.tweens.add({
            targets: attacker,
            atkAngleOverride: 360 * facing,
            duration: durationMs,
            onUpdate: () => attacker.active && attacker.atk.setAngle(attacker.atkAngleOverride)
        });
    }
    let bypassValue;
    if (kind === 'neutral') {
        bypassValue = { ignoreFacing: true };
    } else {
        bypassValue = {};
    }
    if (options.followUp) bypassValue.ignoreCanAttack = true;
    if (spec.hitbox || spec.extraReach) {
        const moveX = attacker.lastMoveX || facing;
        bypassValue.hitbox = {
            ...spec.hitbox,
            back: (spec.hitbox?.back ?? HITBOX.back) + (spec.extraReach?.back ?? 0),
            extendX: moveX * (spec.extraReach?.towardMove ?? 0)
        };
    }
    const onAerialHit = (hitScene, victim) => {
        spec.onHit?.(hitScene, victim);
        applyStun(hitScene, victim, victim.hitstunUntil - hitScene.time.now + aerialExtraStunMs(victim));
        jitterVictim(victim, AERIAL.jitter, AERIAL.jitterMs);
        if (spec.hold) {
            holdInPlace(hitScene, victim, options.holdMs ?? spec.hitstun);
            holdInPlace(hitScene, attacker, options.attackerHoldMs ?? 0);
        }
        if (kind === 'neutral' && options.followUp) {
            const stunEnds = Math.max(victim.hitstunUntil ?? 0, victim.stunUntil ?? 0);
            victim.neutralAirImmune = { from: attacker, until: stunEnds + NEUTRAL_AIR.recatchGraceMs };
        }
    };
    let skipTargetValue = null;
    if (kind === 'neutral') {
        skipTargetValue = victim => {
            const immune = victim.neutralAirImmune;
            return Boolean(immune) && immune.from === attacker && scene.time.now < immune.until;
        };
    }
    let knockbackValue = aerialLaunch(spec.launch, sideOf);
    if (spec.hold) knockbackValue = () => ({ x: 0, y: 0 });
    const hitstun = spec.hitstun + AERIAL.extraHitstunMs;
    strike(scene, attacker, target, {
        range: spec.range,
        damage: spec.damage,
        hitstun,
        hitstunGrowth: false,
        hitFreeze: AERIAL.hitFreeze,
        chargeFreeze: false,
        sound: 'light',
        missSound: 'miss',
        resetCombo: false,
        decelerateAfter: hitstun,
        bypass: bypassValue,
        direction: aim,
        knockback: knockbackValue,
        impact: AERIAL.impact,
        onHit: onAerialHit,
        skipTarget: skipTargetValue
    });
    recoverAfterAttack(scene, attacker, { recovery: spec.recoveryMs ?? AERIAL.recoveryMs });
    const startedAt = scene.time.now;
    let finished = false;
    let removeCheck = () => { };
    const finish = landed => {
        if (finished) return;
        finished = true;
        removeCheck();
        spinTween?.stop();
        if (attacker.attackSequence === sequence) attacker.atk.anims.timeScale = 1;
        if (aimAngle !== null && attacker.atkAngleOverride === aimAngle) attacker.atkAngleOverride = null;
        attacker.aerialActive = false;
        if (!attacker.active) return;
        if (spec.spin) attacker.atkAngleOverride = null;
        if (attacker.aimLock === spriteAim) attacker.aimLock = null;
        attacker.lastDir = { x: facing, y: 0 };
        if (!landed) return;
        hideAttackSprite(attacker);
        attacker.nextAttackTime = Math.max(attacker.nextAttackTime ?? 0, scene.time.now + spec.landingLagMs);
        slowWhileAttacking(scene, attacker, AERIAL.landingSpeedScale, spec.landingLagMs);
        kickSquash(attacker, AERIAL.landingSquash, spec.landingLagMs);
    };
    removeCheck = addSceneUpdateListener(scene, () => {
        if (!attacker.active || attacker.hitstun) return finish(false);
        if (!isAirborne(attacker)) return finish(true);
        if (scene.time.now - startedAt >= durationMs) finish(false);
    });
}

function continuesComboUpward(attacker) {
    return attacker.combo > 0 && attacker.comboTimer > 0 && aimsUp(attacker);
}

export function tryAerial(scene, attacker, target, animKey) {
    if (!hasAerials(attacker) || !isAirborne(attacker) || aimsDown(attacker)) return false;
    if (continuesComboUpward(attacker)) return false;
    const kind = aerialKind(scene, attacker);
    if (kind === 'neutral') {
        attacker.nextAttackTime = scene.time.now + neutralAirJabs(scene, attacker, target, animKey);
        return true;
    }
    aerialAttack(scene, attacker, target, animKey, kind);
    attacker.nextAttackTime = scene.time.now + getAttackCooldown(attacker);
    return true;
}

export function wantsPush(attacker) {
    const body = attacker.body;
    const airborne = Boolean(body) && !body.blocked.down && !body.touching.down && !attacker.onRamp;
    return Boolean(attacker.horizontalMovementActive);
}

export function aimsDown(attacker) {
    return attacker.lastDir.y > 0 || Boolean(attacker.scene?.playerInputs?.[attacker.slot]?.down);
}

function isDownLightAttack(xMul, yMul) {
    return xMul === 0 && yMul > 1;
}

function spikeLaunch(facing, speed, growth) {
    const angle = Phaser.Math.DegToRad(SPIKE.launchDegrees);
    return ({ target, kb, damageScale }) => {
        let power;
        if (growth) {
            power = speed * kb * damageScale;
        } else {
            power = speed;
        }
        const grounded = target.body.blocked.down || target.body.touching.down;
        const y = Math.sin(angle) * power;
        let yValue;
        if (grounded) {
            yValue = -y;
        } else {
            yValue = y;
        }
        return { x: facing * Math.cos(angle) * power, y: yValue };
    };
}

const WHIFF = { holdShare: 0.5, finishSlackMs: 50 };

export function startWhiffRecovery(scene, attacker, animKey, stunMs) {
    const anim = scene.anims.get(animKey);
    if (!anim || !attacker.active || attacker.eliminated) return;
    const stunEnd = scene.time.now + stunMs;
    const hitAt = attacker.lastHitAt;
    const sequence = attacker.attackSequence;
    attacker.hitstunUntil = Math.max(attacker.hitstunUntil ?? 0, stunEnd);
    attacker.attackBypassesHitstun = true;
    const recovery = {};
    attacker.whiffRecovery = recovery;
    attacker.unpushableUntil = Math.max(attacker.unpushableUntil ?? 0, stunEnd);
    attacker.setVelocityX(0);
    const interrupted = () => !attacker.active || attacker.eliminated ||
        attacker.lastHitAt !== hitAt || attacker.attackSequence !== sequence;
    const pin = () => {
        if (attacker.whiffRecovery !== recovery || !attacker.active) {
            scene.events.off('update', pin);
            return;
        }
        if (attacker.lastHitAt !== hitAt) {
            attacker.unpushableUntil = 0;
            finish();
            return;
        }
        attacker.setVelocityX(0);
    };
    scene.events.on('update', pin);
    const finish = () => {
        if (attacker.whiffRecovery !== recovery) return;
        attacker.whiffRecovery = false;
        scene.events.off('update', pin);
        if (!attacker.active || attacker.attackSequence !== sequence) return;
        attacker.attackBypassesHitstun = false;
        attacker.isAttacking = false;
        hideAttackSprite(attacker);
    };
    const reverse = () => {
        if (interrupted()) return finish();
        attacker.atk.once(`animationcomplete-${animKey}`, finish);
        const reverseMs = Math.max(1, stunEnd - scene.time.now);
        attacker.atk.playReverse({ key: animKey, frameRate: anim.frames.length * 1000 / reverseMs });
        scene.time.delayedCall(Math.max(0, stunEnd - scene.time.now) + WHIFF.finishSlackMs, finish);
    };
    const holdLastFrame = () => {
        if (interrupted()) return finish();
        const lastFrame = anim.frames[anim.frames.length - 1];
        attacker.atk.stop();
        attacker.atk.setTexture(lastFrame.textureKey, lastFrame.textureFrame);
        attacker.atk.setVisible(true);
        attacker.isAttacking = true;
        attacker.attackBypassesHitstun = true;
        scene.time.delayedCall(Math.max(0, stunEnd - scene.time.now) * WHIFF.holdShare, reverse);
    };
    if (attacker.atk.anims.isPlaying && attacker.atk.anims.currentAnim?.key === animKey) {
        attacker.atk.once(`animationcomplete-${animKey}`, holdLastFrame);
    } else {
        holdLastFrame();
    }
    scene.time.delayedCall(stunMs + WHIFF.finishSlackMs * 2, () => {
        if (attacker.attackSequence === sequence) finish();
    });
}

export function spikeAttack(scene, attacker, target, animKey, options = {}) {
    if (!attacker.canAttack || attacker.hitstun) return false;
    const {
        launchSpeed = SPIKE.launchSpeed,
        launchGrowth = false,
        recoveryMs = SPIKE.recoveryMs,
        animScale = 1,
        windupSound = null,
        whiffStunMs = 0,
        hitstunScale = SPIKE.hitstunScale,
        hit = {}
    } = options;
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const aim = { x: facing, y: 0 };
    let airFreeze = {};
    if (isAirborne(attacker)) airFreeze = { hitFreeze: AERIAL.hitFreeze, chargeFreeze: false };
    const lean = degrees => {
        attacker.setAngle(facing * degrees);
        attacker.atkAngleOverride = facing * (degrees + SPIKE.weaponExtraDegrees);
        attacker.atk.setAngle(attacker.atkAngleOverride);
    };
    attacker.aimLock = aim;
    attacker.lastDir = { ...aim };
    attacker.combo = 0;
    attacker.canAttack = false;
    attacker.nextAttackTime = scene.time.now + recoveryMs;
    const firstFrame = scene.anims.get(animKey)?.frames[0];
    attacker.atk.stop();
    if (firstFrame) attacker.atk.setTexture(firstFrame.textureKey, firstFrame.textureFrame);
    positionAttackSprite(attacker, animKey);
    attacker.isAttacking = true;
    let spiking = true;
    let diveGravity = null;
    const startDive = () => {
        const body = attacker.body;
        if (!body || body.blocked.down || body.touching.down) return;
        attacker.setVelocityY(Math.max(body.velocity.y, 0) + SPIKE.diveSpeed);
        diveGravity = body.gravity.y + SPIKE.diveGravity;
        body.setGravityY(diveGravity);
    };
    const endDive = () => {
        if (diveGravity === null || !attacker.body) return;
        if (attacker.body.gravity.y === diveGravity) attacker.body.setGravityY(diveGravity - SPIKE.diveGravity);
        diveGravity = null;
    };
    const swing = () => {
        setAttackSprite(attacker, animKey);
        attacker.atk.anims.timeScale = animScale;
        attacker.atk.setAngle(attacker.atkAngleOverride);
        startDive();
        attacker.atk.once(`animationcomplete-${animKey}`, () => {
            if (!spiking || !attacker.active) return;
            attacker.isAttacking = true;
            attacker.atk.setVisible(true);
            attacker.atk.setAngle(attacker.atkAngleOverride);
        });
    };
    const pose = { degrees: 0 };
    let poseTween = null;
    const tweenLean = (degrees, duration, ease) => {
        poseTween?.stop();
        poseTween = scene.tweens.add({
            targets: pose,
            degrees,
            duration,
            ease,
            onUpdate: () => attacker.active && lean(pose.degrees),
            onComplete: () => attacker.active && lean(degrees)
        });
    };
    const resetPose = () => {
        spiking = false;
        endDive();
        poseTween?.stop();
        if (!attacker.active) return;
        if (!attacker.atk.anims.isPlaying && !attacker.whiffRecovery) {
            attacker.isAttacking = false;
            hideAttackSprite(attacker);
        }
        attacker.setAngle(0);
        attacker.atkAngleOverride = null;
        attacker.atk.anims.timeScale = 1;
        if (attacker.aimLock === aim) attacker.aimLock = null;
        if (!attacker.activeGrab) attacker.atk.setAngle(getAttackSpriteAngle(attacker));
    };
    const release = () => {
        if (!attacker.active) return;
        swing();
        tweenLean(SPIKE.leanDegrees, SPIKE.smashMs, 'Quad.easeIn');
        if (windupSound) scene.sound.play(windupSound);
        attacker.canAttack = true;
        endDive();
        const landed = strike(scene, attacker, target, {
            ...SPIKE.hit,
            ...hit,
            ...airFreeze,
            range: hit.range ?? SPIKE.range,
            bypass: { verticalReach: SPIKE.verticalReach, minDot: SPIKE.minDot, solidPlatforms: true },
            direction: aim,
            fixedLaunch: !launchGrowth,
            impact: { weaponAngle: SPIKE.leanDegrees + SPIKE.weaponExtraDegrees, facing },
            knockback: spikeLaunch(facing, launchSpeed, launchGrowth)
        });
        if (!landed) attacker.combo = 0;
        if (!landed && whiffStunMs) startWhiffRecovery(scene, attacker, animKey, whiffStunMs);
        if (landed && hitstunScale !== 1) {
            const now = scene.time.now;
            getEnemies(scene, attacker)
                .filter(foe => foe.lastHitAt === now && foe.hitstunUntil > now)
                .forEach(foe => stretchHitstun(scene, foe, hitstunScale));
        }
        attacker.nextAttackTime = scene.time.now + recoveryMs;
        recoverAfterAttack(scene, attacker, { recovery: recoveryMs });
        clearQueuedStunTimers(scene, attacker, target);
        scene.time.delayedCall(SPIKE.poseHoldMs + SPIKE.smashMs, resetPose);
    };
    lean(0);
    const unlockAim = lockAimDuringWindup(attacker);
    try {
        release();
    } finally {
        unlockAim();
    }
    return true;
}

const UP_LIGHT_ATTACK_AIM = { degrees: 65, holdMs: 300, extraStunMs: 400 };
const LIGHT_ATTACK_FEEL = { squash: -0.18, speedScale: 0.6, fallbackMs: 300 };

function aimUpLightAttack(scene, attacker) {
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const angle = Phaser.Math.DegToRad(UP_LIGHT_ATTACK_AIM.degrees);
    const aim = { x: facing * Math.cos(angle), y: -Math.sin(angle) };
    attacker.aimLock = aim;
    attacker.lastDir = { ...aim };
    attacker.atkAngleOverride = -facing * UP_LIGHT_ATTACK_AIM.degrees;
    const release = () => {
        if (attacker.aimLock !== aim) return;
        attacker.aimLock = null;
        attacker.atkAngleOverride = null;
        attacker.lastDir = { x: 0, y: -1 };
        if (!attacker.activeGrab) attacker.atk.setAngle(getAttackSpriteAngle(attacker));
    };
    scene.time.delayedCall(UP_LIGHT_ATTACK_AIM.holdMs, release);
    return release;
}

export function lightAttack(scene, attacker, target, {
    animKey,
    kb = 0.1,
    xMul = 1,
    yMul = 0,
    range = 120,
    freeze = 80,
    sfx = 'anyhit',
    kbTime = 200,
    onHit = null,
    onUse = null
}) {
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun) return;
    const spikeAnim = getCharacterScript(attacker)?.spikeAnimation?.(attacker) ?? animKey;
    let lightAttackAnim;
    if (isDownLightAttack(xMul, yMul)) {
        lightAttackAnim = spikeAnim;
    } else {
        lightAttackAnim = animKey;
    }
    const lightAttackMs = scene.anims.get(lightAttackAnim)?.duration ?? LIGHT_ATTACK_FEEL.fallbackMs;
    kickSquash(attacker, LIGHT_ATTACK_FEEL.squash, lightAttackMs);
    slowWhileAttacking(scene, attacker, LIGHT_ATTACK_FEEL.speedScale, lightAttackMs);
    if (isDownLightAttack(xMul, yMul)) {
        onUse?.(scene);
        return spikeAttack(scene, attacker, target, spikeAnim, {
            launchGrowth: false,
            hit: { damage: kb, sound: sfx, hitFreeze: freeze, hitstun: kbTime + 300, decelerateAfter: kbTime, onHit }
        });
    }
    const arcs = isUpLightAttack(xMul, yMul);
    let releaseUpLightAttackAim;
    if (arcs) {
        releaseUpLightAttackAim = aimUpLightAttack(scene, attacker);
    } else {
        releaseUpLightAttackAim = null;
    }
    setAttackSprite(attacker, animKey);
    if (arcs) {
        attacker.atk.setAngle(attacker.atkAngleOverride);
        attacker.atk.once(`animationcomplete-${animKey}`, releaseUpLightAttackAim);
    }
    if (onUse) {
        onUse(scene);
    }
    let bypassValue2;
    if (arcs) {
        bypassValue2 = { verticalReach: { up: UP_LIGHT_ATTACK_RANGE, down: 25 } };
    } else {
        bypassValue2 = {};
    }
    let directionValue;
    if (arcs) {
        directionValue = { x: 0, y: -1 };
    } else {
        directionValue = null;
    }
    let onHitValue;
    if (arcs) {
        onHitValue = (hitScene, victim) => {
                onHit?.(hitScene);
                startUpLightAttackArc(hitScene, attacker, victim);
                applyStun(hitScene, victim, victim.hitstunUntil - hitScene.time.now + UP_LIGHT_ATTACK_AIM.extraStunMs);
            };
    } else {
        onHitValue = onHit;
    }
    let knockbackValue;
    if (arcs) {
        knockbackValue = null;
    } else {
        knockbackValue = {
            x: 1000 * xMul,
            y: 500 * yMul,
            growth: false,
            maxDamageScale: 2
        };
    }
    let decelerateAfterValue;
    if (arcs) {
        decelerateAfterValue = null;
    } else {
        decelerateAfterValue = kbTime;
    }
    const hit = strike(scene, attacker, target, {
        range,
        bypass: bypassValue2,
        direction: directionValue,
        damage: kb,
        hitstun: kbTime + 300,
        hitstunGrowth: false,
        hitFreeze: freeze,
        sound: sfx,
        onHit: onHitValue,
        knockback: knockbackValue,
        decelerateAfter: decelerateAfterValue,
        impact: 'wee',
        missSound: 'miss'
    });
    if (!hit) attacker.combo = 0;

    recoverAfterAttack(scene, attacker, { recovery: 300 });
    attacker.nextAttackTime = scene.time.now + 400;
    return hit;
}

export function tryAttack(scene, attacker, target, animKey, thirdAnimKey) {
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun) return;
    if (tryAerial(scene, attacker, target, animKey)) return;

    if (attacker.combo >= 2) {
        thirdAttack(scene, attacker, target, thirdAnimKey);
    } else if (aimsDown(attacker)) {
        spikeAttack(scene, attacker, target, animKey);
    } else {
        if (wantsPush(attacker)) {
            pushAttack(scene, attacker, target, animKey);
        } else {
            attack(scene, attacker, target, animKey);
        }
    }
    attacker.nextAttackTime = scene.time.now + getAttackCooldown(attacker);
}

export function downslamAttack(scene, attacker) {
    attacker.isAttacking = false;
    spawnDirtBurst(scene, attacker.x, attacker.y, 16, 6, 10, 1.5);
    spawnGroundImpact(scene, attacker, 0, -1);
    scene.sound.play('slamimpact');

    let hit = false;
    for (const target of getEnemies(scene, attacker)) {
        const dx = target.x - attacker.x;
        const dy = target.y - attacker.y;
        const inReach = Math.hypot(dx, dy) <= 125 || punishesBlockStun(attacker, target, { x: 0, y: 1 });
        if (!inReach || isInvincible(target) || isBlockedByWall(attacker, target)) continue;

        let direction;
        if (dx === 0) {
            direction = attacker.lastDir.x || 1;
        } else {
            direction = Math.sign(dx);
        }
        target.flash();
        landHit(scene, attacker, target, {
            damage: 0.10,
            plankDamage: 0,
            hitstun: 500,
            hitstunGrowth: false,
            sound: 'anyhit',
            resetCombo: false,
            knockback: ({ kb }) => ({ x: 100 * kb * direction, y: -500 * kb }),
            decelerateAfter: victim => 200 * victim.KBmultiplier
        });
        hit = true;
    }
    getCharacterScript(attacker)?.onDownslam?.(sharedAttackHelpers, scene, attacker);
    return hit;
}

const DASH_TRAIL = { everyMs: 15, lingerMs: 150 };

function startDashTrail(player, ms) {
    player.dashTrail = { until: player.scene.time.now + ms + DASH_TRAIL.lingerMs, everyMs: DASH_TRAIL.everyMs };
}

export function shoveDash(scene, attacker, foe, dash) {
    const facing = attacker.lastDir.x || attacker.facingX || 1;
    attacker.lastDir = { x: facing, y: 0 };
    attacker.shoveDashing = true;
    foe.body.setAllowGravity(false);
    foe.setVelocity(0, 0);
    foe.willDecelerate = false;
    foe.hitstunUntil = Math.max(foe.hitstunUntil ?? 0, scene.time.now + dash.holdMs);
    const shoveTo = foe.x + facing * dash.shove;
    scene.tweens.add({
        targets: foe,
        x: shoveTo,
        duration: dash.shoveMs,
        ease: 'Cubic.easeOut',
        onUpdate: () => foe.setVelocity(0, 0),
        onComplete: () => {
            if (foe.body) foe.body.setAllowGravity(true);
        }
    });

    const startedAt = scene.time.now;
    const startX = attacker.x;
    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        removeUpdate();
        attacker.body.setAllowGravity(true);
        attacker.afterimage = false;
        attacker.shoveDashing = false;
        attacker.isUsingSideAbility = wasUsingAbility;
        if (!attacker.hitstun) attacker.setVelocityX(attacker.body.velocity.x / dash.endSlowdown);
    };
    const wasUsingAbility = attacker.isUsingSideAbility;
    attacker.isUsingSideAbility = true;
    attacker.hasHitSideAbility = true;
    attacker.freezeUntil = scene.time.now - 1;
    attacker.afterimage = true;
    startDashTrail(attacker, dash.maxMs / 2);
    attacker.body.setAllowGravity(false);
    const dashSound = dash.sound ?? 'swosh';
    let playArg;
    if (Array.isArray(dashSound)) {
        playArg = Phaser.Utils.Array.GetRandom(dashSound);
    } else {
        playArg = dashSound;
    }
    scene.sound.play(playArg);
    const update = () => {
        if (!attacker.active || attacker.hitstun || scene.time.now - startedAt > dash.maxMs) {
            finish();
            return;
        }
        let foeX;
        if (foe.active) {
            foeX = foe.x;
        } else {
            foeX = shoveTo;
        }
        let fullStopAtPart;
        if (facing > 0) {
            fullStopAtPart = Math.max(foeX, shoveTo);
        } else {
            fullStopAtPart = Math.min(foeX, shoveTo);
        }
        const fullStopAt = fullStopAtPart - facing * dash.gap;
        const stopAt = startX + (fullStopAt - startX) * dash.distanceScale;
        const left = (stopAt - attacker.x) * facing;
        if (left <= dash.arriveSlop) {
            attacker.setVelocity(0, 0);
            finish();
            return;
        }
        const frameSeconds = Math.max(scene.game.loop.delta, 1) / 1000;
        attacker.freezeUntil = scene.time.now - 1;
        attacker.setVelocity(facing * Math.min(dash.speed, left / frameSeconds), 0);
    };
    const removeUpdate = addSceneUpdateListener(scene, update);
}

export const CHARGE = { fullMs: 650, maxHoldMs: 1500, moveSpeedScale: 0.5, minSpeedFraction: 0.85, maxBonus: 0.5, leanDegrees: -20, sidePivotDegrees: -100, tuckAmount: 0.55, applyMs: 700, chargedRecoveryMs: 450, crashEase: 'Quad.easeIn', crashSpeed: 3, minVerticalSpeed: 150 };

function activeChargeRelease(attacker) {
    const release = attacker.chargeRelease;
    if (!release || !release.inCall) return null;
    return release;
}

export function chargeFraction(attacker) {
    return activeChargeRelease(attacker)?.fraction ?? 0;
}

export function isChargedAttack(attacker) {
    return Boolean(activeChargeRelease(attacker)?.charged);
}

function usesChargedAttack(player) {
    return hasAerials(player) && getCharacterStat(player, 'chargedAttack', true) &&
        !isAirborne(player) && !aimsDown(player);
}

export function chargedAttack(scene, attacker, target) {
    if (deathRayAttackLocked(scene) || attackLockedByBlock(scene, attacker) || attackLocked(scene, attacker)) return false;
    const animKey = getCharacterScript(attacker)?.spikeAnimation?.(attacker);
    if (animKey) setAttackSprite(attacker, animKey);
    const fraction = spendChargeAsMove(attacker);
    const finisher = STANDARD_HITS.finisher;
    const hit = strike(scene, attacker, target, {
        ...finisher,
        damage: finisher.damage * (1 + CHARGED_HIT.damageBonus * fraction),
        knockback: { ...finisher.knockback, x: finisher.knockback.x + CHARGED_HIT.extraLaunchX * fraction },
        hitstun: finisher.hitstun + CHARGED_HIT.extraHitstunMs,
        ...getCharacterStat(attacker, 'chargedHit', null),
        missSound: 'miss'
    });
    attacker.combo = 0;
    clearQueuedStunTimers(scene, attacker, target);
    recoverAfterAttack(scene, attacker, { recovery: CHARGE.chargedRecoveryMs });
    attacker.nextAttackTime = scene.time.now + CHARGE.chargedRecoveryMs;
    return hit;
}

export function chargeReachX(attacker) {
    const release = activeChargeRelease(attacker);
    if (!release || !release.sideways) return 0;
    return CHARGE_REACH_X;
}

export function chargeFrameIndex(attacker) {
    return activeChargeRelease(attacker)?.frameIndex ?? 0;
}

export function spendChargeAsMove(attacker) {
    const fraction = chargeFraction(attacker);
    if (attacker.chargeRelease) attacker.chargeRelease.power = 1;
    return fraction;
}

export function atChargeSpeed(player) {
    const velocity = player.body?.velocity;
    if (!velocity) return false;
    const aimY = player.lastDir?.y ?? 0;
    if (aimY > 0) return velocity.y >= CHARGE.minVerticalSpeed;
    if (aimY < 0) return -velocity.y >= CHARGE.minVerticalSpeed;
    const speed = Math.abs(velocity.x);
    return Boolean(player.horizontalMovementActive) && player.movementSpeed > 0 &&
        speed >= CHARGE.minSpeedFraction * player.movementSpeed;
}

function canChargeAttack(player, { anySpeed = false } = {}) {
    return !player.isBot && !player.combo && !attackBusy(player) && (anySpeed || atChargeSpeed(player)) && !player.activeGrab && !usesToggleAttack(player) &&
        getCharacterStat(player, 'canChargeAttacks', true) &&
        player.canAttack && !player.hitstun && player.scene.time.now >= (player.nextAttackTime ?? 0);
}

function chargePose(player, charge, t) {
    charge.progress = t;
    const lean = CHARGE.leanDegrees * t;
    player.setAngle(charge.facing * lean);
    if (charge.pull) {
        const frames = player.scene.anims.get(charge.animKey)?.frames;
        const frameIndex = Math.round(charge.pullFrames * t);
        const frame = frames?.[frameIndex];
        if (!frame) return;
        charge.frameIndex = frameIndex;
        player.atk.setTexture(frame.textureKey, frame.textureFrame);
        if (charge.anchor) player.atk.setScale(getAttackSpriteScale(player, frame.textureKey));
        return;
    }
    if (!charge.sideways || charge.tuck) return;
    player.atkAngleOverride = charge.facing * CHARGE.sidePivotDegrees * t;
    player.atk.setAngle(player.atkAngleOverride);
}

export function orbitChargingWeapon(player) {
    const crash = player.chargeCrash;
    if (crash && !player.activeGrab && player.attackSequence === crash.sequence) {
        const crashRadians = Phaser.Math.DegToRad(crash.angle);
        const crashDx = player.atk.x - player.x + (crash.shift ?? 0);
        const crashDy = player.atk.y - player.y;
        if (crash.keepVisible) player.atk.setVisible(true);
        player.atk.setPosition(
            player.x + crashDx * Math.cos(crashRadians) - crashDy * Math.sin(crashRadians),
            player.y + crashDx * Math.sin(crashRadians) + crashDy * Math.cos(crashRadians)
        );
        return;
    }
    const pivot = player.weaponPivot;
    if (pivot && !player.activeGrab) {
        const pivotRadians = Phaser.Math.DegToRad(pivot.degrees);
        const pivotDx = player.atk.x - player.x;
        const pivotDy = player.atk.y - player.y;
        player.atk.setPosition(
            player.x + pivotDx * Math.cos(pivotRadians) - pivotDy * Math.sin(pivotRadians),
            player.y + pivotDx * Math.sin(pivotRadians) + pivotDy * Math.cos(pivotRadians)
        );
        return;
    }
    const charge = player.attackCharge;
    if (!charge || player.activeGrab || !charge.progress) return;
    let reach = 0;
    if (charge.sideways) reach = charge.facing * CHARGE_REACH_X * charge.progress;
    const dx = player.atk.x - player.x + reach;
    const dy = player.atk.y - player.y;
    if (charge.pull) {
        if (!charge.anchor) return;
        const offset = getAttackSpriteOffset(player, player.atk.texture.key);
        player.atk.setPosition(player.x + charge.anchor.dx + reach + offset.x, player.y + charge.anchor.dy + offset.y);
        return;
    }
    if (charge.tuck) {
        const pull = 1 - CHARGE.tuckAmount * charge.progress;
        player.atk.setPosition(player.x + dx * pull, player.y + dy * pull);
        return;
    }
    if (!charge.sideways) return;
    const radians = Phaser.Math.DegToRad(charge.facing * CHARGE.sidePivotDegrees * charge.progress);
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    player.atk.setPosition(player.x + dx * cos - dy * sin, player.y + dx * sin + dy * cos);
}

const CHARGE_FX = {
    radius: 46,
    lifespan: 280,
    slowFrequency: 70,
    fastFrequency: 22,
    tint: [0xffffff, 0xfff3b0, 0xffd34d],
    shakePx: 3
};

function makeChargeEmitter(scene) {
    const emitter = scene.add.particles(0, 0, '__WHITE', {
        x: { min: -CHARGE_FX.radius, max: CHARGE_FX.radius },
        y: { min: -CHARGE_FX.radius, max: CHARGE_FX.radius },
        moveToX: 0,
        moveToY: 0,
        scale: { start: 1.6, end: 0.4 },
        alpha: { start: 0.2, end: 1 },
        tint: CHARGE_FX.tint,
        lifespan: CHARGE_FX.lifespan,
        frequency: CHARGE_FX.slowFrequency,
        quantity: 1,
        emitting: false
    });
    scene.objs.add(emitter);
    return emitter;
}

export function updateChargeEffects(scene, player) {
    const charge = player.attackCharge;
    if (!charge || !player.active) {
        if (player.chargeEmitter?.emitting) player.chargeEmitter.stop();
        return;
    }
    if (!player.chargeEmitter) player.chargeEmitter = makeChargeEmitter(scene);
    const emitter = player.chargeEmitter;
    const progress = charge.progress ?? 0;
    const weaponShown = Boolean(player.atk?.visible);
    let target = player;
    if (weaponShown) target = player.atk;
    emitter.setPosition(target.x, target.y);
    emitter.setDepth(Math.max(player.depth, player.atk?.depth ?? 0) + 1);
    emitter.frequency = Phaser.Math.Linear(CHARGE_FX.slowFrequency, CHARGE_FX.fastFrequency, progress);
    if (!emitter.emitting) emitter.start();
    if (!weaponShown || progress <= 0) return;
    const shake = CHARGE_FX.shakePx * progress;
    player.atk.x += Phaser.Math.FloatBetween(-shake, shake);
    player.atk.y += Phaser.Math.FloatBetween(-shake, shake);
}

function crashChargedWeapon(scene, player, startAngle, startShift, local = 0) {
    const durationMs = scene.anims.get(player.lastAttackAnim)?.duration ?? 0;
    if (durationMs <= 0) return;
    const crash = { sequence: player.attackSequence, angle: startAngle, shift: startShift, local };
    player.chargeCrash = crash;
    scene.tweens.add({
        targets: crash,
        angle: 0,
        shift: 0,
        duration: durationMs / CHARGE.crashSpeed,
        ease: CHARGE.crashEase,
        onUpdate: () => applyChargeCrash(player, crash),
        onComplete: () => endChargeCrash(player, crash)
    });
    applyChargeCrash(player, crash);
}

function applyChargeCrash(player, crash) {
    if (player.chargeCrash !== crash) return;
    if (!player.active || player.attackSequence !== crash.sequence) {
        endChargeCrash(player, crash);
        return;
    }
    crash.applied = crash.angle + (crash.local ?? 0);
    player.atkAngleOverride = crash.applied;
    player.atk.setAngle(crash.applied);
    if (crash.keepVisible) player.atk.setVisible(true);
}

function endChargeCrash(player, crash) {
    if (player.chargeCrash !== crash) return;
    player.chargeCrash = null;
    if (player.atkAngleOverride === crash.applied) player.atkAngleOverride = null;
}

function swingUppercut(scene, player, facing, aim) {
    const swing = { sequence: player.attackSequence, angle: 0, local: 0, keepVisible: true };
    player.chargeCrash = swing;
    const apply = () => applyChargeCrash(player, swing);
    const finish = () => {
        const ours = player.chargeCrash === swing;
        endChargeCrash(player, swing);
        if (player.aimLock === aim) player.aimLock = null;
        if (ours && player.active && player.attackSequence === swing.sequence) hideAttackSprite(player);
    };
    apply();
    scene.tweens.add({
        targets: swing,
        angle: -facing * UPPERCUT.orbitDegrees,
        local: -facing * UPPERCUT.localDegrees,
        duration: UPPERCUT.swingMs,
        ease: 'Quad.easeOut',
        onUpdate: apply,
        onComplete: () => {
            if (player.chargeCrash !== swing) return finish();
            scene.tweens.add({
                targets: swing,
                angle: 0,
                local: 0,
                duration: UPPERCUT.returnMs,
                ease: 'Quad.easeIn',
                onUpdate: apply,
                onComplete: finish
            });
        }
    });
}

function clearChargePose(player, charge) {
    player.setAngle(0);
    if (charge.sideways && !charge.tuck) player.atkAngleOverride = null;
    if (player.aimLock === charge.aim) player.aimLock = null;
    if (!player.isAttacking) hideAttackSprite(player);
}

export function startAttackCharge(scene, player, options = {}) {
    if (!canChargeAttack(player, options)) return false;
    const facing = player.facingX || Math.sign(player.lastDir.x) || 1;
    const aim = { ...player.lastDir };
    const chargePoseStyle = getCharacterStat(player, 'chargePose', 'orbit');
    const chargeAnimation = getCharacterStat(player, 'chargeAnimation', null);
    const animKey = chargeAnimation ?? getCharacterScript(player)?.spikeAnimation?.(player);
    const charge = { startedAt: scene.time.now, facing, aim, sideways: aim.y === 0, tuck: chargePoseStyle === 'tuck', pull: chargePoseStyle === 'pull', pullFrames: getCharacterStat(player, 'chargePullFrames', 0), animKey, frameIndex: 0, anchor: null };
    player.attackCharge = charge;
    player.aimLock = aim;
    let firstFrame;
    if (animKey) {
        firstFrame = scene.anims.get(animKey)?.frames[0];
    } else {
        firstFrame = null;
    }
    if (firstFrame) {
        player.atk.stop();
        player.atk.setTexture(firstFrame.textureKey, firstFrame.textureFrame);
        positionAttackSprite(player, animKey);
        player.atk.setVisible(true);
        if (chargeAnimation) {
            const startOffset = getAttackSpriteOffset(player, firstFrame.textureKey);
            charge.anchor = { dx: player.atk.x - player.x - startOffset.x, dy: player.atk.y - player.y - startOffset.y };
        }
    }
    return true;
}

export function playChargeWindup(scene, player, durationMs) {
    const facing = player.facingX || Math.sign(player.lastDir.x) || 1;
    const aim = { x: facing, y: 0 };
    player.lastDir = { ...aim };
    const animKey = getCharacterScript(player)?.spikeAnimation?.(player);
    const charge = { startedAt: scene.time.now, facing, aim, sideways: true, tuck: false, pull: false, pullFrames: 0, animKey, frameIndex: 0, anchor: null, scripted: true };
    player.attackCharge = charge;
    player.aimLock = aim;
    const firstFrame = scene.anims.get(animKey)?.frames[0];
    if (firstFrame) {
        player.atk.stop();
        player.atk.setTexture(firstFrame.textureKey, firstFrame.textureFrame);
        positionAttackSprite(player, animKey);
        player.atk.setVisible(true);
    }
    const removeUpdate = addSceneUpdateListener(scene, () => {
        if (player.attackCharge !== charge) {
            removeUpdate();
            return;
        }
        chargePose(player, charge, Phaser.Math.Clamp((scene.time.now - charge.startedAt) / durationMs, 0, 1));
    });
    return () => {
        removeUpdate();
        if (player.attackCharge !== charge) return null;
        player.attackCharge = null;
        const crashAngle = charge.facing * CHARGE.sidePivotDegrees * (charge.progress ?? 0);
        clearChargePose(player, charge);
        return crashAngle;
    };
}

export function crashFromCharge(scene, player, crashAngle, local = 0) {
    crashChargedWeapon(scene, player, crashAngle, 0, local);
}

export function stepAttackCharge(scene, player, input, victim) {
    const charge = player.attackCharge;
    if (!charge) return false;
    const now = scene.time.now;
    const interrupted = !player.active || player.hitstun || player.stunned || player.blocking ||
        player.isUsingSideAbility || player.ledge || player.activeGrab || player.grabbedBy;
    if (interrupted) {
        player.attackCharge = null;
        clearChargePose(player, charge);
        return true;
    }
    if (charge.scripted) return true;
    const heldMs = now - charge.startedAt;
    if (input.attack && heldMs < CHARGE.maxHoldMs) {
        chargePose(player, charge, Phaser.Math.Clamp(heldMs / CHARGE.fullMs, 0, 1));
        return true;
    }
    let crashAngle = 0;
    if (charge.sideways && !charge.tuck && !charge.pull) {
        crashAngle = charge.facing * CHARGE.sidePivotDegrees * (charge.progress ?? 0);
    }
    const sequenceBeforeRelease = player.attackSequence;
    player.attackCharge = null;
    clearChargePose(player, charge);
    const fraction = Phaser.Math.Clamp(heldMs / CHARGE.fullMs, 0, 1);
    const charged = true;
    let power;
    if (charged && getCharacterStat(player, 'chargeStyle', 'power') === 'power') {
        power = 1 + CHARGE.maxBonus * fraction;
    } else {
        power = 1;
    }
    const release = { fraction, charged, power, sideways: charge.sideways, frameIndex: charge.frameIndex ?? 0, inCall: true, sequence: null, until: now + CHARGE.applyMs };
    player.chargeRelease = release;
    try {
        if (charged && usesChargedAttack(player)) chargedAttack(scene, player, victim);
        else handleAttack(scene, player, victim);
    } finally {
        release.inCall = false;
        release.sequence = player.attackSequence;
    }
    const newAttack = player.isAttacking && player.attackSequence !== sequenceBeforeRelease;
    let reachShift = 0;
    if (newAttack && charge.sideways && player.atkPose?.sequence === player.attackSequence) {
        player.atkPose.dx += charge.facing * CHARGE_REACH_X;
        reachShift = -charge.facing * CHARGE_REACH_X * (1 - (charge.progress ?? 0));
    }
    if (newAttack && (crashAngle !== 0 || reachShift !== 0) && !charge.tuck && !charge.pull && charge.sideways) {
        crashChargedWeapon(scene, player, crashAngle, reachShift);
    }
    return true;
}

export function slowWhileAttacking(scene, player, scale, ms) {
    player.attackSlowScale = scale;
    player.attackSlowUntil = scene.time.now + ms;
}

const sharedAttackHelpers = {
    startWhiffRecovery,
    chargeFraction,
    chargeFrameIndex,
    chargeReachX,
    isChargedAttack,
    spendChargeAsMove,
    shoveDash,
    tryAerial,
    slowWhileAttacking,
    startDashTrail,
    lethalKnockbackScale,
    NET_IMMUNITY_MS,
    strike,
    blocksHit,
    deflects,
    releaseCounter,
    trackDeflectable,
    landHit,
    capHorizontalLaunchY,
    STANDARD_HITS,
    playChargeWindup,
    crashFromCharge,
    recoverAfterAttack,
    afterWindup,
    lockAimDuringWindup,
    scheduleDecelerate,
    clearQueuedStunTimers,
    queueStunRelease,
    playHitSound,
    attack,
    pushAttack,
    thirdAttack,
    lightAttack,
    aimsDown,
    wantsPush,
    spikeAttack,
    applyStun,
    stretchHitstun,
    tryAttack,
    damagePlanksInAttack,
    damagePlanksInBounds,
    addSceneUpdateListener,
    addProjectilePlatformColliders,
    getMapPlatforms,
    platformsWithoutStandingPlatform,
    getGroundedPlatform,
    getAttackSpriteOffset,
    getAttackSpriteFlipX,
    getAttackSpriteAngle,
    applyKnockback,
    getAttackDamageScale,
    getHeatStat,
    getAttackCooldown,
    getProjectileBlockingPlatforms,
    attackIsElligible,
    punishesBlockStun,
    spriteRegion,
    isBlockedByWall,
    isInvincible,
    setAttackSprite,
    positionAttackSprite,
    hideAttackSprite,
    hitFreeze,
    startSideAbilityCooldown,
    spawnSlashEffect,
    spawnDirtBurst,
    spawnCrater,
    spawnExplosion,
    spawnImpact,
    spawnGroundImpact,
    spawnHealFlash,
    damagePlank,
    fadeOutWall,
    removeGrass,
    cutNearbyGrass,
    plantGrass,
    hasOwnGrassNear,
    getGrassPlatform,
    triggerScreenShake,
    getEnemies,
    applySkin,
    nearestEnemy,
    overlapEnemies,
    distanceBetween: (first, second) => Phaser.Math.Distance.Between(
        first.x, first.y, second.x, second.y
    )
};

export function attackBusy(attacker) {
    return Boolean(getCharacterScript(attacker)?.attackBusy?.(attacker));
}

function attackLocked(scene, attacker) {
    return scene.time.now < (attacker.attackLockedUntil ?? 0) || isSuppressed(attacker) || attackBusy(attacker);
}

export function handleAttack(scene, attacker, victim) {
    if (deathRayAttackLocked(scene) || attackLockedByBlock(scene, attacker) || attackLocked(scene, attacker)) return;
    return getCharacterScript(attacker)?.handleAttack(sharedAttackHelpers, scene, attacker, victim);
}

export function updateChainsawWood(scene, attacker, victim) {
    return getCharacterScript(attacker)?.updateChainsawWood?.(scene, attacker, victim);
}

export function tryExtraJump(scene, player, victim) {
    return getCharacterScript(player)?.tryExtraJump?.(scene, player, victim) ?? false;
}

export function canExtraJump(player) {
    return getCharacterScript(player)?.canExtraJump?.(player) ?? false;
}

export function handleSmackSlam(scene, attacker, target, smack) {
    const slam = getCharacterScript(attacker)?.variantSmackSlams?.[attacker.variant];
    if (!slam) return false;
    return slam(sharedAttackHelpers, scene, attacker, target, smack);
}

export function handleMatchEnd(scene, player) {
    return getCharacterScript(player)?.onMatchEnd?.(scene, player);
}

export function updateCharacter(scene, player, victim) {
    return getCharacterScript(player)?.update?.(sharedAttackHelpers, scene, player, victim);
}

export function toggleChainsawMode(scene, attacker) {
    return getCharacterScript(attacker)?.toggleChainsawMode?.(scene, attacker);
}

export function usesToggleAttack(attacker) {
    return getCharacterScript(attacker)?.toggleAttackVariants?.includes(attacker.variant) ?? false;
}

export function getAbilityMeter(scene, player) {
    return getCharacterScript(player)?.abilityMeter?.(scene, player) ?? null;
}

export function hasMiscButton(name, variant) {
    return getCharacterScript({ name: name.toUpperCase() })?.miscVariants?.includes(variant) ?? false;
}

export function handleMisc(scene, attacker, victim) {
    const characterScript = getCharacterScript(attacker);
    if (!characterScript?.miscVariants?.includes(attacker.variant)) return;
    return characterScript.handleMisc?.(sharedAttackHelpers, scene, attacker, victim);
}

export function tryQuickslamJump(scene, attacker, currentTime) {
    return getCharacterScript(attacker)?.tryQuickslamJump?.(
        sharedAttackHelpers, scene, attacker, currentTime
    ) ?? false;
}

function abilityLockedBySmack(scene, attacker) {
    if (attacker.smack) return true;
    return scene.time.now < (attacker.smackEndlagUntil ?? 0) || isSuppressed(attacker);
}

export function handleDirAbility(scene, attacker, direction, currentTime, victim, force = false) {
    if (abilityLockedBySmack(scene, attacker) || attackBusy(attacker)) return;
    const characterScript = getCharacterScript(attacker);
    if (force) attacker.lastTap[direction] = currentTime - 1;
    return characterScript?.handleDirAbility(
        sharedAttackHelpers, scene, attacker, direction, currentTime, victim
    );
}

export function hasUpAbility(attacker) {
    return Boolean(getCharacterScript(attacker)?.upAbilityVariants?.includes(attacker.variant));
}

export function hasDownAbility(attacker) {
    return Boolean(getCharacterScript(attacker)?.downAbilityVariants?.includes(attacker.variant));
}

export function handleNeutralAbility(scene, attacker, victim) {
    if (abilityLockedBySmack(scene, attacker) || attackBusy(attacker)) return;
    const characterScript = getCharacterScript(attacker);
    const variantHandler = characterScript?.variantNeutralAbilities?.[attacker.variant];
    const handler = variantHandler ?? characterScript?.handleNeutralAbility;
    return handler?.(sharedAttackHelpers, scene, attacker, victim);
}

export function handleDirAbilityAttack(scene, attacker, victim) {
    if (attackBusy(attacker)) return;
    return getCharacterScript(attacker)?.handleDirAbilityAttack?.(
        sharedAttackHelpers, scene, attacker, victim
    );
}

export function handleHorizantalLightAttack(scene, attacker, victim, direction) {
    if (deathRayAttackLocked(scene) || attackLockedByBlock(scene, attacker) || attackLocked(scene, attacker)) return;
    return getCharacterScript(attacker)?.handleHorizantalLightAttack(
        sharedAttackHelpers, scene, attacker, victim, direction
    );
}

export function handleDownLightAttack(scene, attacker, victim) {
    if (deathRayAttackLocked(scene) || attackLockedByBlock(scene, attacker) || attackLocked(scene, attacker)) return;
    return getCharacterScript(attacker)?.handleDownLightAttack(sharedAttackHelpers, scene, attacker, victim);
}

export function handleUpLightAttack(scene, attacker, victim) {
    if (deathRayAttackLocked(scene) || attackLockedByBlock(scene, attacker) || attackLocked(scene, attacker)) return;
    return getCharacterScript(attacker)?.handleUpLightAttack(sharedAttackHelpers, scene, attacker, victim);
}
