// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { sayLine } from '../combat/dialogue.js';
import { smackHitSpec, startSmackArc, UPPERCUT_ARC } from '../combat/universalMoves.js';
import { startTumble } from '../combat/hitPose.js';


const SHOT_SHIELD_COST = 0.05;
const EXPLOSION_BEAM = { color: 0xff9a2e };
const CHARGE_SHOT_IMPACT = { style: 'blunt', tint: 0xffd21f };
const RECOIL_IMPACT = { style: 'blunt', tint: 0xf5b800, scale: 1.5 };
const NOZZLES = { gunmanatk: { x: 25, y: 4.5 } };
const EXPLOSION_KNOCKBACK = { x: 600 * 0.75, y: 600 * 0.75 / 2, lift: 220 * 0.75 / 2, xGrowth: 0.5, maxY: 400 };

function explosionLaunch(api, target, direction, damageScale) {
    const kb = target.KBmultiplier;
    const xScale = (1 + (kb - 1) * EXPLOSION_KNOCKBACK.xGrowth) * api.lethalKnockbackScale(target) * damageScale;
    let rawYPart;
    if (direction.y === 0) {
        rawYPart = -EXPLOSION_KNOCKBACK.lift;
    } else {
        rawYPart = direction.y * EXPLOSION_KNOCKBACK.y;
    }
    const rawY = rawYPart * kb * damageScale;
    return {
        x: direction.x * EXPLOSION_KNOCKBACK.x * xScale,
        y: Math.sign(rawY) * Math.min(EXPLOSION_KNOCKBACK.maxY, Math.abs(rawY))
    };
}
const EXPLOSION_SHIELD_COST = 0.4;
const EXPLOSION_SHOT = { maxShots: 5, earlyStrength: 1.2, reloadMs: 2550, earlyReloadMs: 1000 };

function explosionEarliness(shots) {
    const landed = Phaser.Math.Clamp(shots, 1, EXPLOSION_SHOT.maxShots);
    return (EXPLOSION_SHOT.maxShots - landed) / (EXPLOSION_SHOT.maxShots - 1);
}

function explosionShotLaunch(api, target, direction, damageScale, earliness) {
    const strength = 1 + (EXPLOSION_SHOT.earlyStrength - 1) * earliness;
    const growth = target.KBmultiplier * api.lethalKnockbackScale(target) * strength;
    let y;
    if (direction.y === 0) {
        y = -EXPLOSION_KNOCKBACK.lift * growth;
    } else {
        y = direction.y * EXPLOSION_KNOCKBACK.y * growth;
    }
    return { x: direction.x * EXPLOSION_KNOCKBACK.x * growth * damageScale, y };
}

function nozzlePoint(sprite) {
    const textureKey = sprite.texture?.key?.replace(/_gold$/, '');
    const local = NOZZLES[textureKey];
    if (!local) return null;
    let localX = local.x * sprite.scaleX;
    if (sprite.flipX) localX = -localX;
    const localY = local.y * sprite.scaleY;
    const cos = Math.cos(sprite.rotation);
    const sin = Math.sin(sprite.rotation);
    return { x: sprite.x + localX * cos - localY * sin, y: sprite.y + localX * sin + localY * cos };
}

function holdGunPose(api, attacker, animation) {
    const sprite = attacker.atk;
    const textureKey = attacker.scene.anims.get(animation)?.frames[0]?.textureKey ?? animation;
    const offset = api.getAttackSpriteOffset(attacker, textureKey);
    sprite.setPosition(
        attacker.x + attacker.lastDir.x * attacker.atkXOffset + offset.x,
        attacker.y + attacker.lastDir.y * attacker.atkYOffset - 15 + offset.y
    );
    sprite.setFlipX(api.getAttackSpriteFlipX(attacker, textureKey));
    if (attacker.burstTarget) {
        attacker.burstGunAngle = gunAngleTo(attacker, sprite, attacker.burstTarget);
        attacker.atkAngleOverride = attacker.burstGunAngle;
    }
    sprite.setAngle(api.getAttackSpriteAngle(attacker));
}

function gunAngleTo(attacker, sprite, target) {
    let from = sprite;
    const toTarget = { x: target.x - attacker.x, y: target.y - attacker.y };
    const pastGun = (target.x - sprite.x) * toTarget.x + (target.y - sprite.y) * toTarget.y <= 0;
    if (pastGun || Math.hypot(target.x - sprite.x, target.y - sprite.y) < BURST.minAimDistance) from = attacker;
    let angle = Phaser.Math.RadToDeg(Math.atan2(target.y - from.y, target.x - from.x));
    if (sprite.flipX) angle += 180;
    return Phaser.Math.Angle.WrapDegrees(angle);
}

function playShotAnimation(
    scene,
    attacker,
    sprite = attacker.atk,
    delay = 0,
    animation = 'gunmanatk',
    hideAfter = 180
) {
    let verticalOffset;
    if (sprite === attacker.atk) {
        verticalOffset = 0;
    } else {
        verticalOffset = -5;
    }
    sprite.setPosition(
        attacker.x + attacker.lastDir.x * 50,
        attacker.y + attacker.lastDir.y * 50 + verticalOffset
    );
    sprite.setFlipX(attacker.lastDir.x < 0);
    let angleValue;
    if (attacker.lastDir.y < 0) {
        angleValue = -90;
    } else if (attacker.lastDir.y > 0) {
        angleValue = 90;
    } else {
        angleValue = 0;
    }
    sprite.setAngle(angleValue);

    const play = () => {
        if (!attacker.active || !sprite.active) return;
        if (sprite === attacker.atk) {
            attacker.idleWeaponTexture = attacker.scene.anims.get(animation)?.frames[0]?.textureKey ?? animation;
            if (sprite.texture.key !== attacker.idleWeaponTexture) sprite.setTexture(attacker.idleWeaponTexture);
        }
        sprite.setFrame(0);
        sprite.setVisible(true);
        sprite.play(animation, true);
        if (hideAfter !== null && sprite !== attacker.atk) {
            scene.time.delayedCall(hideAfter, () => {
                if (attacker.active && !attacker.activeGrab) sprite.setVisible(false);
            });
        }
    };

    if (delay > 0) scene.time.delayedCall(delay, play);
    else play();
}

