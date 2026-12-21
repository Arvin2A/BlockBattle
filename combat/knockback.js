// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import {
    addSceneUpdateListener,
    spawnHitParticles,
    DEATH_RAY_COLOR
} from './effects.js';
import { getKnockbackResistance } from './characterStats.js';
import { getFighters as getAllFighters } from './targets.js';
import { hitFreezeRemaining, isHitFrozen, usesLocalFreeze } from './freezeState.js';
import { KILLZONE } from './borders.js';
import { spawnGroundImpact } from './impacts.js';

export const STRONG_KB_PERCENT = 60;
export const HEAVY_KB_PERCENT = 100;
export const VIOLENT_KB_PERCENT = 150;
export const ULTRA_KB_PERCENT = 200;
const LETHAL = { minKB: 3, scale: 3 };
const ULTRA_FREEZE_BONUS = 300;
const DEATH_RAY_FREEZE_SCALE = 2;
const VIOLENT_FREEZE_BONUS = 150;
const HEAVY_FREEZE_BONUS = 80;
const STRONG_FREEZE_SCALE = 1.25;
const HEAVY_FREEZE_SCALE = 1.5;
// Attacks stay locked through the death ray freeze and this long after it.
const DEATH_RAY_ATTACK_LOCK_MS = 150;
const DEATH_RAYS_ENABLED = false;
const DEATH_RAY = { minSpeed: 700, edgeMinSpeed: 400, farDistance: 1200, nearDistance: 400, minFlightMs: 300, maxFlightMs: 2000, upReachScale: 0.5, attackerSlack: 10, flightMarginMs: 300 };
const LAUNCH_FREEZE_MIN_SPEED = 400;
const LAUNCH_ARC_HEIGHT = 0.08;
const VICTIM_SHAKE = { heavyMin: 3, heavyMax: 6, heavyRamp: 16, violent: 8, ultra: 12 };

export function shakeVictim(target, intensity) {
    target.victimShake = Math.max(target.victimShake ?? 0, intensity);
}

export function jitterVictim(target, intensity, ms) {
    const until = target.scene.time.now + ms;
    target.jitterStrength = intensity;
    target.jitterUntil = Math.max(target.jitterUntil ?? 0, until);
}

export function isVictimShaking(scene, fighter) {
    return (fighter.victimShake ?? 0) > 0 || scene.time.now < (fighter.jitterUntil ?? 0);
}

export function applyVictimShakes(scene, fighters) {
    for (const fighter of fighters) {
        if (!fighter) continue;
        const frozen = isHitFrozen(scene, fighter);
        let jitter;
        if (scene.time.now < (fighter.jitterUntil ?? 0)) {
            jitter = fighter.jitterStrength ?? 0;
        } else {
            jitter = 0;
        }
        if (!fighter.victimShake && !jitter) continue;
        if (!frozen) fighter.victimShake = 0;
        const strength = Math.max(fighter.victimShake ?? 0, jitter);
        if (!strength) continue;
        const offset = {
            x: Phaser.Math.FloatBetween(-strength, strength),
            y: Phaser.Math.FloatBetween(-strength, strength)
        };
        fighter.victimShakeOffset = offset;
        fighter.x += offset.x;
        fighter.y += offset.y;
    }
}

export function restoreVictimShakes(fighters) {
    for (const fighter of fighters) {
        const offset = fighter?.victimShakeOffset;
        if (!offset) continue;
        fighter.x -= offset.x;
        fighter.y -= offset.y;
        fighter.victimShakeOffset = null;
    }
}

export function isInvincible(player) {
    return player.scene.time.now < (player.invincibleUntil ?? 0);
}

function isFighter(scene, target) {
    return getAllFighters(scene).includes(target);
}


export function hitFreeze(scene, ms = 50, fighters = []) {
    const now = scene.time.now;
    scene.lastHitFreeze = { at: now, ms, fighters };
    // A 200%+ launch earlier this frame stretches this attack's freeze.
    if (scene.ultraHitAt === now) {
        freezeUntil(scene, now + ms + ULTRA_FREEZE_BONUS, false, fighters);
        return;
    }
    let launch;
    if (scene.launchFreeze?.at === now) {
        launch = scene.launchFreeze;
    } else {
        launch = { ms: 0, scale: 1 };
    }
    freezeUntil(scene, now + (ms + launch.ms) * launch.scale, false, fighters);
}

