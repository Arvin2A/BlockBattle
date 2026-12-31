// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { getEnemies, isTeammate } from './targets.js';
import { attackIsElligible } from './eligibility.js';
import { applyKnockback, deathRayDelay, hitFreeze, lethalKnockbackScale, markDownwardLaunch, shakeVictim } from './knockback.js';
import { addSceneUpdateListener } from './effects.js';
import { damagePlanksInAttack } from './planks.js';
import { cutGrassInSwing } from './grass.js';
import { hideAttackSprite } from './attackSprite.js';
import { getAttackCooldown, getAttackDamageScale, getCharacterStat, getHitSound, getKnockbackResistance } from './characterStats.js';
import { blocksHit, blockStyle, BLOCK, isPerfectBlock } from './block.js';
import { showHitImpact } from './impacts.js';
import { staleScale } from './staleMoves.js';

const PLUNGE_KNOCKBACK_BONUS = 0.6;
const HORIZONTAL_MAX_UPWARD_LAUNCH = 500;

export function capHorizontalLaunchY(y) {
    return Math.max(y, -HORIZONTAL_MAX_UPWARD_LAUNCH);
}
const MIN_DEFAULT_DECELERATE_MS = 100;

export function clearQueuedStunTimers(scene, attacker, target) {
    if (attacker.revokeAggressorStun) {
        scene.time.removeEvent(attacker.revokeAggressorStun);
        attacker.revokeAggressorStun = null;
    }
    if (target.revokeVictimStun) {
        scene.time.removeEvent(target.revokeVictimStun);
        target.revokeVictimStun = null;
    }
}

export function queueStunRelease(scene, attacker, target, attackerDelay = 400, victimDelay = 650) {
    clearQueuedStunTimers(scene, attacker, target);
    const stunToken = (target.stunToken || 0) + 1;
    target.stunToken = stunToken;
    attacker.revokeAggressorStun = scene.time.delayedCall(attackerDelay, () => {
        attacker.canAttack = true;
        attacker.freeze = false;
        attacker.willDecelerate = true;
        attacker.revokeAggressorStun = null;
    });
    target.revokeVictimStun = scene.time.delayedCall(victimDelay, () => {
        if (target.stunToken !== stunToken) return;
        target.freeze = false;
        target.willDecelerate = true;
        target.revokeVictimStun = null;
    });
}

export function scheduleDecelerate(scene, target, delay) {
    target.decelerateEvent?.remove(false);
    target.decelerateEvent = scene.time.delayedCall(deathRayDelay(target, delay), () => {
        target.decelerateEvent = null;
        if (target.active) target.willDecelerate = true;
    });
}

export function recoverAfterAttack(scene, attacker, { hideAfter = 250, recovery = 400 } = {}) {
    attacker.canAttack = false;
    if (hideAfter !== null) scene.time.delayedCall(hideAfter, () => hideAttackSprite(attacker));
    scene.time.delayedCall(recovery, () => {
        attacker.canAttack = true;
    });
}

export function lockAimDuringWindup(attacker) {
    if (attacker.aimLock) return () => { };
    const aim = { ...attacker.lastDir };
    attacker.aimLock = aim;
    return () => {
        if (attacker.aimLock === aim) attacker.aimLock = null;
    };
}

export function afterWindup(scene, attacker, delay, onRelease, { interruptible = false, onInterrupt = null } = {}) {
    const windup = { interrupted: false };
    const unlockAim = lockAimDuringWindup(attacker);
    let removeCheck;
    if (interruptible) {
        removeCheck = addSceneUpdateListener(scene, () => {
            if (attacker.hitstun) windup.interrupted = true;
        });
    } else {
        removeCheck = () => { };
    }
    scene.time.delayedCall(delay, () => {
        removeCheck();
        try {
            if (windup.interrupted) onInterrupt?.();
            else onRelease();
        } finally {
            unlockAim();
        }
    });
    return windup;
}

export function playHitSound(scene, attacker, sound) {
    let key;
    if (sound === 'light' || sound === 'finisher') {
        key = getHitSound(attacker, sound);
    } else if (Array.isArray(sound)) {
        key = Phaser.Utils.Array.GetRandom(sound);
    } else {
        key = sound;
    }
    if (!key) return;
    if (typeof key === 'string') {
        scene.sound.play(key);
        return;
    }
    const rate = Phaser.Math.FloatBetween(key.rate?.min ?? 1, key.rate?.max ?? 1);
    scene.sound.play(key.key, { rate, volume: key.volume ?? 1 });
}