function createBeam(api, scene, attacker, candidates, sprite = attacker.atk, shotDir, look = {}) {
    const { thickness = 3, color = 0xff9a2e, fadeMs = 120, aimedAt = null } = look;
    const aimLength = Math.hypot(shotDir.x, shotDir.y) || 1;
    const directionX = shotDir.x / aimLength;
    const directionY = shotDir.y / aimLength;
    const rayOriginX = attacker.x;
    const rayOriginY = attacker.y;
    const nozzle = nozzlePoint(sprite);
    let visualOffsetX = sprite.x - rayOriginX;
    let visualOffsetY = sprite.y - 10 - rayOriginY;
    if (nozzle) {
        visualOffsetX = nozzle.x - rayOriginX;
        visualOffsetY = nozzle.y - rayOriginY;
    }
    const visualStartDistance = Math.max(
        0,
        visualOffsetX * directionX + visualOffsetY * directionY
    );
    const ray = { directionX, directionY, startX: rayOriginX, startY: rayOriginY, halfThickness: thickness / 2 };
    let contactDistance = null;
    let target = null;
    for (const candidate of candidates) {
        if (!candidate?.active || !candidate.body || api.isInvincible(candidate)) continue;
        const distance = getBeamContactDistance(candidate, ray);
        if (distance !== null && (contactDistance === null || distance < contactDistance)) {
            contactDistance = distance;
            target = candidate;
        }
    }
    const obstacleHit = getBeamObstacleDistance(scene, {
        directionX,
        directionY,
        startX: rayOriginX,
        startY: rayOriginY
    }, api.getProjectileBlockingPlatforms(scene, attacker));
    const obstacleDistance = obstacleHit?.distance ?? null;
    const impactDistance = Math.min(
        contactDistance ?? 10000,
        obstacleDistance ?? 10000
    );
    const beamLength = Math.max(0, impactDistance - visualStartDistance);
    let startX = rayOriginX + directionX * visualStartDistance;
    let startY = rayOriginY + directionY * visualStartDistance;
    if (nozzle) {
        startX = nozzle.x;
        startY = nozzle.y;
    }
    let endX = startX + directionX * beamLength;
    let endY = startY + directionY * beamLength;
    const reachesAim = aimedAt && target === aimedAt && (obstacleDistance === null || contactDistance < obstacleDistance);
    if (reachesAim) {
        endX = aimedAt.x;
        endY = aimedAt.y;
    }
    const beam = scene.add.rectangle(
        (startX + endX) / 2,
        (startY + endY) / 2,
        Math.hypot(endX - startX, endY - startY),
        thickness,
        color
    ).setRotation(Math.atan2(endY - startY, endX - startX)).setDepth(8);
    scene.objs.add(beam);
    scene.tweens.add({
        targets: beam,
        alpha: 0,
        duration: fadeMs,
        onComplete: () => beam.destroy()
    });

    const hit = contactDistance !== null &&
        (obstacleDistance === null || contactDistance < obstacleDistance);
    let targetValue;
    if (hit) {
        targetValue = target;
    } else {
        targetValue = null;
    }
    let blockedPlankValue;
    if (obstacleHit?.obstacle?.health !== undefined &&
            (contactDistance === null || obstacleDistance <= contactDistance)) {
        blockedPlankValue = obstacleHit.obstacle;
    } else {
        blockedPlankValue = null;
    }
    return {
        hit,
        target: targetValue,
        blockedPlank: blockedPlankValue
    };
}

function shotPassesUnder(platform, startY) {
    return platform.body.checkCollision.down === false && startY > platform.body.top;
}

function getBeamObstacleDistance(scene, beam, blockingPlatforms) {
    const obstacles = [
        ...blockingPlatforms.filter(platform => !shotPassesUnder(platform, beam.startY)),
        ...scene.planks.getChildren()
    ];
    let nearestDistance = null;
    let nearestObstacle = null;

    for (const obstacle of obstacles) {
        if (!obstacle.active || !obstacle.body?.enable) continue;
        const distance = getRayRectangleDistance(
            beam.startX,
            beam.startY,
            beam.directionX,
            beam.directionY,
            obstacle.body
        );
        if (distance !== null &&
            (nearestDistance === null || distance < nearestDistance)) {
            nearestDistance = distance;
            nearestObstacle = obstacle;
        }
    }

    if (nearestDistance === null) {
        return null;
    }
    return { distance: nearestDistance, obstacle: nearestObstacle };
}

function getRayRectangleDistance(originX, originY, directionX, directionY, rectangle) {
    let minimumDistance = 0;
    let maximumDistance = Infinity;

    for (const [origin, direction, minimum, maximum] of [
        [originX, directionX, rectangle.left, rectangle.right],
        [originY, directionY, rectangle.top, rectangle.bottom]
    ]) {
        if (Math.abs(direction) < 1e-8) {
            if (origin < minimum || origin > maximum) return null;
            continue;
        }

        const firstIntersection = (minimum - origin) / direction;
        const secondIntersection = (maximum - origin) / direction;
        minimumDistance = Math.max(
            minimumDistance,
            Math.min(firstIntersection, secondIntersection)
        );
        maximumDistance = Math.min(
            maximumDistance,
            Math.max(firstIntersection, secondIntersection)
        );
        if (maximumDistance < minimumDistance) return null;
    }

    if (maximumDistance < 0) {
        return null;
    }
    return minimumDistance;
}

function getBeamContactDistance(victim, beam) {
    const offsetX = victim.x - beam.startX;
    const offsetY = victim.y - beam.startY;
    const distanceAlongBeam = offsetX * beam.directionX + offsetY * beam.directionY;
    const distanceFromBeam = Math.abs(
        offsetX * beam.directionY - offsetY * beam.directionX
    );
    const victimHalfWidth = victim.body.width / 2;
    const victimHalfHeight = victim.body.height / 2;
    const perpendicularExtent =
        Math.abs(beam.directionY) * victimHalfWidth +
        Math.abs(beam.directionX) * victimHalfHeight;
    const extentAlongBeam =
        Math.abs(beam.directionX) * victimHalfWidth +
        Math.abs(beam.directionY) * victimHalfHeight;

    if (distanceAlongBeam < 0 || distanceFromBeam > perpendicularExtent + (beam.halfThickness ?? 0) + 1) return null;
    return Math.max(0, distanceAlongBeam - extentAlongBeam);
}