function freezeParties(scene, target) {
    const last = scene.lastHitFreeze;
    if (last?.at === scene.time.now && last.fighters?.length) return last.fighters;
    return [target];
}

function freezeUntil(scene, until, ultra = false, fighters = []) {
    const parties = fighters.filter(Boolean);
    if (usesLocalFreeze(scene) && parties.length) {
        parties.forEach(fighter => freezeFighter(scene, fighter, until, ultra));
        return;
    }
    if (ultra) scene.hitFreezeUltra = true;
    if (until <= (scene.hitFreezeUntil ?? 0)) return;
    if (!(scene.hitFreezeUntil > scene.time.now)) scene.hitFreezeStartedAt = scene.time.now;
    scene.hitFreezeUntil = until;
    scene.physics.world.pause();
    scene.anims.pauseAll();
    scene.tweens.pauseAll();
    scene.baseZoom = 2;
    scene.hitFreezeEnd?.remove(false);
    scene.hitFreezeEnd = scene.time.delayedCall(until - scene.time.now, () => {
        refundFrozenHitstun(scene, scene.hitFreezeStartedAt, scene.time.now - scene.hitFreezeStartedAt);
        scene.hitFreezeUntil = 0;
        scene.hitFreezeEnd = null;
        scene.hitFocus = null;
        scene.physics.world.resume();
        scene.anims.resumeAll();
        scene.tweens.resumeAll();
        scene.baseZoom = 1;
        if (scene.hitFreezeUltra) {
            scene.sound.play('superexplosion');
            scene.deathRayAttackLockUntil = scene.time.now + DEATH_RAY_ATTACK_LOCK_MS;
        }
        scene.hitFreezeUltra = false;
    });
}

function fighterVisuals(fighter) {
    return [fighter, fighter.atk].filter(object => object?.active);
}

function freezeFighter(scene, fighter, until, ultra) {
    if (!fighter?.active || !fighter.body) return;
    const now = scene.time.now;
    if (ultra) fighter.localFreezeUltra = true;
    if (until <= (fighter.localFreezeUntil ?? 0)) return;
    if (!(fighter.localFreezeUntil > now)) {
        fighter.localFreezeStartedAt = now;
        fighter.localFreezeMoves = fighter.body.moves;
        fighter.body.moves = false;
        const visuals = fighterVisuals(fighter);
        visuals.forEach(object => object.anims?.pause());
        fighter.localFreezeTweens = scene.tweens.getTweensOf(visuals).filter(tween => tween.isPlaying());
        fighter.localFreezeTweens.forEach(tween => tween.pause());
    }
    fighter.localFreezeUntil = until;
    fighter.localFreezeEnd?.remove(false);
    fighter.localFreezeEnd = scene.time.delayedCall(until - now, () => endFighterFreeze(scene, fighter));
}

function endFighterFreeze(scene, fighter) {
    const frozenAt = fighter.localFreezeStartedAt;
    const frozenFor = scene.time.now - frozenAt;
    if (frozenFor > 0) {
        if (fighter.hitstunUntil > frozenAt) fighter.hitstunUntil += frozenFor;
        if (fighter.launchArcUntil > frozenAt) fighter.launchArcUntil += frozenFor;
    }
    fighter.localFreezeUntil = 0;
    fighter.localFreezeEnd = null;
    if (fighter.body) fighter.body.moves = fighter.localFreezeMoves ?? true;
    fighter.localFreezeMoves = null;
    fighterVisuals(fighter).forEach(object => object.anims?.resume());
    fighter.localFreezeTweens?.forEach(tween => tween.resume());
    fighter.localFreezeTweens = null;
    if (fighter.localFreezeUltra) {
        scene.sound.play('superexplosion');
        scene.deathRayAttackLockUntil = scene.time.now + DEATH_RAY_ATTACK_LOCK_MS;
    }
    fighter.localFreezeUltra = false;
}

// A hit freeze pauses physics but not scene.time, and hitstun runs on scene.time.
// Without this, a launch's hitstun ticks away while the victim hangs in the air,
// and they can steer out of it the moment the world resumes. The death ray's
// 300ms freeze ate most of the chainsaw explosion's flat 500ms this way.
function refundFrozenHitstun(scene, frozenAt, frozenFor) {
    if (!(frozenFor > 0)) return;
    for (const fighter of getAllFighters(scene)) {
        if (fighter.hitstunUntil > frozenAt) fighter.hitstunUntil += frozenFor;
        if (fighter.launchArcUntil > frozenAt) fighter.launchArcUntil += frozenFor;
    }
}