const COMBO_WINDOW = { minMs: 600, afterCooldownMs: 250 };
const GROUNDED_DOWN_LAUNCH = { x: 500, y: 200, minDown: 0.7 };

function resistedGrowth(value, resistance) {
    return 1 + (value - 1) / resistance;
}

function resolveLaunch(attacker, target, knockback, direction, damageScale, resistance, groundRebound) {
    const kb = resistedGrowth(target.KBmultiplier * lethalKnockbackScale(target), resistance);
    const growthMultiplier = resistedGrowth(target.KBmultiplier, resistance);
    const grounded = target.body.touching.down;
    let side;
    if (Math.random() < 0.5) {
        side = -1;
    } else {
        side = 1;
    }
    const custom = typeof knockback === 'function';
    let launch;
    let grows = custom;
    if (custom) {
        launch = knockback({ attacker, target, direction, kb, damageScale, grounded, side });
    } else {
        grows = knockback.growth !== false;
        launch = objectLaunch(attacker, target, knockback, direction, damageScale, kb, growthMultiplier);
    }
    if (custom && (!launch || (!launch.x && !launch.y))) return { launch, grows };
    if (groundRebound && grounded && direction.y > GROUNDED_DOWN_LAUNCH.minDown) {
        const away = Math.sign(target.x - attacker.x) || side;
        return { launch: { x: away * GROUNDED_DOWN_LAUNCH.x, y: -GROUNDED_DOWN_LAUNCH.y }, grows: false };
    }
    return { launch, grows };
}

function objectLaunch(attacker, target, knockback, direction, damageScale, kb, growthMultiplier) {
    const {
        x = 0,
        y = 0,
        growth = true,
        growthPower = 1,
        yGrowth = true,
        scaleWithDamage = true,
        maxDamageScale = Infinity,
        lift = -0.5,
        onDown = 'straight'
    } = knockback;
    let growthScale;
    if (growth) {
        growthScale = kb * Math.pow(Math.max(1, growthMultiplier), growthPower - 1);
    } else {
        growthScale = 1;
    }
    let plungeBonus;
    if (target.plunged) {
        plungeBonus = PLUNGE_KNOCKBACK_BONUS;
    } else {
        plungeBonus = 0;
    }
    let xScale;
    if (scaleWithDamage) {
        xScale = Math.min(damageScale, maxDamageScale) + plungeBonus;
    } else {
        xScale = 1;
    }

    let dirX = direction.x;
    let dirY = direction.y;
    const horizontal = dirY === 0;
    if (horizontal) {
        dirY = lift;
    } else if (dirY === 1 && onDown === 'popUp') {
        if (attacker.x <= target.x) {
            dirX = 0.75;
        } else {
            dirX = -0.75;
        }
        dirY = -1;
    }
    let launchYPart;
    if (yGrowth) {
        launchYPart = growthScale;
    } else {
        launchYPart = 1;
    }
    let launchY = y * launchYPart * dirY;
    if (horizontal) launchY = capHorizontalLaunchY(launchY);
    return { x: x * growthScale * xScale * dirX, y: launchY };
}

export const NET_IMMUNITY_MS = 1000;
const NET_BREAK_HITS = 2;

function breakNet(target, now) {
    target.netHits = 0;
    target.nettedUntil = 0;
    target.nettedBy = null;
    target.netImmuneUntil = now + NET_IMMUNITY_MS;
}

function activeCharge(attacker, ability, now) {
    const release = attacker.chargeRelease;
    if (ability || !release || now > release.until) return null;
    if (release.inCall || release.sequence === attacker.attackSequence) return release;
    return null;
}

function chargeBoost(attacker, ability, now) {
    return activeCharge(attacker, ability, now)?.power ?? 1;
}

const CHARGED_HIT_FREEZE_MS = 150;
export const CHARGE_REACH_X = 40;

function chargeFreezeBonus(attacker, ability, now) {
    return CHARGED_HIT_FREEZE_MS * (activeCharge(attacker, ability, now)?.fraction ?? 0);
}

function repelOffBlock(scene, attacker, blocker, knockback, direction, damageScale) {
    let launch = { x: 0, y: 0 };
    if (knockback) launch = resolveLaunch(attacker, blocker, knockback, direction, damageScale, getKnockbackResistance(blocker), false).launch;
    if (!launch) return;
    const now = scene.time.now;
    const away = Math.sign(attacker.x - blocker.x) || -(blocker.lastDir?.x ?? 1);
    const x = away * Phaser.Math.Clamp(Math.abs(launch.x) * BLOCK.repel.scale, BLOCK.repel.minX, BLOCK.repel.maxX);
    const y = -Phaser.Math.Clamp(Math.abs(launch.y) * BLOCK.repel.scale, BLOCK.repel.minY, BLOCK.repel.maxY);
    attacker.freezeUntil = now - 1;
    attacker.hitstunUntil = Math.max(attacker.hitstunUntil ?? 0, now + BLOCK.repel.hitstunMs);
    applyKnockback(scene, attacker, x, y, { noDeathRay: true, ignoreResistance: true, attacker: blocker, fixedLaunch: true });
    scheduleDecelerate(scene, attacker, BLOCK.repel.hitstunMs);
}