function reflectShot(api, scene, gunman, reflector, damage, isExplosion, launchFor) {
    if (!gunman.active || api.isInvincible(gunman)) return;
    const back = { x: gunman.x - reflector.x, y: gunman.y - reflector.y };
    const muzzle = { x: reflector.x, y: reflector.y + 10 };
    let beamLook = {};
    if (isExplosion) beamLook = EXPLOSION_BEAM;
    if (!createBeam(api, scene, reflector, [gunman], muzzle, back, beamLook).hit) return;
    const length = Math.hypot(back.x, back.y) || 1;
    let yValue2;
    if (Math.abs(back.y / length) > 0.7) {
        yValue2 = Math.sign(back.y);
    } else {
        yValue2 = 0;
    }
    const direction = { x: Math.sign(back.x) || 1, y: yValue2 };
    gunman.flash();
    let hitstunValue;
    if (isExplosion) {
        hitstunValue = 300;
    } else {
        hitstunValue = 0;
    }
    let soundValue;
    if (isExplosion) {
        soundValue = 'explosion';
    } else {
        soundValue = null;
    }
    let knockbackValue;
    if (isExplosion) {
        knockbackValue = ({ target, damageScale }) => launchFor(target, direction, damageScale);
    } else {
        knockbackValue = null;
    }
    let decelerateAfterValue;
    if (isExplosion) {
        decelerateAfterValue = 800;
    } else {
        decelerateAfterValue = null;
    }
    api.landHit(scene, reflector, gunman, {
        direction,
        ranged: true,
        damage,
        plankDamage: 0,
        hitstun: hitstunValue,
        sound: soundValue,
        knockback: knockbackValue,
        decelerateAfter: decelerateAfterValue,
        resetCombo: false,
        noDeathRay: true
    });
    if (isExplosion) api.spawnExplosion(scene, gunman);
}

const BURST = { maxShots: 5, intervalMs: 80, aimHoldMs: 100, minAimDistance: 60, followUpDamage: 0.05 };

function aimBurstAt(attacker, target) {
    const aim = { ...attacker.lastDir };
    if (aim.y === 0) aim.x = Math.sign(target.x - attacker.x) || aim.x || 1;
    attacker.burstTarget = target;
    attacker.lastDir = { ...aim };
    attacker.aimLock = aim;
    attacker.burstAimLock = aim;
}

function endBurstAim(attacker) {
    if (!attacker.burstTarget) return;
    attacker.burstTarget = null;
    if (attacker.atkAngleOverride === attacker.burstGunAngle) attacker.atkAngleOverride = null;
    if (attacker.aimLock === attacker.burstAimLock) attacker.aimLock = null;
}

function burstShot(api, scene, attacker, victim) {
    if (scene.time.now < attacker.nextAttackTime || !attacker.canAttack || attacker.hitstun) return;
    const fraction = api.chargeFraction(attacker);
    const shots = 1 + Math.round((BURST.maxShots - 1) * fraction);
    const explosive = fraction > 0;
    const launchDir = { ...attacker.lastDir };
    const locked = handleShot(api, scene, attacker, victim, { explosive, silentReload: shots > 1 });
    if (shots === 1) return;
    let stopped = false;
    for (let shot = 1; shot < shots; shot++) {
        const silentReload = shot < shots - 1;
        scene.time.delayedCall(shot * BURST.intervalMs, () => {
            if (stopped) return;
            if (!attacker.active || attacker.hitstun || attacker.gunmanAbilityActive || attacker.gunSmacking) {
                stopped = true;
                endBurstAim(attacker);
                return;
            }
            const options = { ignoreCooldown: true, explosive, silentReload, explosionDamage: BURST.followUpDamage };
            if (locked?.active && !locked.eliminated && !locked.respawnFalling) {
                aimBurstAt(attacker, locked);
                options.aimedAt = locked;
                options.shotDir = { x: locked.x - attacker.x, y: locked.y - attacker.y };
                options.launchDir = launchDir;
            } else {
                endBurstAim(attacker);
            }
            handleShot(api, scene, attacker, victim, options);
        });
    }
    if (!locked) return;
    scene.time.delayedCall((shots - 1) * BURST.intervalMs + BURST.aimHoldMs, () => endBurstAim(attacker));
}