function launchDeathRay(scene, target, vx, vy) {
    const now = scene.time.now;
    scene.ultraHitAt = now;
    if (!usesLocalFreeze(scene)) scene.hitFocus = target;
    const last = scene.lastHitFreeze;
    let attackFreeze;
    if (last?.at === now) {
        attackFreeze = last.ms;
    } else {
        attackFreeze = 0;
    }
    freezeUntil(scene, now + (attackFreeze + ULTRA_FREEZE_BONUS) * DEATH_RAY_FREEZE_SCALE, true, freezeParties(scene, target));
    scene.sound.play('critical', { volume: 0.6 });

    const angle = Math.atan2(vy, vx);
    const length = 6000;
    const layers = [
        scene.add.rectangle(target.x, target.y, length, 300, DEATH_RAY_COLOR, 0.35),
        scene.add.rectangle(target.x, target.y, length, 190, DEATH_RAY_COLOR),
        scene.add.rectangle(target.x, target.y, length, 65, 0xffffff)
    ];
    const behindFighters = Math.min(...getAllFighters(scene).map(fighter => scene.objs.getIndex(fighter)));
    layers.forEach((layer, index) => {
        layer.setOrigin(0.5, 0.5).setRotation(angle).setScale(0.15, 1);
        scene.objs.addAt(layer, behindFighters + index);
    });
    const baseAlpha = layers.map(layer => layer.alpha);

    const GROW_MS = 120;
    const FADE_MS = 450;
    const removeUpdate = addSceneUpdateListener(scene, () => {
        const elapsed = scene.time.now - now;
        const holdUntil = Math.max(now + GROW_MS + 60, scene.hitFreezeUntil || 0, target.localFreezeUntil || 0);
        const fade = (scene.time.now - holdUntil) / FADE_MS;
        if (fade >= 1) {
            removeUpdate();
            layers.forEach(layer => layer.destroy());
            return;
        }
        const grow = Math.min(1, elapsed / GROW_MS);
        const scaleX = 0.15 + 0.85 * (1 - Math.pow(1 - grow, 3));
        const pulse = 1 + Math.sin(elapsed / 25) * 0.08;
        let shrink;
        if (fade > 0) {
            shrink = 1 - fade * fade;
        } else {
            shrink = 1;
        }
        layers.forEach((layer, index) => {
            layer.setScale(scaleX, pulse * shrink);
            layer.setAlpha(baseAlpha[index] * shrink);
        });
    });
}

function launchFreeze(scene, target, ms, scale, speed) {
    if (speed < LAUNCH_FREEZE_MIN_SPEED) return;
    const now = scene.time.now;
    scene.launchFreeze = { at: now, ms, scale };
    const last = scene.lastHitFreeze;
    let attackFreeze;
    if (last?.at === now) {
        attackFreeze = last.ms;
    } else {
        attackFreeze = 0;
    }
    freezeUntil(scene, now + (attackFreeze + ms) * scale, false, freezeParties(scene, target));
}

export function deathRayAttackLocked(scene) {
    return scene.hitFreezeUltra || scene.time.now < (scene.deathRayAttackLockUntil ?? 0);
}

// Pass { noDeathRay: true } for hits that shouldn't ever fire the death ray,
// like pulls and explosions.
export function clearLaunchArc(target) {
    if (!target.launchArc) return;
    target.launchArc = false;
    target.launchArcUntil = 0;
    target.body?.setGravityY(0);
}

function startLaunchArc(scene, target, vx, vy) {
    clearLaunchArc(target);
    if (!isFighter(scene, target) || !target.body) return vy;
    const seconds = ((target.hitstunUntil ?? 0) - scene.time.now) / 1000;
    const speed = Math.abs(vx);
    const grounded = target.body.blocked.down || target.body.touching.down;
    if (seconds <= 0 || speed < 1 || vy > 0 || (vy === 0 && grounded)) return vy;
    const height = LAUNCH_ARC_HEIGHT * speed * seconds;
    target.launchArc = true;
    target.launchArcUntil = target.hitstunUntil;
    target.body.setGravityY(8 * height / (seconds * seconds));
    return vy - 4 * height / seconds;
}

