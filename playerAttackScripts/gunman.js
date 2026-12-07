// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { sayLine } from '../combat/dialogue.js';

const MINI_DAMAGE = 0.007;
const MINI_FALL_SPEED = 60;
const MINI_CHIP_KNOCKBACK_X = 15;
const MINI_SUPPRESS_MS = 150;
const MINI_DURATION_MS = 1000;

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
    sprite.setAngle(api.getAttackSpriteAngle(attacker));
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
    const { thickness = 2, color = 0xffff00, fadeMs = 120 } = look;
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
    const beam = scene.add.rectangle(
        startX + directionX * beamLength / 2,
        startY + directionY * beamLength / 2,
        beamLength,
        thickness,
        color
    ).setRotation(Math.atan2(directionY, directionX)).setDepth(8);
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

function getBeamObstacleDistance(scene, beam, blockingPlatforms) {
    const obstacles = [
        ...blockingPlatforms,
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


function reflectShot(api, scene, gunman, reflector, damage, isExplosion) {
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
        knockbackValue = ({ target, damageScale }) => explosionLaunch(api, target, direction, damageScale);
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

const BURST = { maxShots: 5, intervalMs: 80 };

function burstShot(api, scene, attacker, victim) {
    if (scene.time.now < attacker.nextAttackTime || !attacker.canAttack || attacker.hitstun) return;
    const fraction = api.chargeFraction(attacker);
    const shots = 1 + Math.round((BURST.maxShots - 1) * fraction);
    const explosive = fraction > 0;
    handleShot(api, scene, attacker, victim, { explosive, silentReload: shots > 1 });
    for (let shot = 1; shot < shots; shot++) {
        const silentReload = shot < shots - 1;
        scene.time.delayedCall(shot * BURST.intervalMs, () => {
            if (!attacker.active || attacker.hitstun || attacker.gunmanSpecialActive) return;
            handleShot(api, scene, attacker, victim, { ignoreCooldown: true, explosive, silentReload });
        });
    }
}

function handleShot(api, scene, attacker, victim, options = {}) {
    if ((!options.ignoreCooldown &&
        (scene.time.now < attacker.nextAttackTime || !attacker.canAttack)) || attacker.hitstun) return;
    if (!options.isSpecial && attacker.gunmanSpecialActive) return;
    let shotDirPart;
    if (options.isSpecial) {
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
    const isExplosion = options.damageIncrement === undefined && (options.explosive || attacker.combo >= 4);
    if (options.isSpecial) {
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
    if (!options.isSpecial && options.delayedSprite) {
        playShotAnimation(scene, attacker, options.delayedSprite, options.animationDelay);
    }
    let beamLook = {};
    if (isExplosion) beamLook = EXPLOSION_BEAM;
    const beams = [createBeam(
        api,
        scene,
        attacker,
        api.getEnemies(scene, attacker),
        options.sprite,
        shotDir,
        beamLook
    )];
    victim = beams.find(beam => beam.target)?.target ?? null;
    beams.forEach(beam => {
        if (beam.blockedPlank && options.isSpecial) {
            api.damagePlank(scene, beam.blockedPlank, 0.005);
            
        } else if (beam.blockedPlank && !options.isSpecial) {
            api.damagePlank(scene, beam.blockedPlank);
        }
    });
    scene.sound.play('gunshot');
    if (isExplosion && !options.silentReload) scene.sound.play('reload');

    let hitCount;
    if (victim) {
        hitCount = beams.filter(beam => beam.target === victim).length;
    } else {
        hitCount = 0;
    }
    let shotDamagePart;
    if (isExplosion) {
        shotDamagePart = 0.10;
    } else {
        shotDamagePart = 0.02;
    }
    const shotDamage = options.damageIncrement ?? shotDamagePart;
    let shieldCost;
    if (options.isSpecial) {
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
    if (deflected) reflectShot(api, scene, attacker, victim, shotDamage * hitCount * deflected, isExplosion);
    if (hitCount > 0 && !deflected && !api.blocksHit(scene, victim, attacker, shotDamage * hitCount, { ranged: true, shieldCost, special: Boolean(options.isSpecial) })) {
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
        victim.hitstunUntil = scene.time.now + hitstunDuration * victim.KBmultiplier;
        if (options.freezeDuration !== undefined) {
            victim.freezeUntil = scene.time.now + options.freezeDuration;
        }
        if (options.suppressMs !== undefined) {
            victim.suppressedUntil = Math.max(victim.suppressedUntil ?? 0, scene.time.now + options.suppressMs);
        }
        if (options.chipKnockbackX !== undefined) {
            const side = shotDir.x || Math.sign(victim.x - attacker.x) || 1;
            api.applyKnockback(scene, victim, side * options.chipKnockbackX, victim.body.velocity.y);
        } else {
            let launch;
            if (isExplosion) {
                launch = explosionLaunch(api, victim, shotDir, damageScale);
            } else {
                launch = { x: 0, y: 0 };
            }
            api.applyKnockback(scene, victim, launch.x, launch.y);
        }
        if (options.attackerFallSpeed !== undefined) {
            attacker.setVelocityY(Math.min(attacker.body.velocity.y, options.attackerFallSpeed));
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
                api.spawnImpact(scene, victim, CHARGE_SHOT_IMPACT, shotDir.x);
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
            cooldown = 2550;
        } else {
            cooldown = 100;
        }
        attacker.canAttack = false;
        attacker.nextAttackTime = scene.time.now + cooldown;
        scene.time.delayedCall(cooldown, () => {
            attacker.canAttack = true;
        });
    }
}

function startSideSpecialCooldown(player, currentTime, duration) {
    player.hasUsedSideSpecial = true;
    player.sideSpecialCooldownDuration = duration;
    player.nextSideSpecialTime = currentTime + duration;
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
    knockbackScale: { side: 0.65, up: 1, down: 0.65 },
    hit: {
        ranged: true,
        special: true,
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
    if (kind === 'up') return { x: 0, y: 1 };
    if (kind === 'down') return { x: 0, y: -1 };
    let xValue;
    if (direction === 'left') {
        xValue = 1;
    } else {
        xValue = -1;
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

function handleGunmanSpecial(api, scene, attacker, direction, currentTime, victim) {
    const dtapDelay = 250;
    if (attacker.hitstun || attacker.freeze) return;
    if (currentTime < attacker.nextSideSpecialTime) return;
    const doubleTap = currentTime - attacker.lastTap[direction] < dtapDelay || attacker.isBot;
    attacker.lastTap[direction] = currentTime;
    if (!doubleTap || !attacker.active || attacker.gunmanSpecialActive) return;
    if (attacker.recoilJammed) {
        startMini(api, scene, attacker, direction, currentTime, victim);
        return;
    }
    startRecoilBlast(api, scene, attacker, direction, currentTime, victim);
}

function startMini(api, scene, attacker, direction, currentTime, victim) {
    if (!victim) return;
    attacker.isAttacking = true;
    attacker.atk.setVisible(false);
    startSideSpecialCooldown(attacker, currentTime, attacker.dirSpecialCooldown);
    let aimY;
    if (direction === 'up') {
        aimY = -1;
    } else if (direction === 'down') {
        aimY = 1;
    } else {
        aimY = 0;
    }
    let facing;
    if (direction === 'left') {
        facing = -1;
    } else if (direction === 'right') {
        facing = 1;
    } else {
        facing = attacker.lastDir.x || attacker.facingX || 1;
    }
    let aim;
    if (aimY) {
        aim = { x: 0, y: aimY };
    } else {
        aim = { x: facing, y: 0 };
    }

    const specialSprite = scene.add.sprite(attacker.x, attacker.y + 20, 'gunmanspecial')
        .setVisible(false)
        .setDepth(attacker.atk.depth);
    api.applySkin(specialSprite, attacker.skin);
    scene.objs.add(specialSprite);
    attacker.gunmanSpecialActive = true;

    const fireBullet = () => {
        if (!attacker.active) return;
        attacker.lastDir = { ...aim };
        handleShot(api, scene, attacker, victim, {
            damageIncrement: MINI_DAMAGE,
            chipKnockbackX: MINI_CHIP_KNOCKBACK_X,
            suppressMs: MINI_SUPPRESS_MS,
            attackerFallSpeed: MINI_FALL_SPEED,
            ignoreCooldown: true,
            ignoreCombo: true,
            sprite: specialSprite,
            animation: 'gunmanspecial',
            animationDelay: 35,
            isSpecial: true,
            shotDir: aim
        });
    };

    fireBullet();
    const firingEvent = scene.time.addEvent({ delay: 35, loop: true, callback: fireBullet });
    scene.time.delayedCall(MINI_DURATION_MS, () => {
        firingEvent.remove(false);
        scene.sound.play('gunspecialend', { volume: 0.75 });
        specialSprite.destroy();
        attacker.gunmanSpecialActive = false;
        attacker.isAttacking = false;
        if (aimY && attacker.lastDir.x === 0) attacker.lastDir = { x: facing, y: 0 };
        attacker.idleWeaponTexture = 'gunmanspecial';
        if (!attacker.active) return;
        attacker.atk.stop().setTexture('gunmanspecial', 2).setVisible(true);
    });
}

const RECOIL_JAM = {
    shots: 10,
    flashMs: 90,
    flashTint: 0xff2a2a,
    selfDamage: 0.1,
    selfLaunch: { x: 250, y: 420 },
    selfHitstunMs: 400,
    line: 'screw it',
    alarmRate: 1.7,
    swap: { shrinkMs: 220, growMs: 260, holdOffset: 40 },
    meterColor: 0xfff27a,
    jammedColor: 0xff8c3a
};

function recoilShotsLeft(attacker) {
    return attacker.recoilShotsLeft ?? RECOIL_JAM.shots;
}

function jamRecoilGun(api, scene, attacker, gun) {
    const now = scene.time.now;
    gun.clearTint();
    api.spawnExplosion(scene, { x: gun.x, y: gun.y }, 0.8);
    api.triggerScreenShake(scene, 8, 250);
    scene.sound.play('explosion');
    attacker.recoilJammed = true;
    attacker.flash();
    attacker.KBmultiplier += RECOIL_JAM.selfDamage;
    attacker.hitstunUntil = now + RECOIL_JAM.selfHitstunMs;
    const facing = attacker.lastDir.x || attacker.facingX || 1;
    api.applyKnockback(scene, attacker, -facing * RECOIL_JAM.selfLaunch.x, -RECOIL_JAM.selfLaunch.y, { noDeathRay: true });
    sayLine(scene, attacker, RECOIL_JAM.line);
}

function swapToMini(api, scene, attacker, pistol, direction, victim) {
    const facing = attacker.lastDir.x || attacker.facingX || 1;
    const hitAt = attacker.lastHitAt;
    const { shrinkMs, growMs, holdOffset } = RECOIL_JAM.swap;
    attacker.gunmanSpecialActive = true;
    attacker.isAttacking = true;
    pistol.clearTint().setRotation(0).setFlipX(facing < 0);
    let held = pistol;
    const follow = api.addSceneUpdateListener(scene, () => {
        if (!held?.active) return;
        attacker.atk.setVisible(false);
        held.setPosition(attacker.x + facing * holdOffset, attacker.y);
    });
    const finish = () => {
        follow();
        if (held?.active) held.destroy();
        attacker.gunmanSpecialActive = false;
        attacker.isAttacking = false;
        if (attacker.active && attacker.lastHitAt === hitAt) {
            let towardVictim;
            if (victim?.active && victim.x < attacker.x) {
                towardVictim = 'left';
            } else {
                towardVictim = 'right';
            }
            let miniDirection;
            if (direction === 'up' || direction === 'down') {
                miniDirection = direction;
            } else {
                miniDirection = towardVictim;
            }
            startMini(api, scene, attacker, miniDirection, scene.time.now, victim);
        }
    };
    scene.tweens.add({
        targets: pistol,
        scale: 0,
        duration: shrinkMs,
        ease: 'Back.easeIn',
        onComplete: () => {
            pistol.destroy();
            const mini = scene.add.sprite(attacker.x + facing * holdOffset, attacker.y, 'gunmanspecial', 0)
                .setFlipX(facing < 0)
                .setScale(0)
                .setDepth(attacker.atk.depth);
            scene.objs.add(mini);
            held = mini;
            scene.tweens.add({ targets: mini, scale: 1, duration: growMs, ease: 'Back.easeOut', onComplete: finish });
        }
    });
}

function recoilMeter(scene, player) {
    let duration;
    if (Number.isFinite(player.sideSpecialCooldownDuration)) {
        duration = player.sideSpecialCooldownDuration;
    } else {
        duration = 0;
    }
    const remaining = Math.max(0, player.nextSideSpecialTime - scene.time.now);
    let progress;
    if (!player.hasUsedSideSpecial || duration <= 0) {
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
    if (player.recoilJammed) {
        let textColorValue;
        if (ready) {
            textColorValue = '#ffffff';
        } else {
            textColorValue = '#bbbbbb';
        }
        return {
            progress,
            color: RECOIL_JAM.jammedColor,
            text: `${status}  MINI`,
            textColor: textColorValue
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
        color: RECOIL_JAM.meterColor,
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
    startSideSpecialCooldown(attacker, currentTime, attacker.dirSpecialCooldown);
    attacker.gunmanSpecialActive = true;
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

    const jamming = recoilShotsLeft(attacker) <= 0;
    let alarm;
    if (jamming) {
        alarm = scene.sound.add('danger', { rate: RECOIL_JAM.alarmRate });
    } else {
        alarm = null;
    }
    alarm?.play();
    const stopAlarm = () => {
        alarm?.stop();
        alarm?.destroy();
    };
    const frontAim = { x: -aim.x, y: -aim.y };
    const chargeLock = { x: facing, y: 0 };
    attacker.aimLock = chargeLock;
    attacker.canDodgeMidAttack = true;
    attacker.airDodgeScale = RECOIL.airDodgeScale;
    const end = ({ keepGun = false } = {}) => {
        removeCharge();
        stopAlarm();
        if (!keepGun && gun.active) gun.destroy();
        if (ring.active) ring.destroy();
        attacker.gunmanSpecialActive = false;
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
        if (jamming) {
            const flashOn = Math.floor((scene.time.now - startedAt) / RECOIL_JAM.flashMs) % 2 === 0;
            if (flashOn) gun.setTint(RECOIL_JAM.flashTint);
            else gun.clearTint();
        }
        attacker.atk.setVisible(false);
        attacker.attackSlowScale = RECOIL.chargeSpeedScale;
        attacker.attackSlowUntil = scene.time.now + RECOIL.speedRefreshMs;
        placeRecoilGun(gun, attacker, frontAim, facing, RECOIL.shake);
        const t = Math.min(1, (scene.time.now - startedAt) / RECOIL.chargeMs);
        ring.setPosition(attacker.x, attacker.y)
            .setRadius(RECOIL.ring.from + (RECOIL.ring.to - RECOIL.ring.from) * t)
            .setStrokeStyle(RECOIL.ring.lineWidth, RECOIL.ring.color,
                RECOIL.ring.alpha.from + (RECOIL.ring.alpha.to - RECOIL.ring.alpha.from) * t);
        if (t < 1) return;
        if (jamming) {
            placeRecoilGun(gun, attacker, frontAim, facing, 0);
            attacker.canDodgeMidAttack = false;
            attacker.airDodgeScale = 1;
            if (attacker.aimLock === chargeLock) attacker.aimLock = null;
            removeCharge();
            stopAlarm();
            ring.destroy();
            jamRecoilGun(api, scene, attacker, gun);
            swapToMini(api, scene, attacker, gun, direction, victim);
            return;
        }
        attacker.recoilShotsLeft = recoilShotsLeft(attacker) - 1;
        placeRecoilGun(gun, attacker, aim, facing, 0);
        fireRecoilBlast(api, scene, attacker, gun, aim, kind);
        end({ keepGun: true });
        turnAround(scene, attacker, aim.x || -facing);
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
        if (!platform.active || !platform.body?.enable) continue;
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
            const finalStand = stop.plank.finalStand;
            api.damagePlank(scene, stop.plank, RECOIL.damage * power);
            if (finalStand) {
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

const SHOTGUN = {
    shells: 2,
    reloadMs: 1200,
    gapMs: 250,
    range: 200,
    minDot: 0.75,
    recoil: 260,
    sound: 'shotgun',
    reloadSound: 'reload',
    hit: {
        damage: 0.08,
        hitstun: 500,
        hitstunGrowth: false,
        decelerateAfter: 300,
        resetCombo: false,
        noDeathRay: true
    },
    knockback: 750,
    lift: 300
};

function shotgun(api, scene, attacker) {
    if (attacker.hitstun || attacker.freeze || attacker.gunmanSpecialActive) return;
    const now = scene.time.now;
    if (now < (attacker.nextShotgunTime ?? 0)) return;
    if ((attacker.shotgunShells ?? SHOTGUN.shells) <= 0 && now < attacker.shotgunReloadAt) return;
    if ((attacker.shotgunShells ?? 0) <= 0) attacker.shotgunShells = SHOTGUN.shells;

    let aim;
    if (attacker.lastDir.x || attacker.lastDir.y) {
        aim = attacker.lastDir;
    } else {
        aim = { x: 1, y: 0 };
    }
    playShotAnimation(scene, attacker, attacker.atk, 0, 'shotgunfire');
    scene.sound.play(SHOTGUN.sound);
    for (const enemy of api.getEnemies(scene, attacker)) {
        if (api.isInvincible(enemy)) continue;
        const inCone = api.attackIsElligible(attacker, enemy, SHOTGUN.range, {
            ignoreCanAttack: true,
            silent: true,
            showHitbox: true,
            cone: true,
            direction: aim,
            minDot: SHOTGUN.minDot
        });
        if (!inCone) continue;
        api.landHit(scene, attacker, enemy, {
            special: true,
            ...SHOTGUN.hit,
            direction: aim,
            knockback: ({ kb, damageScale }) => {
                let yValue;
                if (aim.y === 0) {
                    yValue = api.capHorizontalLaunchY(-SHOTGUN.lift * kb);
                } else {
                    yValue = aim.y * SHOTGUN.knockback * kb * damageScale;
                }
                return {
                    x: aim.x * SHOTGUN.knockback * kb * damageScale,
                    y: yValue
                };
            }
        });
    }
    let velocityValue;
    if (aim.y > 0) {
        velocityValue = Math.min(attacker.body.velocity.y, -aim.y * SHOTGUN.recoil);
    } else {
        velocityValue = attacker.body.velocity.y;
    }
    attacker.setVelocity(
        attacker.body.velocity.x - aim.x * SHOTGUN.recoil,
        velocityValue
    );
    attacker.shotgunShells -= 1;
    attacker.nextShotgunTime = now + SHOTGUN.gapMs;
    if (attacker.shotgunShells <= 0) {
        attacker.shotgunReloadAt = now + SHOTGUN.reloadMs;
        scene.time.delayedCall(SHOTGUN.reloadMs, () => {
            if (attacker.active) scene.sound.play(SHOTGUN.reloadSound);
        });
    }
}

export default {
    demoAnimations: ['gunmanatk', 'gunmanspecial'],
    demoIdle: 'gunmanatk',
    demoAnchor: { x: 50, y: 0, facesRight: true },
    armColor: 0x383838,
    rightFacingAttackSprites: ['gunmanatk', 'gunmanspecial', 'shotgunfire'],
    textureAttackSpriteOffsets: {
        gunmanspecial: { x: 5, y: 10 },
        shotgunfire: { x: 26, y: 10 }
    },
    handleAttack: burstShot,
    chargeStyle: 'burst',
    tapChargestAttack: true,
    specialMeter: recoilMeter,
    upSpecialVariants: ['CRAZER'],
    downSpecialVariants: ['CRAZER'],
    handleDirSpecial: handleGunmanSpecial,
    handleNeutralSpecial: shotgun,
    variantNeutralSpecials: { CRAZER: shotgun },
    handleHorizantalTilt: handleShot,
    handleDownTilt: handleShot,
    handleUpTilt: handleShot
};