function handleShot(api, scene, attacker, victim, options = {}) {
    if ((!options.ignoreCooldown &&
        (scene.time.now < attacker.nextAttackTime || !attacker.canAttack)) || attacker.hitstun) return;
    if (!options.isAbility && (attacker.gunmanAbilityActive || attacker.gunSmacking)) return;
    let shotDirPart;
    if (options.isAbility) {
        let xValue2;
        if (victim?.active) {
            if (victim.x >= attacker.x) {
                xValue2 = 1;
            } else {
                xValue2 = -1;
            }
        } else {
            xValue2 = attacker.lastDir.x || 1;
        }
        shotDirPart = { x: xValue2, y: 0 };
    } else {
        shotDirPart = attacker.lastDir;
    }
    const shotDir = options.shotDir ?? shotDirPart;
    const launchDir = options.launchDir ?? shotDir;
    const isStreakExplosion = options.damageIncrement === undefined && !options.explosive &&
        (options.endStreak || attacker.combo >= EXPLOSION_SHOT.maxShots);
    const isExplosion = isStreakExplosion || (options.damageIncrement === undefined && Boolean(options.explosive));
    let earliness = 0;
    if (isStreakExplosion) earliness = explosionEarliness(attacker.combo);
    const explosionReloadMs = EXPLOSION_SHOT.reloadMs + EXPLOSION_SHOT.earlyReloadMs * earliness;
    const launchFor = (target, direction, damageScale) => {
        if (isStreakExplosion) return explosionShotLaunch(api, target, direction, damageScale, earliness);
        return explosionLaunch(api, target, direction, damageScale);
    };
    if (options.isAbility) {
        playShotAnimation(
            scene,
            attacker,
            options.sprite,
            options.animationDelay,
            options.animation,
            null
        );
    } else {
        playShotAnimation(scene, attacker);
        holdGunPose(api, attacker, 'gunmanatk');
    }
    if (!options.isAbility && options.delayedSprite) {
        playShotAnimation(scene, attacker, options.delayedSprite, options.animationDelay);
    }
    let beamLook = {};
    if (isExplosion) beamLook = EXPLOSION_BEAM;
    let shotTargets = api.getEnemies(scene, attacker);
    if (options.aimedAt) {
        beamLook = { ...beamLook, aimedAt: options.aimedAt };
        shotTargets = [options.aimedAt];
    }
    const beams = [createBeam(
        api,
        scene,
        attacker,
        shotTargets,
        options.sprite,
        shotDir,
        beamLook
    )];
    victim = beams.find(beam => beam.target)?.target ?? null;
    beams.forEach(beam => {
        if (beam.blockedPlank && options.isAbility) {
            api.damagePlank(scene, beam.blockedPlank, 0.005);
            
        } else if (beam.blockedPlank && !options.isAbility) {
            api.damagePlank(scene, beam.blockedPlank);
        }
    });
    scene.sound.play('gunshot');
    if (isExplosion && !options.silentReload) scene.sound.play('reload', { rate: EXPLOSION_SHOT.reloadMs / explosionReloadMs });

    let landedOn = null;
    let hitCount;
    if (victim) {
        hitCount = beams.filter(beam => beam.target === victim).length;
    } else {
        hitCount = 0;
    }
    let shotDamagePart;
    if (isExplosion) {
        shotDamagePart = options.explosionDamage ?? 0.10;
    } else {
        shotDamagePart = 0.02;
    }
    const shotDamage = options.damageIncrement ?? shotDamagePart;
    let shieldCost;
    if (options.isAbility) {
        shieldCost = null;
    } else {
        let shieldCostPart;
        if (isExplosion) {
            shieldCostPart = EXPLOSION_SHIELD_COST;
        } else {
            shieldCostPart = SHOT_SHIELD_COST;
        }
        shieldCost = shieldCostPart * hitCount;
    }
    const deflected = hitCount > 0 && api.deflects(scene, victim, attacker, shotDamage * hitCount, { shieldCost });
    if (deflected) reflectShot(api, scene, attacker, victim, shotDamage * hitCount * deflected, isExplosion, launchFor);
    if (hitCount > 0 && !deflected && !api.blocksHit(scene, victim, attacker, shotDamage * hitCount, { ranged: true, shieldCost, ability: Boolean(options.isAbility) })) {
        landedOn = victim;
        victim.flash();
        const damageScale = api.getAttackDamageScale(attacker);
        victim.KBmultiplier += shotDamage * damageScale * hitCount;
        let hitstunDurationPart;
        if (isExplosion) {
            hitstunDurationPart = 300;
        } else {
            hitstunDurationPart = -1;
        }
        const hitstunDuration = options.hitstunDuration ?? hitstunDurationPart;
        if (!options.fixedKnockback) victim.hitstunUntil = Math.max(victim.hitstunUntil ?? 0, scene.time.now + hitstunDuration * victim.KBmultiplier);
        let fixedPush = false;
        if (options.fixedKnockback) {
            attacker.miniHitCount = (attacker.miniHitCount ?? 0) + 1;
            fixedPush = (attacker.miniHitCount + 5) % options.fixedKnockback.every === 0;
        }
        if (fixedPush) {
            victim.hitstunUntil = Math.max(victim.hitstunUntil, scene.time.now + options.fixedKnockback.hitstunMs);
        }
        if (options.freezeDuration !== undefined) {
            victim.freezeUntil = scene.time.now + options.freezeDuration;
        }
        if (options.fixedKnockback) {
            if (fixedPush) pushFromMini(api, scene, attacker, victim, shotDir, options.fixedKnockback);
        } else {
            let launch;
            if (isExplosion) {
                launch = launchFor(victim, launchDir, damageScale);
            } else {
                launch = { x: 0, y: 0 };
            }
            api.applyKnockback(scene, victim, launch.x, launch.y);
        }
        if (isExplosion) scene.sound.play('explosion');
        let delayedCallArg;
        if (isExplosion) {
            delayedCallArg = 800;
        } else {
            delayedCallArg = 0;
        }
        scene.time.delayedCall(delayedCallArg, () => {
            if (victim.active) victim.willDecelerate = true;
        });

        if (!options.ignoreCombo) {
            if (options.explosive) {
                api.spawnImpact(scene, victim, CHARGE_SHOT_IMPACT, launchDir.x);
                attacker.combo = 0;
                attacker.comboTimer = 0;
            } else if (isExplosion) {
                api.spawnExplosion(scene, victim);
                attacker.combo = 0;
                attacker.comboTimer = 0;
            } else {
                attacker.combo += 1;
                attacker.comboTimer = 0;
            }
        }
    } else if (!options.ignoreCombo) {
        attacker.combo = 0;
        attacker.comboTimer = 0;
    }

    if (!options.ignoreCooldown) {
        let cooldown;
        if (isExplosion) {
            cooldown = explosionReloadMs;
        } else {
            cooldown = 100;
        }
        attacker.canAttack = false;
        attacker.nextAttackTime = scene.time.now + cooldown;
        scene.time.delayedCall(cooldown, () => {
            attacker.canAttack = true;
        });
    }
    return landedOn;
}

function endStreakOnRelease(api, scene, player, victim) {
    if (player.isBot || !(player.combo > 0)) return;
    if (scene.playerInputs?.[player.slot]?.attack) return;
    const cancelled = !player.active || player.eliminated || player.hitstun || player.stunned || player.blocking ||
        player.ledge || player.activeGrab || player.grabbedBy || player.gunmanAbilityActive || player.gunSmacking;
    if (cancelled) {
        player.combo = 0;
        return;
    }
    if (player.freeze || !player.canAttack || scene.time.now < player.nextAttackTime) return;
    handleShot(api, scene, player, victim, { endStreak: true });
}

function pushFromMini(api, scene, attacker, victim, shotDir, push) {
    const side = Math.sign(victim.x - attacker.x) || 1;
    let launchX;
    let launchY;
    if (shotDir.y === 0) {
        launchX = (Math.sign(shotDir.x) || side) * push.along;
        launchY = -push.lift;
    } else {
        launchX = side * push.lift;
        launchY = Math.sign(shotDir.y) * push.along;
    }
    api.applyKnockback(scene, victim, launchX, launchY, { noDeathRay: true, fixedLaunch: true });
}

function startSideAbilityCooldown(player, currentTime, duration) {
    player.hasUsedSideAbility = true;
    player.sideAbilityCooldownDuration = duration;
    player.nextSideAbilityTime = currentTime + duration;
}
const RECOIL = {
    chargeMs: 800 / 1.5,
    shake: 3,
    holdFrame: 1,
    chargeSpeedScale: 1.5,
    speedRefreshMs: 100,
    airDodgeScale: 1.5,
    turnHoldMs: 150,
    fireSlow: { scale: 0.5, ms: 500 },
    muzzle: 50,
    beam: { thickness: 12, color: 0xfff27a, fadeMs: 220 },
    damage: 0.5,
    pierceFalloff: 0.6,
    knockbackScale: { side: 0.65, up: 0.65, down: 1 },
    hit: {
        ranged: true,
        ability: true,
        plankDamage: 0,
        hitstun: 500,
        hitFreeze: 120,
        knockback: { x: 900, y: 900 },
        decelerateAfter: target => 500 * target.KBmultiplier,
        resetCombo: false
    },
    ring: { from: 55, to: 10, lineWidth: 3, color: 0xfff27a, alpha: { from: 0.35, to: 0.95 } },
    shakeScreen: { intensity: 7, ms: 220 }
};

function recoilAim(kind, direction) {
    if (kind === 'up') return { x: 0, y: -1 };
    if (kind === 'down') return { x: 0, y: 1 };
    let xValue;
    if (direction === 'left') {
        xValue = -1;
    } else {
        xValue = 1;
    }
    return { x: xValue, y: 0 };
}