const DOWN_LAUNCH_REBOUND = { scale: 0.45, minFallSpeed: 250, maxSpeed: 650, keepX: 0.6 };
const DOWN_LAUNCH_DUST_SPEED = 700;

export function markDownwardLaunch(target, vy, keepHitstun = false, landPushX = null) {
    const body = target.body;
    if (!body || !(vy > 0) || body.blocked.down || body.touching.down) return;
    target.downLaunch = { since: target.scene.time.now, pin: keepHitstun, rebounded: false, fallSpeed: vy, landPushX };
}

export function updateLandingHitstun(player) {
    const launch = player.downLaunch;
    if (!launch) return;
    if (!player.hitstun) {
        player.downLaunch = null;
        return;
    }
    const body = player.body;
    const grounded = body.blocked.down || body.touching.down;
    if (!grounded) {
        if (body.velocity.y > 0) launch.fallSpeed = body.velocity.y;
        return;
    }
    if (player.scene.time.now <= launch.since || body.velocity.y < 0) return;
    if (launch.fallSpeed >= DOWN_LAUNCH_DUST_SPEED) spawnGroundImpact(player.scene, player, 0, -1);
    if (launch.landPushX !== null && launch.landPushX !== undefined) {
        player.downLaunch = null;
        player.landPushedAt = player.scene.time.now;
        clearLaunchArc(player);
        player.setVelocity(launch.landPushX, 0);
        return;
    }
    const bounces = !launch.pin && !launch.rebounded && launch.fallSpeed >= DOWN_LAUNCH_REBOUND.minFallSpeed;
    if (!bounces) {
        player.downLaunch = null;
        body.setVelocityX(0);
        return;
    }
    launch.rebounded = true;
    launch.since = player.scene.time.now;
    clearLaunchArc(player);
    const up = Math.min(launch.fallSpeed * DOWN_LAUNCH_REBOUND.scale, DOWN_LAUNCH_REBOUND.maxSpeed);
    player.setVelocity(body.velocity.x * DOWN_LAUNCH_REBOUND.keepX, -up);
}

export function stretchHitstun(scene, target, scale) {
    const now = scene.time.now;
    if (target.hitstunUntil > now) target.hitstunUntil = now + (target.hitstunUntil - now) * scale;
}

export function updateLaunchArc(player) {
    if (!player.launchArc) return;
    const body = player.body;
    const landed = (body.blocked.down || body.touching.down) && body.velocity.y >= 0;
    const arcOver = player.launchArcUntil > 0 && player.scene.time.now >= player.launchArcUntil;
    if (!player.hitstun || player.freeze || player.grabbedBy || landed || arcOver) clearLaunchArc(player);
}

function launchAwayFromAttacker(target, attacker, vx, vy) {
    if (!attacker || Math.abs(vx) <= Math.abs(vy)) return true;
    const gap = target.x - attacker.x;
    if (Math.abs(gap) <= DEATH_RAY.attackerSlack) return true;
    return Math.sign(vx) === Math.sign(gap);
}

function blastZoneFlightMs(scene, target, vx, vy) {
    const zones = scene.killZones ?? { horizontal: true, vertical: true };
    let best = Infinity;
    if (zones.horizontal && vx > 0) best = Math.min(best, (KILLZONE.right - target.x) / vx);
    if (zones.horizontal && vx < 0) best = Math.min(best, (KILLZONE.left - target.x) / vx);
    if (zones.vertical && vy < 0) best = Math.min(best, (KILLZONE.top - target.y) / (vy * DEATH_RAY.upReachScale));
    if (zones.vertical && vy > 0) best = Math.min(best, (KILLZONE.bottom - target.y) / vy);
    return Math.max(0, best * 1000);
}

function blastZoneDistance(scene, target, vx, vy) {
    const zones = scene.killZones ?? { horizontal: true, vertical: true };
    let best = Infinity;
    if (zones.horizontal && vx > 0) best = Math.min(best, KILLZONE.right - target.x);
    if (zones.horizontal && vx < 0) best = Math.min(best, target.x - KILLZONE.left);
    if (zones.vertical && vy < 0) best = Math.min(best, target.y - KILLZONE.top);
    if (zones.vertical && vy > 0) best = Math.min(best, KILLZONE.bottom - target.y);
    return Math.max(0, best);
}