export function landHit(scene, attacker, target, spec = {}) {
    const {
        damage = 0,
        plankDamage = damage,
        hitstun = 0,
        hitstunGrowth = true,
        stun = null,
        knockback = null,
        hitFreeze: hitFreezeMs = 0,
        chargeFreeze = true,
        sound = null,
        decelerateAfter = null,
        resetCombo = true,
        noDeathRay = false,
        ignoreResistance = false,
        onHit = null,
        onLaunch = null,
        unblockable = false,
        perfectBlockOnly = false,
        noPerfectBlock = false,
        windupPerfectBlock = false,
        onSmashBlock = null,
        ranged = false,
        shieldCost = null,
        armored = false,
        deferCounter = false,
        victimShake = 0,
        ability = false,
        holdsOnLanding = false,
        landPush = null,
        power: basePower = 1,
        impact = null
    } = spec;
    if (target.uninterruptible || target.eliminated || isTeammate(attacker, target)) return false;
    if (onSmashBlock && target.blocking && !blockStyle(target, 'stopsSmashes')) return onSmashBlock(target);
    let repel = null;
    if (knockback || noPerfectBlock || windupPerfectBlock) repel = () => repelOffBlock(scene, attacker, target, knockback, spec.direction || attacker.lastDir, getAttackDamageScale(attacker));
    const beatsBlock = unblockable || (perfectBlockOnly && !isPerfectBlock(target, scene.time.now));
    if (!beatsBlock && blocksHit(scene, target, attacker, damage, { ranged, shieldCost, armored, deferCounter, ability, repel, noPerfectBlock, windupPerfectBlock })) return false;
    const now = scene.time.now;
    const direction = spec.direction || attacker.lastDir;
    const damageScale = getAttackDamageScale(attacker);
    const power = basePower * chargeBoost(attacker, ability, now) * staleScale(attacker, spec, now);

    if (target.revokeVictimStun) {
        scene.time.removeEvent(target.revokeVictimStun);
        target.revokeVictimStun = null;
    }
    target.lastHitAt = now;
    if (spec.joyride) target.joyrideHitAt = now;
    target.downLaunch = null;
    if (attacker.team !== undefined) target.lastHitBy = attacker;
    let netHeld = false;
    if (target.nettedUntil > now) {
        target.netHits = (target.netHits ?? 0) + 1;
        if (target.netHits >= NET_BREAK_HITS) breakNet(target, now);
        else netHeld = true;
    }
    const heldFreezeUntil = target.freezeUntil ?? 0;
    attacker.lastLandedHitAt = now;
    const targetResistance = getKnockbackResistance(target);
    if (hitstunGrowth) {
        target.hitstunUntil = now + hitstun * resistedGrowth(target.KBmultiplier, targetResistance);
    } else {
        target.hitstunUntil = now + hitstun / targetResistance;
    }
    let resistance = targetResistance;
    if (ignoreResistance) resistance = 1;
    if (netHeld) target.hitstunUntil = Math.max(target.hitstunUntil, target.nettedUntil);
    if (stun) {
        target.freezeUntil = now + (stun.target ?? 0);
        attacker.freezeUntil = now + (stun.attacker ?? 0);
        attacker.willDecelerate = false;
        attacker.setVelocity(0, 0);
    } else {
        target.freezeUntil = now - 1;
        attacker.freezeUntil = now - 1;
        attacker.willDecelerate = true;
        target.willDecelerate = false;
    }
    if (netHeld) target.freezeUntil = Math.max(target.freezeUntil, heldFreezeUntil);
    attacker.comboTimer = Math.max(COMBO_WINDOW.minMs, getAttackCooldown(attacker) + COMBO_WINDOW.afterCooldownMs);

    target.KBmultiplier += damage * damageScale * power;
    damagePlanksInAttack(attacker, plankDamage * damageScale);

    const resolved = knockback && resolveLaunch(attacker, target, knockback, direction, damageScale, resistance, !landPush);
    const rawLaunch = resolved && resolved.launch;
    const skipLaunchResistance = ignoreResistance || Boolean(resolved && resolved.grows);
    let launch;
    if (rawLaunch && power !== 1) {
        launch = { x: rawLaunch.x * power, y: rawLaunch.y * power };
    } else {
        launch = rawLaunch;
    }
    onLaunch?.(target, rawLaunch, target.hitstunUntil - now);
    onHit?.(scene, target);
    let totalHitFreezeMs = hitFreezeMs;
    if (chargeFreeze) totalHitFreezeMs += chargeFreezeBonus(attacker, ability, now);
    if (totalHitFreezeMs > 0) hitFreeze(scene, totalHitFreezeMs, [attacker, target]);
    if (victimShake > 0) shakeVictim(target, victimShake);
    playHitSound(scene, attacker, sound);

    if (launch) {
        let launchDelay;
        let fixedLaunch = Boolean(spec.fixedLaunch);
        let unscaled = fixedLaunch;
        if (knockback && typeof knockback === 'object') {
            launchDelay = knockback.delay ?? 0;
            if (knockback.growth === false || Number.isFinite(knockback.maxDamageScale)) fixedLaunch = true;
            unscaled = fixedLaunch || knockback.scaleWithDamage === false;
        } else {
            launchDelay = 0;
        }
        let launchImpact = impact;
        if (launchImpact === null && unscaled) launchImpact = 'wee';
        const launchNow = () => {
            const launchSpeed = applyKnockback(scene, target, launch.x, launch.y, { noDeathRay, ignoreResistance: skipLaunchResistance, attacker, fixedLaunch });
            showHitImpact(scene, attacker, target, launchSpeed, launch.x, launchImpact);
            let landPushX = null;
            if (landPush) landPushX = landPush.side * Math.max(0, launch.y) * landPush.ratio;
            markDownwardLaunch(target, launch.y, holdsOnLanding, landPushX);
        };
        if (launchDelay > 0) {
            applyKnockback(scene, target, 0, 0, { noDeathRay, ignoreResistance: skipLaunchResistance, attacker, fixedLaunch });
            scene.time.delayedCall(launchDelay, launchNow);
        } else {
            launchNow();
        }
    } else if (impact) {
        showHitImpact(scene, attacker, target, 0, direction?.x ?? 0, impact);
    }

    if (decelerateAfter !== null) {
        let delay;
        if (typeof decelerateAfter === 'function') {
            delay = decelerateAfter(target);
        } else {
            delay = decelerateAfter;
        }
        scheduleDecelerate(scene, target, delay);
    } else if (!target.willDecelerate) {
        scheduleDecelerate(scene, target, Math.max(MIN_DEFAULT_DECELERATE_MS, target.hitstunUntil - now));
    }
    if (resetCombo) {
        attacker.combo = 0;
        attacker.comboTimer = 0;
    }
    getCharacterStat(attacker, 'onLandedHit', null)?.(scene, attacker, target, spec);
    return true;
}