function placeRecoilGun(gun, attacker, aim, facing, jitter) {
    const flip = aim.x < 0 || (aim.x === 0 && facing < 0);
    let angle;
    if (flip) {
        angle = -Math.atan2(aim.y, -aim.x);
    } else {
        angle = Math.atan2(aim.y, aim.x);
    }
    gun.setFlipX(flip)
        .setRotation(angle)
        .setPosition(
            attacker.x + aim.x * RECOIL.muzzle + Phaser.Math.FloatBetween(-jitter, jitter),
            attacker.y + aim.y * RECOIL.muzzle + Phaser.Math.FloatBetween(-jitter, jitter)
        );
}

function handleGunmanAbility(api, scene, attacker, direction, currentTime, victim) {
    const dtapDelay = 250;
    if (attacker.hitstun || attacker.freeze) return;
    if (currentTime < attacker.nextSideAbilityTime) return;
    const doubleTap = currentTime - attacker.lastTap[direction] < dtapDelay || attacker.isBot;
    attacker.lastTap[direction] = currentTime;
    if (!doubleTap || !attacker.active || attacker.gunmanAbilityActive || attacker.gunSmacking) return;
    startRecoilBlast(api, scene, attacker, direction, currentTime, victim);
}

const MINI = {
    shots: 10,
    durationMs: 10000,
    fireMs: 35,
    damage: 0.007,
    knockback: { along: 250, lift: 75, every: 5, hitstunMs: 350 },
    resumeMs: 150,
    flashMs: 90,
    flashTint: 0xff2a2a,
    alarmRate: 1.7,
    hotGreenBlue: 42,
    line: 'screw it',
    swapMs: 220,
    explosionScale: 0.8,
    shake: { intensity: 8, ms: 250 },
    meterColor: 0xfff27a,
    miniColor: 0xff5a3a
};

function recoilShotsLeft(attacker) {
    return attacker.recoilShotsLeft ?? MINI.shots;
}

function miniAim(attacker) {
    if (attacker.lastDir.y) return { x: 0, y: Math.sign(attacker.lastDir.y) };
    return { x: Math.sign(attacker.lastDir.x) || attacker.facingX || 1, y: 0 };
}

function miniHeatTint(heat) {
    const cool = Math.round(255 - (255 - MINI.hotGreenBlue) * heat);
    return (255 << 16) | (cool << 8) | cool;
}

function miniInterrupted(attacker) {
    return !attacker.active || attacker.eliminated || attacker.hitstun || attacker.freeze;
}

function swapToMini(api, scene, attacker, pistol, victim) {
    attacker.gunmanAbilityActive = true;
    attacker.gunmanMiniActive = true;
    attacker.miniEndsAt = scene.time.now + MINI.swapMs + MINI.durationMs;
    sayLine(scene, attacker, MINI.line);
    scene.tweens.add({
        targets: pistol,
        scale: 0,
        duration: MINI.swapMs,
        ease: 'Back.easeIn',
        onComplete: () => {
            if (pistol.active) pistol.destroy();
            if (!attacker.gunmanMiniActive) return;
            startMini(api, scene, attacker, victim);
        }
    });
}

function startMini(api, scene, attacker, victim) {
    const startedAt = scene.time.now;
    attacker.miniEndsAt = startedAt + MINI.durationMs;
    attacker.idleWeaponTexture = 'gunmanspecial';
    attacker.miniHitCount = 0;
    let resumeAt = 0;
    const fireBullet = () => {
        const now = scene.time.now;
        if (miniInterrupted(attacker)) {
            resumeAt = now + MINI.resumeMs;
            return;
        }
        if (now < resumeAt) return;
        handleShot(api, scene, attacker, victim, {
            damageIncrement: MINI.damage,
            fixedKnockback: MINI.knockback,
            ignoreCooldown: true,
            ignoreCombo: true,
            sprite: attacker.atk,
            animation: 'gunmanspecial',
            animationDelay: 0,
            isAbility: true,
            shotDir: miniAim(attacker)
        });
    };
    const firing = scene.time.addEvent({ delay: MINI.fireMs, loop: true, callback: fireBullet });
    let stopHeating = null;
    const finish = ({ quiet = false } = {}) => {
        attacker.stopMini = null;
        stopHeating();
        firing.remove(false);
        attacker.gunmanAbilityActive = false;
        attacker.gunmanMiniActive = false;
        attacker.recoilShotsLeft = MINI.shots;
        attacker.idleWeaponTexture = null;
        attacker.atk.clearTint();
        if (!attacker.active || quiet) return;
        attacker.atk.stop().setTexture('gunmanatk', 0);
        api.spawnExplosion(scene, { x: attacker.atk.x, y: attacker.atk.y }, MINI.explosionScale);
        api.triggerScreenShake(scene, MINI.shake.intensity, MINI.shake.ms);
        scene.sound.play('explosion');
    };
    attacker.stopMini = () => finish({ quiet: true });
    stopHeating = api.addSceneUpdateListener(scene, () => {
        const heat = Math.min(1, (scene.time.now - startedAt) / MINI.durationMs);
        attacker.atk.setTint(miniHeatTint(heat));
        if (heat >= 1) finish();
    });
    fireBullet();
}

function stopMiniAtMatchEnd(scene, player) {
    player.stopGunSmack?.();
    if (player.stopMini) {
        player.stopMini();
        return;
    }
    player.gunmanMiniActive = false;
    player.gunmanAbilityActive = false;
}

function recoilMeter(scene, player) {
    let duration;
    if (Number.isFinite(player.sideAbilityCooldownDuration)) {
        duration = player.sideAbilityCooldownDuration;
    } else {
        duration = 0;
    }
    const remaining = Math.max(0, player.nextSideAbilityTime - scene.time.now);
    let progress;
    if (!player.hasUsedSideAbility || duration <= 0) {
        progress = 1;
    } else {
        progress = Phaser.Math.Clamp(1 - remaining / duration, 0, 1);
    }
    const ready = progress >= 1;
    let status;
    if (ready) {
        status = 'READY';
    } else {
        status = `RECHARGING ${Math.ceil(remaining / 1000)}s`;
    }
    if (player.gunmanMiniActive) {
        const miniLeft = Math.max(0, (player.miniEndsAt ?? 0) - scene.time.now);
        return {
            progress: Phaser.Math.Clamp(miniLeft / MINI.durationMs, 0, 1),
            color: MINI.miniColor,
            text: `MINI ${Math.ceil(miniLeft / 1000)}s`,
            textColor: '#ff6a6a'
        };
    }
    const left = recoilShotsLeft(player);
    let textColorValue2;
    if (left <= 2) {
        textColorValue2 = '#ff6a6a';
    } else if (ready) {
        textColorValue2 = '#ffffff';
    } else {
        textColorValue2 = '#bbbbbb';
    }
    return {
        progress,
        color: MINI.meterColor,
        text: `${status}  SHOTS ${left}`,
        textColor: textColorValue2
    };
}