function deathRayMinSpeed(scene, target, vx, vy) {
    const distance = blastZoneDistance(scene, target, vx, vy);
    if (!Number.isFinite(distance)) return DEATH_RAY.minSpeed;
    const t = Phaser.Math.Clamp((distance - DEATH_RAY.nearDistance) / (DEATH_RAY.farDistance - DEATH_RAY.nearDistance), 0, 1);
    return Phaser.Math.Linear(DEATH_RAY.edgeMinSpeed, DEATH_RAY.minSpeed, t);
}

function launchReachesBlastZone(scene, target, vx, vy) {
    const hitstunMs = (target.hitstunUntil ?? 0) - scene.time.now;
    const flightMs = Math.min(DEATH_RAY.maxFlightMs, Math.max(DEATH_RAY.minFlightMs, hitstunMs));
    return blastZoneFlightMs(scene, target, vx, vy) <= flightMs;
}

function commitDeathRayFlight(scene, target, vx, vy) {
    const now = scene.time.now;
    const flightMs = blastZoneFlightMs(scene, target, vx, vy) + DEATH_RAY.flightMarginMs;
    const frozenMs = Math.max(0, hitFreezeRemaining(scene, target));
    target.deathRayUntil = now + frozenMs + flightMs;
    target.hitstunUntil = Math.max(target.hitstunUntil ?? 0, now + flightMs);
    if (target.launchArc) target.launchArcUntil = target.hitstunUntil;
    target.decelerateEvent?.remove(false);
    target.decelerateEvent = null;
    target.willDecelerate = false;
}

export function deathRayDelay(target, delay) {
    const left = (target.deathRayUntil ?? 0) - target.scene.time.now;
    return Math.max(delay, left);
}

export function lethalKnockbackScale(target) {
    if (!(target?.KBmultiplier >= LETHAL.minKB)) return 1;
    if (target.scene?.gameState?.map?.infinite) {
        return 1;
    }
    return LETHAL.scale;
}

export function applyKnockback(scene, target, vx, vy, { noDeathRay = false, ignoreResistance = false, attacker = null, fixedLaunch = false } = {}) {
    let resistance;
    if (ignoreResistance) {
        resistance = 1;
    } else {
        resistance = getKnockbackResistance(target);
    }
    const resistantVx = vx / resistance;
    const resistantVy = vy / resistance;
    target.setVelocity(resistantVx, startLaunchArc(scene, target, resistantVx, resistantVy));

    const speed = Math.hypot(resistantVx, resistantVy);
    if (isFighter(scene, target)) {
        const kbPercent = (target.KBmultiplier * 100) - 100;
        const strong = kbPercent >= STRONG_KB_PERCENT;
        const heavy = kbPercent >= HEAVY_KB_PERCENT;
        const violent = kbPercent >= VIOLENT_KB_PERCENT;
        const ultra = DEATH_RAYS_ENABLED && !noDeathRay && !fixedLaunch && speed >= deathRayMinSpeed(scene, target, resistantVx, resistantVy) &&
            launchAwayFromAttacker(target, attacker, resistantVx, resistantVy) &&
            launchReachesBlastZone(scene, target, resistantVx, resistantVy);
        if (!heavy && !ultra) spawnHitParticles(scene, target, resistantVx, resistantVy);
        if (heavy || ultra) {
            target.heavyLaunch = true;
            target.violentLaunch = violent;
            target.ultraLaunch = ultra;
            target.heavyLaunchAt = scene.time.now;
            target.afterimage = true;
            if (ultra) {
                shakeVictim(target, VICTIM_SHAKE.ultra);
                launchDeathRay(scene, target, resistantVx, resistantVy);
                commitDeathRayFlight(scene, target, resistantVx, resistantVy);
            } else if (violent) {
                shakeVictim(target, VICTIM_SHAKE.violent);
                launchFreeze(scene, target, VIOLENT_FREEZE_BONUS, HEAVY_FREEZE_SCALE, speed);
            } else {
                shakeVictim(target, Phaser.Math.Clamp(
                    VICTIM_SHAKE.heavyMin + (kbPercent - HEAVY_KB_PERCENT) / VICTIM_SHAKE.heavyRamp,
                    VICTIM_SHAKE.heavyMin, VICTIM_SHAKE.heavyMax));
                launchFreeze(scene, target, HEAVY_FREEZE_BONUS, HEAVY_FREEZE_SCALE, speed);
            }
        } else if (strong) {
            launchFreeze(scene, target, 0, STRONG_FREEZE_SCALE, speed);
        }
    }

    return speed;
}