export function strike(scene, attacker, target, spec = {}) {
    const { range = 100, bypass = {}, direction = null, missSound = null } = spec;
    const plankDamage = spec.plankDamage ?? spec.damage ?? 0;
    damagePlanksInAttack(attacker, plankDamage * getAttackDamageScale(attacker));
    if (!spec.noGrassCut) cutGrassInSwing(attacker, range);
    const aim = direction ?? bypass.direction ?? attacker.lastDir;
    let extraLength = bypass.extraLength ?? 0;
    if (activeCharge(attacker, spec.ability, scene.time.now) && (aim?.y ?? 0) === 0) extraLength += CHARGE_REACH_X;
    const options = { ...bypass, direction: direction ?? bypass.direction ?? null, extraLength };
    if (spec.ranged) options.fixedRange = true;
    if (spec.comboHit) {
        options.comboHit = true;
        if (!attacker.combo) attacker.comboId = (attacker.comboId ?? 0) + 1;
    }
    let victims;
    if (spec.singleTarget || !target) {
        victims = [target];
    } else {
        victims = [target, ...getEnemies(scene, attacker).filter(enemy => enemy !== target)];
    }
    let anyEligible = false;
    let hit = false;
    for (const victim of victims) {
        if (!victim || spec.skipTarget?.(victim) || !attackIsElligible(attacker, victim, range, options)) continue;
        anyEligible = true;
        if (!landHit(scene, attacker, victim, spec)) continue;
        hit = true;
        if (spec.comboHit) {
            victim.comboedBy = attacker;
            victim.comboedId = attacker.comboId;
        }
    }
    if (!anyEligible && missSound) scene.sound.play(missSound);
    return hit;
}