function startRecoilBlast(api, scene, attacker, direction, currentTime, victim) {
    let kind;
    if (direction === 'up' || direction === 'down') {
        kind = direction;
    } else {
        kind = 'side';
    }
    let facing;
    if (kind === 'side') {
        if (direction === 'left') {
            facing = -1;
        } else {
            facing = 1;
        }
    } else {
        facing = attacker.lastDir.x || attacker.facingX || 1;
    }
    const aim = recoilAim(kind, direction);
    startSideAbilityCooldown(attacker, currentTime, attacker.dirAbilityCooldown);
    attacker.gunmanAbilityActive = true;
    attacker.isAttacking = true;
    attacker.lastDir = { x: facing, y: 0 };
    attacker.atk.setVisible(false);

    const gun = scene.add.sprite(attacker.x, attacker.y, 'gunmanatk', RECOIL.holdFrame).setDepth(attacker.atk.depth);
    scene.objs.add(gun);
    const ring = scene.add.circle(attacker.x, attacker.y, RECOIL.ring.from)
        .setStrokeStyle(RECOIL.ring.lineWidth, RECOIL.ring.color, RECOIL.ring.alpha.from)
        .setDepth(attacker.depth + 1);
    scene.objs.add(ring);
    const startedAt = scene.time.now;
    attacker.recoilFiresAt = startedAt + RECOIL.chargeMs;

    const lastShot = recoilShotsLeft(attacker) <= 1;
    let alarm;
    if (lastShot) {
        alarm = scene.sound.add('danger', { rate: MINI.alarmRate });
    } else {
        alarm = null;
    }
    alarm?.play();
    const stopAlarm = () => {
        alarm?.stop();
        alarm?.destroy();
    };
    const chargeLock = { x: facing, y: 0 };
    attacker.aimLock = chargeLock;
    attacker.canDodgeMidAttack = true;
    attacker.airDodgeScale = RECOIL.airDodgeScale;
    const end = ({ keepGun = false } = {}) => {
        removeCharge();
        stopAlarm();
        if (!keepGun && gun.active) gun.destroy();
        if (ring.active) ring.destroy();
        attacker.gunmanAbilityActive = false;
        attacker.isAttacking = false;
        attacker.canDodgeMidAttack = false;
        attacker.airDodgeScale = 1;
        if (attacker.aimLock === chargeLock) attacker.aimLock = null;
    };
    const removeCharge = api.addSceneUpdateListener(scene, () => {
        if (!attacker.active || attacker.hitstun) {
            end();
            return;
        }
        if (lastShot) {
            const flashOn = Math.floor((scene.time.now - startedAt) / MINI.flashMs) % 2 === 0;
            if (flashOn) gun.setTint(MINI.flashTint);
            else gun.clearTint();
        }
        attacker.atk.setVisible(false);
        attacker.attackSlowScale = RECOIL.chargeSpeedScale;
        attacker.attackSlowUntil = scene.time.now + RECOIL.speedRefreshMs;
        placeRecoilGun(gun, attacker, aim, facing, RECOIL.shake);
        const t = Math.min(1, (scene.time.now - startedAt) / RECOIL.chargeMs);
        ring.setPosition(attacker.x, attacker.y)
            .setRadius(RECOIL.ring.from + (RECOIL.ring.to - RECOIL.ring.from) * t)
            .setStrokeStyle(RECOIL.ring.lineWidth, RECOIL.ring.color,
                RECOIL.ring.alpha.from + (RECOIL.ring.alpha.to - RECOIL.ring.alpha.from) * t);
        if (t < 1) return;
        attacker.recoilShotsLeft = recoilShotsLeft(attacker) - 1;
        gun.clearTint();
        placeRecoilGun(gun, attacker, aim, facing, 0);
        fireRecoilBlast(api, scene, attacker, gun, aim, kind);
        end({ keepGun: true });
        turnAround(scene, attacker, facing);
        if (attacker.recoilShotsLeft <= 0) {
            swapToMini(api, scene, attacker, gun, victim);
            return;
        }
        scene.time.delayedCall(RECOIL.turnHoldMs, () => {
            if (gun.active) gun.destroy();
        });
    });
}

function turnAround(scene, attacker, facingX) {
    const turnLock = { x: facingX, y: 0 };
    attacker.aimLock = turnLock;
    attacker.lastDir = { ...turnLock };
    attacker.facingX = facingX;
    attacker.attackSlowScale = RECOIL.fireSlow.scale;
    attacker.attackSlowUntil = scene.time.now + RECOIL.fireSlow.ms;
    scene.time.delayedCall(RECOIL.fireSlow.ms, () => {
        if (attacker.aimLock === turnLock) attacker.aimLock = null;
    });
}

function fireRecoilBlast(api, scene, attacker, gun, aim, kind) {
    scene.sound.play('recoilShot');
    api.triggerScreenShake(scene, RECOIL.shakeScreen.intensity, RECOIL.shakeScreen.ms);
    piercingRecoilBeam(api, scene, attacker, gun, aim, kind, 1);
}

function piercingRecoilBeam(api, scene, shooter, sprite, aim, kind, scale) {
    const length = Math.hypot(aim.x, aim.y) || 1;
    const dir = { x: aim.x / length, y: aim.y / length };
    const ray = { directionX: dir.x, directionY: dir.y, startX: shooter.x, startY: shooter.y, halfThickness: RECOIL.beam.thickness / 2 };
    const along = body => getRayRectangleDistance(ray.startX, ray.startY, dir.x, dir.y, body);
    const stops = [];
    for (const foe of api.getEnemies(scene, shooter)) {
        if (!foe?.active || !foe.body || api.isInvincible(foe)) continue;
        const at = getBeamContactDistance(foe, ray);
        if (at !== null) stops.push({ at, foe });
    }
    for (const plank of scene.planks.getChildren()) {
        if (!plank.active || !plank.body?.enable) continue;
        const at = along(plank.body);
        if (at !== null) stops.push({ at, plank });
    }
    for (const platform of api.getProjectileBlockingPlatforms(scene, shooter)) {
        if (!platform.active || !platform.body?.enable || shotPassesUnder(platform, ray.startY)) continue;
        const at = along(platform.body);
        if (at !== null) stops.push({ at, solid: true });
    }
    stops.sort((a, b) => a.at - b.at);
    let power = scale;
    let end = 10000;
    for (const stop of stops) {
        if (stop.solid) {
            end = stop.at;
            break;
        }
        if (stop.plank) {
            const stopsBeam = stop.plank.finalStand || stop.plank.unbreakable;
            api.damagePlank(scene, stop.plank, RECOIL.damage * power);
            if (stopsBeam) {
                end = stop.at;
                break;
            }
        } else {
            const deflectScale = api.deflects(scene, stop.foe, shooter, RECOIL.damage * power);
            if (deflectScale) {
                end = stop.at;
                deflectRecoilBlast(api, scene, stop.foe, kind, power * deflectScale);
                break;
            }
            landRecoilBlast(api, scene, shooter, stop.foe, kind, aim, power);
        }
        power *= RECOIL.pierceFalloff;
    }
    drawRecoilBeam(scene, shooter, sprite, dir, end);
}

function drawRecoilBeam(scene, shooter, sprite, dir, end) {
    const { thickness, color, fadeMs } = RECOIL.beam;
    const start = Math.max(0, (sprite.x - shooter.x) * dir.x + (sprite.y - 10 - shooter.y) * dir.y);
    const beamLength = Math.max(0, end - start);
    const x = shooter.x + dir.x * (start + beamLength / 2);
    const y = shooter.y + dir.y * (start + beamLength / 2);
    const beam = scene.add.rectangle(x, y, beamLength, thickness, color)
        .setRotation(Math.atan2(dir.y, dir.x)).setDepth(8);
    scene.objs.add(beam);
    scene.tweens.add({ targets: beam, alpha: 0, duration: fadeMs, onComplete: () => beam.destroy() });
}

function landRecoilBlast(api, scene, shooter, target, kind, aim, scale) {
    const knockbackScale = RECOIL.knockbackScale[kind] * scale;
    target.flash();
    api.landHit(scene, shooter, target, {
        ...RECOIL.hit,
        damage: RECOIL.damage * scale,
        knockback: { x: RECOIL.hit.knockback.x * knockbackScale, y: RECOIL.hit.knockback.y * knockbackScale },
        impact: RECOIL_IMPACT,
        direction: aim
    });
}

function deflectRecoilBlast(api, scene, reflector, kind, scale) {
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const aim = { x: Math.cos(angle), y: Math.sin(angle) };
    const muzzle = { x: reflector.x, y: reflector.y + 10 };
    scene.sound.play('recoilShot');
    piercingRecoilBeam(api, scene, reflector, muzzle, aim, kind, scale);
}

const GUN_SMACK = {
    fromDegrees: 65,
    toDegrees: -25,
    activeFromDegrees: 45,
    windupMs: 40,
    swingMs: 120,
    settleMs: 80,
    returnMs: 80,
    cooldownMs: 450,
    invincibleMs: 120,
    stunMs: 500,
    texture: 'gunsmack',
    swingFrameDegrees: [65, 64.6, 61.7, 53.8, 38.3, 12.9, -25],
    returnFrames: [8, 9, 10],
    heldOffset: { x: 45, y: -15 },
    range: 100,
    swingSound: { key: 'swosh', rate: 1.5, volume: 0.6 },
    hitSound: 'crowbarhit',
    impact: { style: 'blunt', tint: 0xd8d8d8 },
    knockback: { x: 500, lift: 300 },
    hit: { ability: true, staleKey: 'gunsmack' },
    squash: { height: 0.5, width: 0.4, maxHoldMs: 3000, easeMs: 250 },
    up: {
        rotationDegrees: -90,
        aimDegrees: 40,
        hitstun: 1000,
        damage: 0.07,
        plankDamage: 0.10,
        hitFreeze: 100,
        extraArcHeight: 150
    }
};

function nearestSwingFrame(degrees) {
    let best = 0;
    GUN_SMACK.swingFrameDegrees.forEach((frameDegrees, index) => {
        if (Math.abs(frameDegrees - degrees) < Math.abs(GUN_SMACK.swingFrameDegrees[best] - degrees)) best = index;
    });
    return best;
}

function showSmackFrame(attacker, frame, facing, rotation = 0) {
    attacker.atk.setVisible(true)
        .setTexture(GUN_SMACK.texture, frame)
        .setFlipX(facing < 0)
        .setFlipY(false)
        .setRotation(rotation)
        .setPosition(attacker.x, attacker.y);
}

function gunSmackUppercutSpec(facing) {
    const { aimDegrees, hitstun, damage, plankDamage, hitFreeze, extraArcHeight } = GUN_SMACK.up;
    const radians = Phaser.Math.DegToRad(aimDegrees);
    return {
        ...GUN_SMACK.hit,
        damage,
        plankDamage,
        hitFreeze,
        hitstun,
        hitstunGrowth: false,
        resetCombo: false,
        noDeathRay: true,
        direction: { x: facing * Math.cos(radians), y: -Math.sin(radians) },
        knockback: null,
        onHit: (hitScene, victim) => {
            if (!victim.body) return;
            startSmackArc(hitScene, victim, facing, {
                away: UPPERCUT_ARC.away,
                height: UPPERCUT_ARC.height + extraArcHeight,
                ms: UPPERCUT_ARC.ms
            });
            startTumble(victim, facing, hitstun);
        }
    };
}

function squashUntilLanded(api, scene, victim) {
    const { height, width, maxHoldMs, easeMs } = GUN_SMACK.squash;
    const hitAt = victim.lastHitAt;
    const startedAt = scene.time.now;
    const squash = { startedAt, height, width, holdMs: maxHoldMs, easeMs };
    victim.flatSquash = squash;
    let leftGround = false;
    let stunned = false;
    const unsquash = () => {
        if (victim.flatSquash === squash) victim.flatSquash = { ...squash, startedAt: scene.time.now, holdMs: 0 };
    };
    const removeWatch = api.addSceneUpdateListener(scene, () => {
        const gone = !victim.active || victim.eliminated || victim.outOfBounds;
        if (gone || victim.lastHitAt !== hitAt || scene.time.now - startedAt >= maxHoldMs) {
            unsquash();
            removeWatch();
            return;
        }
        const grounded = victim.body.blocked.down || victim.body.touching.down;
        if (!grounded) leftGround = true;
        if (leftGround && grounded) {
            if (!stunned) {
                victim.hitstunUntil = Math.min(victim.hitstunUntil, scene.time.now);
                api.applyStun(scene, victim, GUN_SMACK.stunMs);
            }
            victim.setVelocity(0, 0);
            unsquash();
            removeWatch();
            return;
        }
        if (!stunned && !victim.hitstun) {
            stunned = true;
            api.applyStun(scene, victim, GUN_SMACK.stunMs);
        }
    });
}

function gunSmackSideSpec(api, facing) {
    return {
        ...smackHitSpec(),
        ...GUN_SMACK.hit,
        sound: null,
        direction: { x: facing, y: 0 },
        onHit: (hitScene, victim) => {
            squashUntilLanded(api, hitScene, victim);
        },
        knockback: () => ({
            x: facing * GUN_SMACK.knockback.x,
            y: api.capHorizontalLaunchY(-GUN_SMACK.knockback.lift)
        })
    };
}

function landGunSmack(api, scene, attacker, target, facing, aimedUp) {
    let spec;
    if (aimedUp) {
        spec = gunSmackUppercutSpec(facing);
    } else {
        spec = gunSmackSideSpec(api, facing);
    }
    const landed = api.landHit(scene, attacker, target, { ...spec, impact: GUN_SMACK.impact });
    if (!landed) return;
    scene.sound.play(GUN_SMACK.hitSound);
    attacker.gunSmackLandedAt = scene.time.now;
}

function smackReturnFrame(progress) {
    const { returnFrames } = GUN_SMACK;
    return returnFrames[Math.min(returnFrames.length - 1, Math.floor(progress * returnFrames.length))];
}

function gunSmack(api, scene, attacker) {
    if (attacker.hitstun || attacker.freeze || attacker.gunmanAbilityActive || attacker.gunSmacking) return;
    const now = scene.time.now;
    if (now < (attacker.nextGunSmackTime ?? 0)) return;
    const { windupMs, swingMs, settleMs, returnMs, cooldownMs, fromDegrees, toDegrees, activeFromDegrees } = GUN_SMACK;
    const returnAt = windupMs + swingMs + settleMs;
    const totalMs = returnAt + returnMs;
    attacker.nextGunSmackTime = now + totalMs + cooldownMs;
    const facing = Math.sign(attacker.lastDir.x) || attacker.facingX || 1;
    const aimedUp = attacker.lastDir.y < 0;
    let hitDirection = { x: facing, y: 0 };
    let swingRotation = 0;
    if (aimedUp) {
        hitDirection = { x: 0, y: -1 };
        swingRotation = Phaser.Math.DegToRad(GUN_SMACK.up.rotationDegrees) * facing;
    }
    const struck = new Set();
    let lastDegrees = fromDegrees;
    let swooshed = false;
    attacker.gunSmacking = true;
    attacker.invincibleUntil = Math.max(attacker.invincibleUntil ?? 0, now + GUN_SMACK.invincibleMs);
    attacker.isAttacking = true;
    attacker.atk.stop();
    const stop = () => {
        scene.events.off('postupdate', update);
        scene.events.off('shutdown', stop);
        if (attacker.stopGunSmack === stop) attacker.stopGunSmack = null;
        attacker.gunSmacking = false;
        attacker.isAttacking = false;
        if (attacker.atk.texture.key === GUN_SMACK.texture) attacker.atk.setTexture('gunmanatk', 0).setRotation(0);
    };
    const strikeInFront = () => {
        for (const enemy of api.getEnemies(scene, attacker)) {
            if (struck.has(enemy)) continue;
            const inReach = api.attackIsElligible(attacker, enemy, GUN_SMACK.range, {
                ignoreCanAttack: true,
                direction: hitDirection,
                showHitbox: true
            });
            if (!inReach) continue;
            struck.add(enemy);
            landGunSmack(api, scene, attacker, enemy, facing, aimedUp);
        }
    };
    const update = () => {
        if (!attacker.active || attacker.eliminated || attacker.hitstun) {
            stop();
            return;
        }
        const elapsed = scene.time.now - now;
        if (elapsed >= totalMs) {
            stop();
            return;
        }
        if (elapsed >= returnAt) {
            attacker.isAttacking = false;
            const progress = Math.min(1, (elapsed - returnAt) / returnMs);
            const held = { x: attacker.atk.x - attacker.x, y: attacker.atk.y - attacker.y };
            const cos = Math.cos(swingRotation);
            const sin = Math.sin(swingRotation);
            const heldX = GUN_SMACK.heldOffset.x * facing;
            const heldY = GUN_SMACK.heldOffset.y;
            const frameHeld = { x: heldX * cos - heldY * sin, y: heldX * sin + heldY * cos };
            const eased = Phaser.Math.Easing.Quadratic.Out(progress);
            showSmackFrame(attacker, smackReturnFrame(progress), facing, swingRotation);
            attacker.atk.setPosition(
                attacker.x + (held.x - frameHeld.x) * eased,
                attacker.y + (held.y - frameHeld.y) * eased
            );
            return;
        }
        let degrees = fromDegrees;
        if (elapsed > windupMs) {
            const progress = Math.min(1, (elapsed - windupMs) / swingMs);
            degrees = fromDegrees + (toDegrees - fromDegrees) * Phaser.Math.Easing.Cubic.In(progress);
            if (!swooshed) {
                swooshed = true;
                const { key, rate, volume } = GUN_SMACK.swingSound;
                scene.sound.play(key, { rate, volume });
            }
        }
        showSmackFrame(attacker, nearestSwingFrame(degrees), facing, swingRotation);
        if (lastDegrees > toDegrees && degrees <= activeFromDegrees) {
            strikeInFront();
        }
        lastDegrees = degrees;
    };
    attacker.stopGunSmack = stop;
    scene.events.on('postupdate', update);
    scene.events.once('shutdown', stop);
    showSmackFrame(attacker, 0, facing, swingRotation);
}

export default {
    demoAnimations: ['gunmanatk'],
    demoIdle: 'gunmanatk',
    demoAnchor: { x: 50, y: 0, facesRight: true },
    armColor: 0x383838,
    rightFacingAttackSprites: ['gunmanatk', 'gunmanspecial', 'gunsmack'],
    textureAttackSpriteOffsets: {
        gunmanspecial: { x: 5, y: 10 }
    },
    handleAttack: burstShot,
    update: endStreakOnRelease,
    chargeStyle: 'burst',
    tapChargestAttack: true,
    abilityMeter: recoilMeter,
    onMatchEnd: stopMiniAtMatchEnd,
    upAbilityVariants: ['CHARGER'],
    downAbilityVariants: ['CHARGER'],
    handleDirAbility: handleGunmanAbility,
    handleNeutralAbility: gunSmack,
    variantNeutralAbilities: { CHARGER: gunSmack },
    handleHorizantalLightAttack: handleShot,
    handleDownLightAttack: handleShot,
    handleUpLightAttack: handleShot
};
