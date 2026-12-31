// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { SIDE_ABILITY_POWER } from '../gameSettings.js';
import { applySkin } from '../combat/skins.js';
import { kickSquash } from '../combat/squash.js';
import { FLAT_SQUASH } from '../combat/universalMoves.js';
import { hitFreezeRemaining, isHitFrozen } from '../combat/freezeState.js';

function lightAttack(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.lightAttack(scene, attacker, victim, {
        animKey: 'slateatktilt', kb: 0.035, xMul, yMul,
        range: 150, freeze: 80, sfx: 'swosh', kbTime
    });
}

const BRACE = { healTick: 0.1, tickMs: 1000, maxFrameGapMs: 100, minMs: 1000, healFlashMs: 200, healSound: 'slateheal', minKB: 1, tint: 0x6e737c, sinkPx: 10, sound: 'rockbreak', hitDamageScale: 1 / 1.5 };
const ROCKFALL = {
    speed: 1100,
    invincibleWindowMs: 60,
    range: 60,
    hitbox: { width: 75, height: 120 },
    bounce: { x: 120, y: 650 },
    launch: { x: 80, spikeSpeedScale: 0.75, groundPush: 0.85 },
    fullFallPx: 500,
    maxFallKnockbackScale: 1.5,
    selfDamage: { perSlam: 0.15, groundSlam: 0.5 },
    shake: 6,
    sound: 'sledgewhoosh',
    hit: {
        damage: 0.04,
        plankDamage: 0,
        hitstun: 300,
        hitstunGrowth: true,
        sound: 'slatepunch',
        resetCombo: false,
        noDeathRay: true
    }
};

function isGrounded(player) {
    return player.body.blocked.down || player.body.touching.down;
}

function inHitstun(scene, player) {
    return scene.time.now < (player.hitstunUntil ?? 0);
}

function setSunk(player, sunk) {
    if (sunk === Boolean(player.braceSunk)) return;
    const frameHeight = player.frame.height;
    let shift = -BRACE.sinkPx;
    if (sunk) {
        player.setCrop(0, 0, player.frame.width, frameHeight - BRACE.sinkPx);
    } else {
        shift = BRACE.sinkPx;
        player.setCrop();
    }
    player.braceSunk = sunk;
    player.setOrigin(player.originX, player.originY + shift / frameHeight);
    player.body.setOffset(player.body.offset.x, player.body.offset.y + shift);
}

function setStone(player, stone) {
    setSunk(player, stone);
    player.weaponHiddenByMove = stone;
    if (stone) {
        player.setTint(BRACE.tint);
        player.atk?.setTint(BRACE.tint);
        return;
    }
    if (player.heatTinted) return;
    player.clearTint();
    player.atk?.clearTint();
}

function startBrace(scene, player) {
    player.bracing = true;
    player.inputLocked = true;
    player.inputLockReleasableAt = scene.time.now + BRACE.minMs;
    player.releaseInputLock = () => stopBrace(player);
    player.braceKB = player.KBmultiplier;
    player.nextBraceHealAt = scene.time.now + BRACE.tickMs;
    player.braceSeenAt = scene.time.now;
    player.setVelocityX(0);
    setStone(player, true);
    scene.sound.play(BRACE.sound);
}

function keepRockfallInvincible(scene, player) {
    player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, scene.time.now + ROCKFALL.invincibleWindowMs);
}

function startRockfall(scene, player) {
    player.rockfalling = true;
    player.inputLocked = true;
    player.inputLockReleasableAt = Infinity;
    player.releaseInputLock = null;
    player.rockfallHits = new Set();
    player.rockfallStartY = player.y;
    player.rockfallPaid = false;
    keepRockfallInvincible(scene, player);
    player.setVelocity(0, ROCKFALL.speed);
    setStone(player, true);
    scene.sound.play(ROCKFALL.sound);
}

function stopBrace(player) {
    if (!player.bracing && !player.rockfalling) return;
    player.bracing = false;
    player.rockfalling = false;
    player.inputLocked = false;
    player.inputLockReleasableAt = Infinity;
    player.releaseInputLock = null;
    setStone(player, false);
}

function brace(api, scene, player) {
    if (player.rockfalling) {
        stopBrace(player);
        return;
    }
    if (player.bracing) {
        if (scene.time.now >= player.inputLockReleasableAt) stopBrace(player);
        return;
    }
    if (player.hitstun || player.freeze || player.isAttacking) return;
    if (isGrounded(player)) startBrace(scene, player);
    else startRockfall(scene, player);
}

function rockfallHitbox(player) {
    const halfWidth = ROCKFALL.hitbox.width / 2;
    const top = player.body.top;
    const bottom = top + ROCKFALL.hitbox.height;
    return [
        { x: player.x - halfWidth, y: top },
        { x: player.x + halfWidth, y: top },
        { x: player.x + halfWidth, y: bottom },
        { x: player.x - halfWidth, y: bottom }
    ];
}

function updateRockfall(api, scene, player) {
    if (inHitstun(scene, player) || !player.active || player.respawnFalling) {
        stopBrace(player);
        return;
    }
    keepRockfallInvincible(scene, player);
    for (const enemy of api.getEnemies(scene, player)) {
        if (player.rockfallHits.has(enemy) || api.isInvincible(enemy)) continue;
        const below = api.attackIsElligible(player, enemy, ROCKFALL.range, {
            ignoreCanAttack: true,
            silent: true,
            showHitbox: true,
            solidPlatforms: true,
            shape: [rockfallHitbox(player)]
        });
        if (!below) continue;
        player.rockfallHits.add(enemy);
        const side = Math.sign(enemy.x - player.x) || player.facingX || 1;
        const fallPower = Math.min(1, Math.max(0, (player.y - player.rockfallStartY) / ROCKFALL.fullFallPx));
        const fallScale = 1 + (ROCKFALL.maxFallKnockbackScale - 1) * fallPower;
        const landed = api.landHit(scene, player, enemy, {
            ability: true,
            ...ROCKFALL.hit,
            direction: { x: 0, y: 1 },
            landPush: { side, ratio: ROCKFALL.launch.groundPush },
            knockback: ({ kb, damageScale, grounded }) => {
                const spike = ROCKFALL.speed * ROCKFALL.launch.spikeSpeedScale * kb * damageScale * fallScale;
                if (grounded) return { x: side * spike * ROCKFALL.launch.groundPush, y: 0 };
                return { x: side * ROCKFALL.launch.x * kb * damageScale * fallScale, y: spike };
            }
        });
        if (landed && !player.rockfallPaid) {
            player.rockfallPaid = true;
            player.rockfallStack = (player.rockfallStack ?? 0) + 1;
            player.KBmultiplier += ROCKFALL.selfDamage.perSlam * player.rockfallStack * fallPower;
        }
        if (landed) {
            stopBrace(player);
            player.setVelocity(-side * ROCKFALL.bounce.x, -ROCKFALL.bounce.y);
            api.triggerScreenShake(scene, ROCKFALL.shake, 200);
            return;
        }
    }
    if (isGrounded(player)) {
        if (player.rockfallStack > 0) player.KBmultiplier += ROCKFALL.selfDamage.groundSlam;
        player.rockfallStack = 0;
        player.rockfalling = false;
        api.spawnDirtBurst(scene, player.x, player.body.bottom, 14);
        api.spawnGroundImpact(scene, player, 0, -1);
        api.triggerScreenShake(scene, ROCKFALL.shake, 200);
        startBrace(scene, player);
        return;
    }
    player.setVelocity(0, Math.max(player.body.velocity.y, ROCKFALL.speed));
}

function updateBrace(api, scene, player) {
    if (player.rockfalling) {
        updateRockfall(api, scene, player);
        return;
    }
    if (isGrounded(player)) player.rockfallStack = 0;
    if (!player.bracing) return;
    if (inHitstun(scene, player)) {
        const taken = player.KBmultiplier - player.braceKB;
        if (taken > 0) player.KBmultiplier -= taken * (1 - BRACE.hitDamageScale);
        stopBrace(player);
        return;
    }
    if (!player.active || player.respawnFalling || !isGrounded(player)) {
        stopBrace(player);
        return;
    }
    player.setVelocityX(0);
    const now = scene.time.now;
    const gap = now - (player.braceSeenAt ?? now);
    player.braceSeenAt = now;
    if (gap > BRACE.maxFrameGapMs) {
        player.nextBraceHealAt += gap;
        player.inputLockReleasableAt += gap;
    }
    if (now >= player.nextBraceHealAt) {
        player.nextBraceHealAt = Math.max(player.nextBraceHealAt + BRACE.tickMs, now + BRACE.tickMs / 2);
        if (player.KBmultiplier > BRACE.minKB) {
            player.KBmultiplier = Math.max(BRACE.minKB, player.KBmultiplier - BRACE.healTick);
            api.spawnHealFlash(scene, player, BRACE.healFlashMs);
            scene.sound.play(BRACE.healSound);
        }
    }
    player.braceKB = player.KBmultiplier;
}

const PLUNGE_FRAMES = { bladeOut: 15, bladeIn: 33 };
const PLUNGE_BLADE_SPEED_BOOST = 1.5;
const PLUNGE_ARM_OFFSET = 38;
const PLUNGE_BLADE_HIT = {
    range: 150,
    damage: 0.075,
    plankDamage: 0.08,
    hitstun: 450,
    hitFreeze: 50,
    sound: 'plunge',
    knockback: { x: 550, y: 400 },
    decelerateAfter: 600
};

const PLUNGE_DASH = { speed: 800, ms: 196, angle: Math.PI / 4, endSlowdown: 3, armOffset: 38, minDot: 0.3 };

function facingOf(player) {
    return player.lastDir.x || player.facingX || 1;
}

function tryPlungeDash(api, scene, player, target, direction, currentTime) {
    if (player.isPlunging || player.isPlungeDashing || player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);

    const dirX = facingOf(player);
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const aim = { x: dirX * Math.cos(PLUNGE_DASH.angle), y: dirY * Math.sin(PLUNGE_DASH.angle) };
    const sequence = (player.attackSequence ?? 0) + 1;
    player.attackSequence = sequence;
    player.isPlungeDashing = true;
    player.isUsingSideAbility = true;
    player.straightDash = true;
    player.isAttacking = true;
    player.afterimage = true;
    api.startDashTrail(player, PLUNGE_DASH.ms);
    player.lastDir = { x: dirX, y: 0 };
    player.body.setAllowGravity(false);
    player.atk.stop();
    player.atk.setVisible(false);

    const arm = scene.add.sprite(player.x, player.y, 'slateplunge', 15)
        .setFlipX(dirX < 0)
        .setAngle(dirX * dirY * PLUNGE_DASH.angle * 180 / Math.PI);
    applySkin(arm, player.skin);
    if (player.heated) arm.setTint(player.tintTopLeft);
    scene.objs.add(arm);
    arm.play('slateplungedash');

    let tried = false;
    let landed = false;
    const update = () => {
        if (finished) return;
        if (!player.active || player.hitstun) {
            finish();
            return;
        }
        player.setVelocity(aim.x * PLUNGE_DASH.speed, aim.y * PLUNGE_DASH.speed);
        arm.setPosition(player.x + aim.x * PLUNGE_DASH.armOffset, player.y + aim.y * PLUNGE_DASH.armOffset);
        player.atk.setVisible(false);
        if (tried) return;
        const bypass = { ignoreCanAttack: true, allowTargetBelow: true, direction: aim, minDot: PLUNGE_DASH.minDot };
        const foe = api.getEnemies(scene, player).find(enemy =>
            api.attackIsElligible(player, enemy, PLUNGE_BLADE_HIT.range, { ...bypass, silent: true, showHitbox: true }));
        if (!foe) return;
        tried = true;
        landed = api.strike(scene, player, foe, { ability: true, ...PLUNGE_BLADE_HIT, bypass, direction: aim, singleTarget: true });
        if (landed) {
            markPlunged(scene, foe);
            api.clearQueuedStunTimers(scene, player, foe);
        }
    };
    const removeUpdate = api.addSceneUpdateListener(scene, update);

    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        removeUpdate();
        player.body.setAllowGravity(true);
        player.isPlungeDashing = false;
        player.straightDash = false;
        player.isUsingSideAbility = false;
        player.afterimage = false;
        if (player.attackSequence === sequence) player.isAttacking = false;
        if (!player.hitstun) {
            player.setVelocity(player.body.velocity.x / PLUNGE_DASH.endSlowdown, player.body.velocity.y / PLUNGE_DASH.endSlowdown);
            if (player.body.velocity.y < 0) player.setVelocityY(player.body.velocity.y / 2);
        }
        if (!landed) {
            player.combo = 0;
            scene.sound.play('miss');
        }
        if (arm.active) arm.destroy();
    };
    scene.time.delayedCall(PLUNGE_DASH.ms, finish);
}

const SLIDE_UP_REACH = 50;
const SLIDE_BLOCKED = { speedX: 450, speedY: 250, pushMs: 250 };

function bounceOffBlock(scene, player, dirX) {
    const now = scene.time.now;
    if ((player.hitstunUntil ?? 0) > now) return;
    player.freezeUntil = now - 1;
    player.setVelocity(-dirX * SLIDE_BLOCKED.speedX, -SLIDE_BLOCKED.speedY);
    player.blockPushUntil = now + SLIDE_BLOCKED.pushMs;
    player.willDecelerate = true;
}

function plungeHit(api, scene, attacker, target, dirX, spec) {
    const bypass = { ignoreCanAttack: true, direction: { x: dirX, y: 0 }, verticalReach: { up: SLIDE_UP_REACH, down: Infinity } };
    if (!api.attackIsElligible(attacker, target, spec.range, { ...bypass, silent: true, showHitbox: true })) return null;
    return api.strike(scene, attacker, target, { ability: true, power: SIDE_ABILITY_POWER, ...spec, bypass, direction: bypass.direction });
}

const PLUNGED_MS = 2500 / 1.5 + 1000;

function markPlunged(scene, target) {
    target.plunged = true;
    target.plungeEvent?.remove(false);
    target.plungeEvent = scene.time.delayedCall(PLUNGED_MS, () => {
        target.plunged = false;
        target.plungeEvent = null;
    });
}

const GROUND_SLIDE = {
    squash: { beforeRockMs: 80, unsquashMs: 400 },
    rock: { firstDegrees: 20, keep: 0.6, firstMs: 180, faster: 0.8, snapBelowDegrees: 1 },
    speedScale: 2,
    accelMs: 90,
    durationScale: 0.5,
    skewer: {
        startFrame: 12,
        carryDistance: 80,
        holdMs: 150,
        hit: {
            damage: 0.07,
            plankDamage: 0.08,
            hitstun: 300,
            hitstunGrowth: false,
            hitFreeze: 50,
            sound: 'plunge',
            noDeathRay: true,
            resetCombo: false
        }
    }
};

function carrySkewered(scene, player, foe, dirX) {
    foe.body.setAllowGravity(false);
    foe.setVelocity(0, 0);
    foe.setPosition(player.x + dirX * GROUND_SLIDE.skewer.carryDistance, player.y);
    foe.hitstunUntil = Math.max(foe.hitstunUntil ?? 0, scene.time.now + GROUND_SLIDE.skewer.holdMs);
    foe.willDecelerate = false;
    foe.crashImmuneUntil = scene.time.now + GROUND_SLIDE.skewer.holdMs;
    player.crashImmuneUntil = scene.time.now + GROUND_SLIDE.skewer.holdMs;
}

function dropSkewered(foe) {
    if (foe?.body) foe.body.setAllowGravity(true);
}

function groundSlideRocks(dirX) {
    const { firstDegrees, keep, firstMs, faster, snapBelowDegrees } = GROUND_SLIDE.rock;
    const rocks = [];
    let degrees = firstDegrees;
    let ms = firstMs;
    let side = -dirX;
    while (degrees >= snapBelowDegrees) {
        rocks.push({ degrees, side, ms });
        degrees *= keep;
        ms *= faster;
        side = -side;
    }
    return rocks;
}

function groundSlideTilt(rocks, elapsed) {
    let start = 0;
    for (const rock of rocks) {
        if (elapsed < start + rock.ms) {
            const progress = (elapsed - start) / rock.ms;
            return rock.side * Phaser.Math.DegToRad(rock.degrees) * 4 * progress * (1 - progress);
        }
        start += rock.ms;
    }
    return 0;
}

function groundSlideWindup(api, scene, player, dirX, onDone) {
    const startedAt = scene.time.now;
    const { beforeRockMs, unsquashMs } = GROUND_SLIDE.squash;
    const rocks = groundSlideRocks(dirX);
    const totalMs = beforeRockMs + rocks.reduce((sum, rock) => sum + rock.ms, 0);
    const sequence = player.attackSequence;
    const squash = { startedAt, height: FLAT_SQUASH.height, width: FLAT_SQUASH.width, holdMs: totalMs, easeMs: unsquashMs };
    player.flatSquash = squash;
    player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, startedAt + totalMs);
    player.uninterruptible = true;
    player.straightDash = true;
    player.slideWindup = true;
    let ended = false;
    const end = completed => {
        if (ended) return;
        ended = true;
        scene.events.off('postupdate', update);
        scene.events.off('shutdown', abort);
        player.rockTilt = 0;
        player.uninterruptible = false;
        player.straightDash = false;
        player.slideWindup = false;
        if (completed) {
            onDone();
            return;
        }
        player.isPlunging = false;
        if (player.attackSequence === sequence) player.isAttacking = false;
        if (player.flatSquash === squash) player.flatSquash = { ...squash, startedAt: scene.time.now, holdMs: 0 };
    };
    const abort = () => end(false);
    const update = () => {
        if (!player.active || player.eliminated || player.attackSequence !== sequence) {
            abort();
            return;
        }
        const elapsed = scene.time.now - startedAt;
        player.setVelocityX(0);
        player.atk.setVisible(false);
        if (elapsed >= totalMs) {
            end(true);
            return;
        }
        player.rockTilt = 0;
        if (elapsed >= beforeRockMs) player.rockTilt = groundSlideTilt(rocks, elapsed - beforeRockMs);
    };
    scene.events.on('postupdate', update);
    scene.events.once('shutdown', abort);
}

function plungeSpeed(api, player) {
    let boost;
    if (player.plungeBladeOut) {
        boost = PLUNGE_BLADE_SPEED_BOOST;
    } else {
        boost = 1;
    }
    return player.baseMovementSpeed * (1 + player.playerSpeedScaling) * boost *
        api.getHeatStat(player, 'speedScale') * api.getHeatStat(player, 'slideScale');
}

function updatePlungeMovement(api, scene, player) {
    if (!player.isPlunging || player.hitstun || player.freeze || !player.horizontalMovementActive) return;
    player.movementSpeed = plungeSpeed(api, player);
}

function tryPlunge(api, scene, player, target, direction, currentTime) {
    const dtapDelay = 250;
    const pullCD = player.dirAbilityCooldown;

    if (player.isPlunging || player.isPlungeDashing || player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideAbilityTime) return;

    if (
        currentTime - player.lastTap[direction] >= dtapDelay &&
        !player.isBot
    ) {
        player.lastTap[direction] = currentTime;
        return;
    }

    api.startSideAbilityCooldown(player, currentTime, pullCD);
    player.attackBypassesHitstun = false;
    player.isAttacking = true;
    player.attackSequence = (player.attackSequence ?? 0) + 1;

    let dirX;
    if (direction === 'left') {
        dirX = -1;
    } else {
        dirX = 1;
    }
    player.lastTap[direction] = currentTime;
    player.atk.stop();
    player.atk.setVisible(false);
    if (isGrounded(player)) {
        player.isPlunging = true;
        groundSlideWindup(api, scene, player, dirX, () => startSlide(api, scene, player, target, dirX, true));
        return;
    }
    startSlide(api, scene, player, target, dirX, false);
}

function startSlide(api, scene, player, target, dirX, fromGround) {
    const arm = scene.physics.add.sprite(player.x + dirX * PLUNGE_ARM_OFFSET, player.y, 'slateplunge');
    arm.body.setAllowGravity(false);
    arm.setFrame(0);
    arm.setFlipX(dirX < 0);
    applySkin(arm, player.skin);
    if (player.heated) arm.setTint(player.tintTopLeft);
    scene.objs.add(arm);

    player.atk.stop();
    player.atk.setVisible(false);

    let bladeHit = PLUNGE_BLADE_HIT;
    let hitStartFrame = PLUNGE_FRAMES.bladeOut;
    if (fromGround) {
        bladeHit = { range: PLUNGE_BLADE_HIT.range, ...GROUND_SLIDE.skewer.hit, power: 1 };
        hitStartFrame = GROUND_SLIDE.skewer.startFrame;
    }
    let skewered = null;
    const releaseSkewered = () => {
        const foe = skewered;
        skewered = null;
        dropSkewered(foe);
        if (!foe?.active || player.hitstun) return;
        api.landHit(scene, player, foe, { ability: true, ...PLUNGE_BLADE_HIT, power: SIDE_ABILITY_POWER, direction: { x: dirX, y: 0 } });
        markPlunged(scene, foe);
        api.clearQueuedStunTimers(scene, player, foe);
    };
    const hits = { blade: false };
    const tried = { blade: false };
    const tryHit = (key, spec) => {
        if (tried[key]) return false;
        const blockedBefore = target.lastBlockedHitAt;
        const result = plungeHit(api, scene, player, target, dirX, spec);
        if (result === null) return false;
        tried[key] = true;
        hits[key] = result;
        if (!result && target.lastBlockedHitAt !== blockedBefore) {
            finishPlunge();
            bounceOffBlock(scene, player, dirX);
        }
        return result;
    };
    let missPlayed = false;

    const plungeUpdate = () => {
        if (!arm.active || !arm.anims) {
            finishPlunge();
            return;
        }
        arm.setPosition(player.x + dirX * PLUNGE_ARM_OFFSET, player.y + (player.squash?.visual?.offsetY ?? 0));
        player.atk.setVisible(false);
        const frame = arm.anims.currentFrame?.index - 1;
        if (!(frame >= 0)) return;

        player.plungeBladeOut = frame >= PLUNGE_FRAMES.bladeOut && frame < PLUNGE_FRAMES.bladeIn;
        const bladeHits = frame >= hitStartFrame && frame < PLUNGE_FRAMES.bladeIn;

        if (skewered) {
            if (bladeHits && !player.hitstun && skewered.active) {
                carrySkewered(scene, player, skewered, dirX);
            } else {
                releaseSkewered();
            }
        }

        if (frame < hitStartFrame) return;
        if (bladeHits) {
            if (tryHit('blade', bladeHit)) {
                if (fromGround) {
                    skewered = target;
                    carrySkewered(scene, player, target, dirX);
                } else {
                    markPlunged(scene, target);
                }
                api.clearQueuedStunTimers(scene, player, target);
            }
        } else {
            if (!hits.blade && !missPlayed) {
                missPlayed = true;
                player.combo = 0;
                scene.sound.play('miss');
            }
        }
    };

    const removePlungeUpdate = api.addSceneUpdateListener(scene, plungeUpdate);
    const slideStartedAt = scene.time.now;
    const zoom = () => {
        const ramp = Phaser.Math.Easing.Quadratic.In(Math.min(1, (scene.time.now - slideStartedAt) / GROUND_SLIDE.accelMs));
        player.setVelocityX(dirX * plungeSpeed(api, player) * GROUND_SLIDE.speedScale * ramp);
        player.crashImmuneUntil = scene.time.now + GROUND_SLIDE.skewer.holdMs;
    };
    if (fromGround) scene.events.on('postupdate', zoom);

    arm.play('slateplunge');
    if (fromGround) arm.anims.timeScale = 1 / GROUND_SLIDE.durationScale;
    player.afterimage = true;
    player.isPlunging = true;
    player.plungeBladeOut = false;

    let finished = false;
    const finishPlunge = () => {
        if (finished) return;
        finished = true;
        removePlungeUpdate();
        dropSkewered(skewered);
        skewered = null;
        scene.events.off('postupdate', zoom);
        scene.events.off('shutdown', finishPlunge);
        player.afterimage = false;
        player.isPlunging = false;
        player.plungeBladeOut = false;
        player.isAttacking = false;
        player.attackBypassesHitstun = false;
        api.hideAttackSprite(player);
        if (arm.active) arm.destroy();
    };
    arm.once('animationcomplete-slateplunge', finishPlunge);
    scene.events.once('shutdown', finishPlunge);
}

const unlessPlunging = handler => (api, scene, attacker, ...args) => {
    if (attacker.isPlunging || attacker.isPlungeDashing) return;
    return handler(api, scene, attacker, ...args);
};

const SAND_SLASH = {
    downAnim: 'sandslashdown',
    upAnim: 'sandslashup',
    stoneDownAnim: 'sandstonedown',
    stoneUpAnim: 'sandstoneup',
    comboLength: 3,
    spriteScale: 1.25,
    frameHeight: 125,
    spriteRaise: 20,
    hitboxBuffer: 10
};

function sandSlashReach() {
    const halfHeight = SAND_SLASH.frameHeight * SAND_SLASH.spriteScale / 2;
    return SAND_SLASH.spriteRaise + halfHeight + SAND_SLASH.hitboxBuffer;
}

function sandAerials() {
    const reach = sandSlashReach();
    const wide = { hitbox: { width: 2 * reach } };
    return { neutral: { range: reach }, forward: wide, back: wide, up: wide };
}

function sandSlashHit() {
    const halfHeight = SAND_SLASH.frameHeight * SAND_SLASH.spriteScale / 2;
    const up = SAND_SLASH.spriteRaise + halfHeight + SAND_SLASH.hitboxBuffer;
    const down = halfHeight - SAND_SLASH.spriteRaise + SAND_SLASH.hitboxBuffer;
    return { bypass: { verticalReach: { up, down }, hitbox: { width: 2 * Math.max(up, down) } } };
}

const SAND_LIGHT_SLASH_SOUND = { key: 'slash', rate: { min: 1.25, max: 1.5 }, volume: 0.5 };

const GLASS_FIST_CHARGE_FRAMES = 7;

const GLASS_FIST = {
    anim: 'glassfist',
    missAnim: 'glassfistmiss',
    shatterAnim: 'glassfistshatter',
    frameSize: 125,
    crackFrame: 9,
    fistBox: { x: 65, y: 29, width: 57, height: 39 },
    lifetimeMs: 3000,
    fadeMs: 500,
    hit: {
        damage: 0.10,
        hitFreeze: 200,
        sound: 'glasspunch',
        knockback: { x: 600, y: 250, onDown: 'popUp' }
    },
    selfHit: {
        damage: 0.05,
        hitstunGrowth: false,
        unblockable: true
    },
    selfKnockbackShare: 1 / 3,
    selfHitstunShare: 1 / 2,
    selfExtraStunMs: 400
};

function spawnGlassFist(api, scene, attacker, landed, startFrame) {
    api.positionAttackSprite(attacker, GLASS_FIST.anim);
    const atk = attacker.atk;
    const fist = scene.add.sprite(atk.x, atk.y, 'glassfist', 0)
        .setScale(atk.scaleX)
        .setFlipX(atk.flipX)
        .setAngle(atk.angle)
        .setDepth(atk.depth);
    atk.setVisible(false);
    api.applySkin(fist, attacker.skin);
    scene.objs.add(fist);

    const firstOffset = api.getAttackSpriteOffset(attacker, SAND_SLASH.upAnim);
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const base = { x: atk.x - firstOffset.x + facing * api.chargeReachX(attacker), y: atk.y - firstOffset.y };
    const poses = {
        [SAND_SLASH.upAnim]: { scale: SAND_SLASH.spriteScale, offset: firstOffset },
        [GLASS_FIST.anim]: { scale: 1, offset: api.getAttackSpriteOffset(attacker, GLASS_FIST.anim) }
    };
    let dropped = false;
    const applyPose = frame => {
        const pose = poses[frame.textureKey];
        if (!pose) return;
        fist.setScale(pose.scale);
        if (!dropped) fist.setPosition(base.x + pose.offset.x, base.y + pose.offset.y);
    };
    fist.on('animationupdate', (_animation, frame) => applyPose(frame));
    const playFrom = key => {
        fist.play({ key, startFrame: startFrame });
        applyPose(fist.anims.currentFrame);
    };

    if (landed) {
        playFrom(GLASS_FIST.anim);
        fist.once(`animationcomplete-${GLASS_FIST.anim}`, () => {
            scene.tweens.add({ targets: fist, alpha: 0, duration: GLASS_FIST.fadeMs, onComplete: () => fist.destroy() });
        });
        return fist;
    }

    scene.physics.add.existing(fist);
    const box = GLASS_FIST.fistBox;
    let offsetX = box.x;
    if (fist.flipX) offsetX = GLASS_FIST.frameSize - box.x - box.width;
    fist.body.setSize(box.width, box.height).setOffset(offsetX, box.y);
    fist.body.setAllowGravity(false);

    let collider = null;
    const stopColliding = () => {
        collider?.destroy();
        collider = null;
    };
    const remove = () => {
        if (!fist.active) return;
        stopColliding();
        expire.remove(false);
        scene.events.off('shutdown', remove);
        fist.destroy();
    };
    const shatter = () => {
        stopColliding();
        fist.body.setAllowGravity(false);
        fist.body.setVelocity(0, 0);
        fist.play(GLASS_FIST.shatterAnim);
        scene.sound.play(GLASS_FIST.hit.sound);
        fist.once(`animationcomplete-${GLASS_FIST.shatterAnim}`, () => {
            scene.tweens.add({ targets: fist, alpha: 0, duration: GLASS_FIST.fadeMs, onComplete: remove });
        });
    };
    const expire = scene.time.delayedCall(GLASS_FIST.lifetimeMs, remove);
    scene.events.once('shutdown', remove);
    collider = scene.physics.add.collider(fist, api.getMapPlatforms(scene), shatter, () => fist.body.allowGravity);

    playFrom(GLASS_FIST.missAnim);
    fist.once(`animationcomplete-${GLASS_FIST.missAnim}`, () => {
        dropped = true;
        fist.body.setAllowGravity(true);
    });
    return fist;
}

function glassFist(api, scene, attacker, victim) {
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const animation = scene.anims.get(GLASS_FIST.anim);
    const frameMs = 1000 / animation.frameRate;
    const crackIndex = animation.frames.findIndex(frame =>
        frame.textureKey === GLASS_FIST.anim && String(frame.textureFrame) === String(GLASS_FIST.crackFrame));
    const startFrame = api.chargeFrameIndex(attacker);
    const crackDelay = (crackIndex - startFrame) * frameMs;
    const fullCharge = startFrame >= GLASS_FIST_CHARGE_FRAMES;
    let slashDamage = api.STANDARD_HITS.jab.damage;
    if (fullCharge) slashDamage = 0;
    const aim = { x: attacker.lastDir.x, y: attacker.lastDir.y };
    let knockbackY = GLASS_FIST.hit.knockback.y;
    if (aim.y !== 0) knockbackY = GLASS_FIST.hit.knockback.x;
    const caught = [];
    let slashSound = null;
    if (!fullCharge) {
        slashSound = scene.sound.add(SAND_LIGHT_SLASH_SOUND.key, {
            rate: Phaser.Math.FloatBetween(SAND_LIGHT_SLASH_SOUND.rate.min, SAND_LIGHT_SLASH_SOUND.rate.max),
            volume: SAND_LIGHT_SLASH_SOUND.volume
        });
        slashSound.once('complete', () => slashSound.destroy());
        slashSound.play();
    }
    const hit = api.strike(scene, attacker, victim, {
        ...api.STANDARD_HITS.jab,
        ...sandSlashHit(),
        stun: null,
        knockback: null,
        hitstun: crackDelay,
        comboHit: true,
        resetCombo: false,
        sound: null,
        damage: slashDamage,
        chargeFreeze: !fullCharge,
        onHit: (hitScene, target) => {
            api.applyStun(hitScene, target, crackDelay);
            caught.push(target);
        }
    });
    const fist = spawnGlassFist(api, scene, attacker, hit, startFrame);
    const breaksOwnWalls = fullCharge || !api.isChargedAttack(attacker);
    const punchFrame = GLASS_FIST.crackFrame - 1;
    const onPunch = (_animation, frame) => {
        if (frame.textureKey !== GLASS_FIST.anim || String(frame.textureFrame) !== String(punchFrame)) return;
        fist.off('animationupdate', onPunch);
        const box = GLASS_FIST.fistBox;
        let left = fist.x - GLASS_FIST.frameSize / 2 + box.x;
        if (fist.flipX) left = fist.x + GLASS_FIST.frameSize / 2 - box.x - box.width;
        const bounds = new Phaser.Geom.Rectangle(left, fist.y - GLASS_FIST.frameSize / 2 + box.y, box.width, box.height);
        api.damagePlanksInBounds(attacker, bounds, api.STANDARD_HITS.finisher.plankDamage * api.getAttackDamageScale(attacker), { breaksOwnWalls });
    };
    fist.on('animationupdate', onPunch);
    if (hit) {
        const finisher = api.STANDARD_HITS.finisher;
        const knockDelay = GLASS_FIST.hit.hitFreeze + frameMs;
        const crack = () => {
            if (slashSound?.isPlaying) {
                slashSound.stop();
                slashSound.destroy();
            }
            scene.time.delayedCall(knockDelay, () => scene.sound.play(GLASS_FIST.hit.sound));
            const felt = { x: 0, y: 0, hitstun: 0 };
            const feel = (_target, launch, hitstun) => {
                if (launch) {
                    felt.x = Math.max(felt.x, Math.abs(launch.x));
                    felt.y = Math.max(felt.y, Math.abs(launch.y));
                }
                felt.hitstun = Math.max(felt.hitstun, hitstun - knockDelay);
            };
            for (const target of caught) {
                if (!target.active) continue;
                api.landHit(scene, attacker, target, {
                    ...finisher,
                    ...GLASS_FIST.hit,
                    noPerfectBlock: true,
                    sound: null,
                    hitstun: finisher.hitstun + knockDelay,
                    decelerateAfter: finisher.decelerateAfter + knockDelay,
                    direction: aim,
                    knockback: { ...GLASS_FIST.hit.knockback, y: knockbackY, delay: knockDelay },
                    onLaunch: feel,
                    onHit: (hitScene, struck) => api.applyStun(hitScene, struck, knockDelay)
                });
            }
            const selfHitstun = felt.hitstun * GLASS_FIST.selfHitstunShare;
            api.landHit(scene, attacker, attacker, {
                ...GLASS_FIST.selfHit,
                hitstun: selfHitstun + knockDelay,
                knockback: {
                    x: felt.x * GLASS_FIST.selfKnockbackShare,
                    y: felt.y,
                    lift: -1,
                    growth: false,
                    scaleWithDamage: false,
                    delay: knockDelay
                },
                direction: { x: -facing, y: 0 }
            });
            api.applyStun(scene, attacker, knockDelay + selfHitstun + GLASS_FIST.selfExtraStunMs);
        };
        const onFrame = (_animation, frame) => {
            if (frame.textureKey !== GLASS_FIST.anim || String(frame.textureFrame) !== String(GLASS_FIST.crackFrame)) return;
            fist.off('animationupdate', onFrame);
            crack();
        };
        fist.on('animationupdate', onFrame);
    } else {
        attacker.combo = 0;
    }
    api.clearQueuedStunTimers(scene, attacker, victim);
    const lockMs = (animation.frames.length - startFrame) * frameMs;
    attacker.attackLockedUntil = Math.max(attacker.attackLockedUntil ?? 0, scene.time.now + lockMs);
    api.recoverAfterAttack(scene, attacker, { recovery: lockMs, hideAfter: null });
}

const SANDSTONE_STRIKE = { orbitDegrees: 30, localDegrees: 40 };

function sandstoneStrikePose(attacker) {
    if (attacker.atkPose?.sequence !== attacker.attackSequence) return;
    if (attacker.chargeCrash || typeof attacker.atkAngleOverride === 'number') return;
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const sequence = attacker.attackSequence;
    const strike = { sequence, angle: -facing * SANDSTONE_STRIKE.orbitDegrees, local: -facing * SANDSTONE_STRIKE.localDegrees };
    strike.applied = strike.angle + strike.local;
    attacker.chargeCrash = strike;
    attacker.atkAngleOverride = strike.applied;
    attacker.atk.setAngle(strike.applied);
    const release = () => {
        attacker.atk.off('animationstart', release);
        attacker.atk.off(`animationcomplete-${SAND_SLASH.stoneDownAnim}`, release);
        if (attacker.chargeCrash === strike) attacker.chargeCrash = null;
        if (attacker.atkAngleOverride === strike.applied) attacker.atkAngleOverride = null;
    };
    attacker.atk.once('animationstart', release);
    attacker.atk.once(`animationcomplete-${SAND_SLASH.stoneDownAnim}`, release);
}

function sandAttack(api, scene, attacker, victim) {
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun) return;
    let animKey;
    if (attacker.combo === 1) {
        animKey = SAND_SLASH.upAnim;
    } else {
        animKey = SAND_SLASH.downAnim;
    }
    const grounded = attacker.body.blocked.down || attacker.body.touching.down;
    if (api.isChargedAttack(attacker) && grounded && !api.aimsDown(attacker)) {
        api.spendChargeAsMove(attacker);
        glassFist(api, scene, attacker, victim);
        return;
    }
    if (api.tryAerial(scene, attacker, victim, SAND_SLASH.stoneDownAnim)) {
        if (attacker.atk.anims.currentAnim?.key === SAND_SLASH.stoneDownAnim && attacker.lastDir.y === 0) sandstoneStrikePose(attacker);
        return;
    }
    if (attacker.combo >= SAND_SLASH.comboLength - 1) {
        glassFist(api, scene, attacker, victim);
    } else if (api.aimsDown(attacker)) {
        api.spikeAttack(scene, attacker, victim, SAND_SLASH.stoneDownAnim);
    } else if (api.wantsPush(attacker)) {
        api.pushAttack(scene, attacker, victim, SAND_SLASH.stoneDownAnim, sandSlashHit());
        sandstoneStrikePose(attacker);
    } else {
        api.attack(scene, attacker, victim, animKey, sandSlashHit());
    }
    attacker.nextAttackTime = scene.time.now + api.getAttackCooldown(attacker);
}

const DUST_TOP_DEVIL = {
    texture: 'sandstonespin',
    hits: 10,
    firstHitMs: 60,
    hitEveryMs: 45,
    endAfterLastHitMs: 45,
    holdMs: 120,
    flipEveryMs: 35,
    riseHeight: 60,
    riseEase: 'Quad.easeOut',
    range: 75,
    extraSideReach: 40,
    sound: { key: 'twirl', seek: 0.2, rate: 3, volume: 0.8 },
    hitSound: SAND_LIGHT_SLASH_SOUND,
    carry: {
        damage: 0.015,
        plankDamage: 0.015,
        hitstun: 200,
        hitstunGrowth: false,
        noDeathRay: true,
        resetCombo: false
    },
    launch: {
        damage: 0.03,
        plankDamage: 0.03,
        hitstun: 450,
        hitstunGrowth: false,
        hitFreeze: 90,
        decelerateAfter: 450,
        knockback: { x: 700, y: 250, lift: -1, growth: false, scaleWithDamage: false },
        resetCombo: false
    },
    slow: { scale: 0.6, ms: 2500 }
};

function tryDustTopDevil(api, scene, player, victim, currentTime) {
    if (player.hitstun || player.freeze || player.dustTopSpinning) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const spin = DUST_TOP_DEVIL;
    const facing = player.lastDir.x || player.facingX || 1;
    const lastHitMs = spin.firstHitMs + spin.hitEveryMs * (spin.hits - 1);
    const riseMs = lastHitMs + spin.endAfterLastHitMs;
    const riseEase = Phaser.Tweens.Builders.GetEaseFunction(spin.riseEase);
    const startY = player.y;
    const startedAt = scene.time.now;
    const sequence = (player.dustTopSequence ?? 0) + 1;
    const bodyTexture = player.texture.key;
    const carried = new Map();

    player.dustTopSequence = sequence;
    player.dustTopSpinning = true;
    player.isUsingSideAbility = true;
    player.hasHitSideAbility = true;
    player.canAttack = false;
    player.lastDir = { x: facing, y: 0 };
    player.aimLock = { x: facing, y: 0 };
    player.body.setAllowGravity(false);
    player.atk.stop();
    player.atk.setVisible(false);
    player.setTexture(spin.texture);
    const whirr = scene.sound.add(spin.sound.key);
    whirr.play({ seek: spin.sound.seek, rate: spin.sound.rate, volume: spin.sound.volume });

    const stillSpinning = () => player.dustTopSequence === sequence && player.dustTopSpinning;
    const release = foe => {
        carried.delete(foe);
        if (foe.carriedBy === player) {
            foe.carriedBy = null;
            if (foe.body) foe.body.checkCollision.none = false;
        }
        if (foe.body) foe.body.setAllowGravity(true);
    };
    const finish = () => {
        if (!stillSpinning()) return;
        removeUpdate();
        whirr.stop();
        whirr.destroy();
        [...carried.keys()].forEach(release);
        player.dustTopSpinning = false;
        player.isUsingSideAbility = false;
        player.canAttack = true;
        player.aimLock = null;
        player.body.setAllowGravity(true);
        player.setTexture(bodyTexture);
        player.setFlipX(Boolean(player.bodyFacesLeft));
        if (!player.hitstun) player.setVelocity(0, 0);
    };
    const finishAfterFreeze = () => {
        const frozenFor = hitFreezeRemaining(scene, player);
        if (frozenFor > 0) {
            scene.time.delayedCall(frozenFor + spin.endAfterLastHitMs, finishAfterFreeze);
            return;
        }
        scene.time.delayedCall(spin.holdMs, finish);
    };
    const slowDown = target => {
        target.slowedUntil = scene.time.now + spin.slow.ms;
        target.slowedScale = spin.slow.scale;
    };
    const playHitSound = () => scene.sound.play(spin.hitSound.key, {
        rate: Phaser.Math.FloatBetween(spin.hitSound.rate.min, spin.hitSound.rate.max),
        volume: spin.hitSound.volume
    });
    const spinShape = () => {
        const left = player.x - spin.range - spin.extraSideReach;
        const right = player.x + spin.range + spin.extraSideReach;
        const top = player.y - spin.range;
        const bottom = player.y + spin.range;
        return [[{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }]];
    };
    const spinBypass = { ignoreCanAttack: true, ignoreFacing: true, shape: spinShape };
    const spinRange = spin.range + spin.extraSideReach;
    const carrySpec = {
        ...spin.carry,
        onHit: (hitScene, target) => {
            carried.set(target, { x: target.x - player.x, y: target.y - player.y, hitAt: hitScene.time.now });
            target.carriedBy = player;
            target.body.checkCollision.none = true;
            target.body.setAllowGravity(false);
            target.willDecelerate = false;
            target.setVelocity(0, 0);
            slowDown(target);
            playHitSound();
        }
    };
    const spinHit = index => {
        if (!stillSpinning() || !player.active || player.hitstun) return;
        const last = index === spin.hits - 1;
        let spec;
        if (last) {
            spec = {
                ...spin.launch,
                onHit: (hitScene, target) => {
                    release(target);
                    slowDown(target);
                    playHitSound();
                }
            };
        } else {
            spec = carrySpec;
        }
        let plankDamage = spec.plankDamage;
        for (const foe of api.getEnemies(scene, player)) {
            api.strike(scene, player, foe, {
                ability: true,
                ...spec,
                plankDamage,
                range: spinRange,
                bypass: spinBypass,
                direction: { x: facing, y: 0 },
                singleTarget: true
            });
            plankDamage = 0;
        }
        if (plankDamage) api.damagePlanksInAttack(player, plankDamage * api.getAttackDamageScale(player));
        if (last) scene.time.delayedCall(spin.endAfterLastHitMs, finishAfterFreeze);
    };
    const catchTries = new Map();
    const catchTouching = () => {
        if (player.hitstun || scene.time.now - startedAt >= lastHitMs) return;
        for (const foe of api.getEnemies(scene, player)) {
            if (carried.has(foe) || scene.time.now < (catchTries.get(foe) ?? 0)) continue;
            if (!api.attackIsElligible(player, foe, spinRange, { ...spinBypass, silent: true })) continue;
            catchTries.set(foe, scene.time.now + spin.hitEveryMs);
            api.strike(scene, player, foe, {
                ability: true,
                ...carrySpec,
                range: spinRange,
                bypass: spinBypass,
                direction: { x: facing, y: 0 },
                singleTarget: true
            });
        }
    };
    const removeUpdate = api.addSceneUpdateListener(scene, (time, delta) => {
        if (!stillSpinning() || isHitFrozen(scene, player)) return;
        if (!player.active || player.hitstun || scene.time.now - startedAt > lastHitMs + 1000) {
            finish();
            return;
        }
        const elapsed = scene.time.now - startedAt;
        player.setFlipX(Math.floor(elapsed / spin.flipEveryMs) % 2 === 1);
        const progress = Math.min(1, elapsed / riseMs);
        const targetY = startY - spin.riseHeight * riseEase(progress);
        player.setVelocity(0, Math.min(0, (targetY - player.y) * 1000 / Math.max(delta, 1)));
        for (const [foe, hold] of carried) {
            if (!foe.active || foe.eliminated || foe.lastHitAt !== hold.hitAt) {
                release(foe);
                continue;
            }
            foe.body.reset(player.x + hold.x, player.y + hold.y);
            foe.setVelocity(0, 0);
        }
        catchTouching();
    });
    for (let index = 0; index < spin.hits; index++) {
        scene.time.delayedCall(spin.firstHitMs + spin.hitEveryMs * index, () => spinHit(index));
    }
}

const DUST_DEVIL = {
    texture: 'dustdevil',
    doubleTapMs: 250,
    scale: 0.6,
    size: { width: 60, height: 150 },
    catchBox: { width: 42, height: 150 },
    spinTexture: 'sandstonespin',
    spinMs: 250,
    spinFlipMs: 35,
    carryMs: 250,
    flyOut: { x: 320, y: 260 },
    speed: 360,
    flipEveryMs: 700,
    lifeMs: 1300,
    fadeMs: 800,
    releaseAlpha: 0.5,
    wallMargin: 150,
    liftLerp: 0.08,
    sound: { key: 'twirl', seek: 0.2, rate: 1.6, volume: 0.6 },
    hitSounds: ['axeslash1', 'axeslash2'],
    tickMs: 200,
    tick: {
        damage: 0.01,
        plankDamage: 0,
        hitstun: 300,
        hitstunGrowth: false,
        noDeathRay: true,
        ranged: true,
        resetCombo: false
    },
    toss: {
        damage: 0.01,
        plankDamage: 0,
        hitstun: 300,
        hitstunGrowth: false,
        noDeathRay: true,
        ranged: true,
        noPerfectBlock: true,
        knockback: { x: 180, y: 160, lift: -1, growth: false, scaleWithDamage: false },
        resetCombo: false
    }
};

function dustDevilOverlapsWall(scene, devil) {
    if (!scene.planks) return false;
    const box = devil.getBounds();
    return scene.planks.getChildren().some(plank => plank.active && !plank.broken &&
        Phaser.Geom.Intersects.RectangleToRectangle(box, plank.getBounds()));
}

function tryDustDevilToss(api, scene, player, direction, currentTime) {
    if (player.hitstun || player.freeze || player.dustTopSpinning || player.dustDevilSummoning) return;
    if (player.dustDevil?.active) return;
    if (currentTime < player.nextSideAbilityTime) return;
    if (currentTime - player.lastTap[direction] >= DUST_DEVIL.doubleTapMs && !player.isBot) {
        player.lastTap[direction] = currentTime;
        return;
    }
    player.lastTap[direction] = 0;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const config = DUST_DEVIL;
    let facing = 1;
    if (direction === 'left') facing = -1;
    const bodyTexture = player.texture.key;
    const feet = player.body.bottom;
    const devil = scene.add.image(player.x, feet - config.size.height / 2, config.texture)
        .setScale(config.scale)
        .setDepth(player.depth - 1)
        .setAlpha(0);
    scene.objs.add(devil);
    applySkin(devil, player.skin);
    player.dustDevil = devil;
    const startedAt = scene.time.now;
    const moveAt = startedAt + config.spinMs;
    let fadeStartsAt = moveAt + config.lifeMs;
    let pausedFor = 0;
    let summoning = true;
    let letGo = false;
    const carried = new Map();
    const catchTries = new Map();
    const whirr = scene.sound.add(config.sound.key);
    whirr.play({ seek: config.sound.seek, rate: config.sound.rate, volume: config.sound.volume });

    player.dustDevilSummoning = true;
    player.isUsingSideAbility = true;
    player.hasHitSideAbility = true;
    player.canAttack = false;
    player.lastDir = { x: facing, y: 0 };
    player.aimLock = { x: facing, y: 0 };
    player.body.setAllowGravity(false);
    player.setVelocity(0, 0);
    player.atk.stop();
    player.atk.setVisible(false);
    player.setTexture(config.spinTexture);

    const endSummon = flyOut => {
        if (!summoning) return;
        summoning = false;
        player.dustDevilSummoning = false;
        player.isUsingSideAbility = false;
        player.canAttack = true;
        player.aimLock = null;
        player.body.setAllowGravity(true);
        player.setTexture(bodyTexture);
        player.setFlipX(Boolean(player.bodyFacesLeft));
        if (flyOut) player.setVelocity(-facing * config.flyOut.x, -config.flyOut.y);
    };
    const playHitSound = () => scene.sound.play(Phaser.Utils.Array.GetRandom(config.hitSounds));
    const catchShape = () => {
        const left = devil.x - config.catchBox.width / 2;
        const top = devil.y - config.catchBox.height / 2;
        const right = left + config.catchBox.width;
        const bottom = top + config.catchBox.height;
        return [[{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }]];
    };
    const bypass = { ignoreCanAttack: true, ignoreAttackerStun: true, ignoreFacing: true, ignoreWalls: true, ignorePlatforms: true, fixedRange: true, shape: catchShape };
    const escaped = new Set();
    const release = foe => {
        carried.delete(foe);
        if (foe.dodgeEscape?.devil === devil) foe.dodgeEscape = null;
        if (foe.carriedBy === devil) {
            foe.carriedBy = null;
            if (foe.body) foe.body.checkCollision.none = false;
        }
        if (foe.body) foe.body.setAllowGravity(true);
    };
    const escapeFrom = foe => {
        const escape = () => {
            escaped.add(foe);
            release(foe);
        };
        escape.devil = devil;
        return escape;
    };
    const toss = () => {
        letGo = true;
        for (const foe of [...carried.keys()]) {
            release(foe);
            if (!foe.active || foe.eliminated) continue;
            api.landHit(scene, player, foe, { ...config.toss, direction: { x: facing, y: 0 } });
        }
    };
    const grab = foe => api.strike(scene, player, foe, {
        ability: true,
        ...config.tick,
        range: config.catchBox.height,
        bypass,
        direction: { x: facing, y: 0 },
        singleTarget: true,
        noGrassCut: true,
        onHit: (hitScene, target) => {
            carried.set(target, { y: target.y - devil.y, hitAt: hitScene.time.now, nextTick: hitScene.time.now + config.tickMs });
            const grounded = Boolean(target.body.blocked.down || target.body.touching.down);
            if (!grounded) target.dodgeEscape = escapeFrom(target);
            target.carriedBy = devil;
            target.body.checkCollision.none = true;
            target.body.setAllowGravity(false);
            target.willDecelerate = false;
            target.setVelocity(0, 0);
            playHitSound();
        }
    });
    const tick = (foe, hold) => {
        const landed = api.landHit(scene, player, foe, {
            ...config.tick,
            direction: { x: facing, y: 0 },
            onHit: () => playHitSound()
        });
        if (landed) hold.hitAt = scene.time.now;
        hold.nextTick = scene.time.now + config.tickMs;
    };
    const finish = () => {
        removeUpdate();
        whirr.stop();
        whirr.destroy();
        [...carried.keys()].forEach(release);
        endSummon(false);
        if (player.dustDevil === devil) player.dustDevil = null;
        devil.destroy();
    };
    const bounds = scene.physics.world.bounds;
    const removeUpdate = api.addSceneUpdateListener(scene, (time, delta) => {
        if (!devil.active) return;
        const now = scene.time.now;
        if (isHitFrozen(scene, player)) {
            pausedFor += delta;
            return;
        }
        const elapsed = now - startedAt - pausedFor;
        const fadeAt = fadeStartsAt + pausedFor;
        devil.setFlipX(Math.floor(elapsed / config.flipEveryMs) % 2 === 1);
        if (summoning) {
            if (!player.active || player.hitstun) {
                endSummon(false);
            } else if (elapsed < config.spinMs) {
                player.setFlipX(Math.floor(elapsed / config.spinFlipMs) % 2 === 1);
                player.setVelocity(0, 0);
            } else if (elapsed < config.spinMs + config.carryMs) {
                player.setFlipX(Math.floor(elapsed / config.spinFlipMs) % 2 === 1);
                player.setVelocity(facing * config.speed, 0);
            } else {
                endSummon(true);
            }
        }
        if (now < fadeAt) {
            devil.setAlpha(Math.min(1, elapsed / config.spinMs));
        } else {
            devil.setAlpha(Math.max(0, 1 - (now - fadeAt) / config.fadeMs));
        }
        if (elapsed >= config.spinMs) devil.x += facing * config.speed * delta / 1000;
        const offStage = devil.x < bounds.left - config.wallMargin || devil.x > bounds.right + config.wallMargin;
        if (now < fadeAt && (offStage || dustDevilOverlapsWall(scene, devil))) fadeStartsAt = now - pausedFor;
        if (!letGo && devil.alpha <= config.releaseAlpha && now >= fadeAt) toss();
        if (devil.alpha <= 0 && now >= fadeAt) {
            finish();
            return;
        }
        for (const [foe, hold] of carried) {
            if (!foe.active || foe.eliminated || foe.lastHitAt !== hold.hitAt) {
                release(foe);
                continue;
            }
            hold.y += (0 - hold.y) * config.liftLerp;
            foe.body.reset(devil.x, devil.y + hold.y);
            foe.setVelocity(0, 0);
            if (now >= hold.nextTick) tick(foe, hold);
        }
        if (letGo || elapsed < config.spinMs) return;
        for (const foe of api.getEnemies(scene, player)) {
            if (carried.has(foe) || escaped.has(foe) || now < (catchTries.get(foe) ?? 0)) continue;
            if (!api.attackIsElligible(player, foe, config.catchBox.height, { ...bypass, silent: true })) continue;
            catchTries.set(foe, now + config.tickMs);
            grab(foe);
        }
    });
}

const SINKHOLE = {
    texture: 'sinkhole',
    hopSpeed: 380,
    hopMs: 160,
    crashSpeed: 1300,
    maxFallMs: 650,
    squash: { holdMs: 300, easeMs: 1, height: 0.75, width: 0.8 },
    springFrom: -0.6,
    recoverMs: 260,
    sound: { key: 'slamimpact', rate: 1.2, volume: 0.7 },
    springSound: { key: 'twirl', seek: 0.2, rate: 2.4, volume: 0.35 },
    shake: { intensity: 4, ms: 160 },
    dust: [0xd8c4a0, 0xc8ae80, 0xeadcbf],
    crashBox: { halfWidth: 60, up: 60, down: 10 },
    crash: {
        damage: 0.04,
        plankDamage: 0.04,
        hitstun: 320,
        hitstunGrowth: false,
        noDeathRay: true,
        knockback: { x: 120, y: 300, lift: -1, growth: false, scaleWithDamage: false },
        resetCombo: false
    },
    patch: { scale: 3, halfWidth: 138, feetSlop: 12, sinkDepth: 8, lifeMs: 6000, fadeMs: 400 },
    slow: { scale: 0.4, lingerMs: 500 }
};

function standingOn(player) {
    return Boolean(player.body?.blocked.down || player.body?.touching.down);
}

function spawnSinkhole(api, scene, player, x, feet) {
    const config = SINKHOLE;
    if (player.sinkhole?.active) player.sinkhole.endSinkhole();
    const patch = scene.add.image(x, feet + config.patch.feetSlop / 2, config.texture)
        .setOrigin(0.5, 1)
        .setScale(config.patch.scale)
        .setDepth(player.depth - 1);
    scene.objs.add(patch);
    applySkin(patch, player.skin);
    player.sinkhole = patch;
    const sunk = new Set();
    const surface = feet;
    const unsink = foe => {
        sunk.delete(foe);
        if (foe.renderLiftY === -config.patch.sinkDepth) foe.renderLiftY = 0;
    };
    let ending = false;
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        if (!patch.active) return;
        const now = scene.time.now;
        for (const foe of api.getEnemies(scene, player)) {
            const feetY = foe.body?.bottom ?? foe.y;
            const inside = !ending && foe.active && !foe.eliminated && standingOn(foe) &&
                Math.abs(foe.x - patch.x) <= config.patch.halfWidth &&
                Math.abs(feetY - surface) <= config.patch.feetSlop;
            if (!inside) {
                if (sunk.has(foe)) unsink(foe);
                continue;
            }
            if (now < (foe.slowedUntil ?? 0)) {
                foe.slowedScale = Math.min(foe.slowedScale ?? 1, config.slow.scale);
            } else {
                foe.slowedScale = config.slow.scale;
            }
            foe.slowedUntil = Math.max(foe.slowedUntil ?? 0, now + config.slow.lingerMs);
            if (!foe.renderLiftY) {
                foe.renderLiftY = -config.patch.sinkDepth;
                sunk.add(foe);
            }
        }
    });
    const destroy = () => {
        removeUpdate();
        [...sunk].forEach(unsink);
        if (player.sinkhole === patch) player.sinkhole = null;
        patch.destroy();
    };
    patch.endSinkhole = () => {
        if (ending) return;
        ending = true;
        [...sunk].forEach(unsink);
        scene.tweens.add({ targets: patch, alpha: 0, duration: config.patch.fadeMs, onComplete: destroy });
    };
    scene.time.delayedCall(config.patch.lifeMs, () => {
        if (patch.active) patch.endSinkhole();
    });
}

function trySinkhole(api, scene, player, currentTime) {
    if (player.hitstun || player.freeze || player.sinkholeCrashing || player.dustTopSpinning || player.dustDevilSummoning) return;
    if (currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const config = SINKHOLE;
    const facing = player.lastDir.x || player.facingX || 1;
    const startedAt = scene.time.now;
    let crashAt = startedAt;
    if (standingOn(player)) crashAt = startedAt + config.hopMs;
    let landed = false;
    let done = false;

    player.sinkholeCrashing = true;
    player.isUsingSideAbility = true;
    player.hasHitSideAbility = true;
    player.canAttack = false;
    player.aimLock = { x: facing, y: 1 };
    player.atk.stop();
    player.atk.setVisible(false);
    player.body.setAllowGravity(false);
    if (crashAt > startedAt) {
        player.setVelocity(0, -config.hopSpeed);
    } else {
        player.setVelocity(0, config.crashSpeed);
    }

    const finish = () => {
        if (done) return;
        done = true;
        removeUpdate();
        player.sinkholeCrashing = false;
        player.isUsingSideAbility = false;
        player.canAttack = true;
        player.aimLock = null;
        player.body.setAllowGravity(true);
    };
    const crashShape = feet => () => {
        const left = player.x - config.crashBox.halfWidth;
        const right = player.x + config.crashBox.halfWidth;
        const top = feet - config.crashBox.up;
        const bottom = feet + config.crashBox.down;
        return [[{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }]];
    };
    const land = () => {
        landed = true;
        const feet = player.body.bottom;
        player.setVelocity(0, 0);
        player.flatSquash = { startedAt: scene.time.now, ...config.squash };
        scene.time.delayedCall(config.squash.holdMs + config.squash.easeMs, () => {
            if (!player.active) return;
            kickSquash(player, config.springFrom);
            const boing = scene.sound.add(config.springSound.key);
            boing.once('complete', () => boing.destroy());
            boing.play({ seek: config.springSound.seek, rate: config.springSound.rate, volume: config.springSound.volume });
        });
        scene.sound.play(config.sound.key, { rate: config.sound.rate, volume: config.sound.volume });
        api.spawnDirtBurst(scene, player.x, feet, 16, 3, 8, 1.5, config.dust, 200, 340, false);
        api.triggerScreenShake(scene, config.shake.intensity, config.shake.ms);
        const bypass = { ignoreCanAttack: true, ignoreFacing: true, ignoreWalls: true, shape: crashShape(feet) };
        let plankDamage = config.crash.plankDamage;
        for (const foe of api.getEnemies(scene, player)) {
            api.strike(scene, player, foe, {
                ability: true,
                ...config.crash,
                plankDamage,
                range: config.crashBox.halfWidth,
                bypass,
                direction: { x: facing, y: 0 },
                singleTarget: true,
                noGrassCut: true
            });
            plankDamage = 0;
        }
        spawnSinkhole(api, scene, player, player.x, feet);
        scene.time.delayedCall(config.recoverMs, finish);
    };
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        if (done || landed) return;
        if (isHitFrozen(scene, player)) return;
        const now = scene.time.now;
        if (!player.active || player.hitstun) {
            finish();
            return;
        }
        if (now < crashAt) return;
        if (now - crashAt > config.maxFallMs) {
            finish();
            return;
        }
        if (standingOn(player) && now > crashAt) {
            land();
            return;
        }
        player.setVelocity(0, config.crashSpeed);
    });
}

const SANDBAG = {
    anim: 'sandbagpull',
    releaseFrame: 13,
    frameOffset: { x: 28, y: -50 },
    bagTexture: 'lilsandbag',
    bagOffset: { x: 11, y: -80 },
    bagAngle: 90,
    bagBody: 22,
    throwSpeed: { x: 200, y: 380 },
    extraGravity: 900,
    carryVelocity: 0.5,
    spinDegrees: 540,
    flightMs: 3000,
    wallTexture: 'placedsandbag',
    wallSize: { width: 70, height: 90 },
    wallBody: { width: 56, height: 86 },
    health: 0.04,
    ownerHitDamage: 0.02,
    supportSlack: 3,
    maxFallSpeed: 900,
    fallOutMargin: 300,
    maxBags: 2,
    hitPad: 10,
    hit: {
        ranged: true,
        damage: 0.06,
        plankDamage: 0,
        hitstun: 380,
        hitstunGrowth: false,
        hitFreeze: 60,
        knockback: { x: 520, y: 380, growth: false, scaleWithDamage: false },
        noDeathRay: true,
        decelerateAfter: 650,
        resetCombo: false
    },
    hitSound: { key: 'hammerhit', rate: 0.8, volume: 0.8 },
    throwSound: { key: 'whoosh', rate: 1.2, volume: 0.6 },
    landSound: { key: 'placeplank', rate: 0.8, volume: 0.9 },
    dust: [0xd8c4a0, 0xc8ae80, 0xeadcbf]
};


function sandbagSupports(api, scene, wall) {
    return [...api.getMapPlatforms(scene), ...scene.planks.getChildren()].filter(support =>
        support !== wall && support.active && support.body?.enable && !support.broken &&
        support.body.right > wall.body.left + 2 && support.body.left < wall.body.right - 2);
}

function settleSandbag(api, scene, wall, delta) {
    if (!wall.active || wall.broken || scene.physics.world.isPaused) return;
    const bottom = wall.body.bottom;
    const supports = sandbagSupports(api, scene, wall);
    if (supports.some(support => Math.abs(support.body.top - bottom) <= SANDBAG.supportSlack)) {
        wall.fallSpeed = 0;
        return;
    }
    const seconds = delta / 1000;
    const gravity = scene.physics.world.gravity.y + SANDBAG.extraGravity;
    wall.fallSpeed = Math.min((wall.fallSpeed ?? 0) + gravity * seconds, SANDBAG.maxFallSpeed);
    let nextBottom = bottom + wall.fallSpeed * seconds;
    const landing = supports
        .filter(support => support.body.top >= bottom - 1 && support.body.top <= nextBottom)
        .sort((a, b) => a.body.top - b.body.top)[0];
    if (landing) {
        nextBottom = landing.body.top;
        wall.fallSpeed = 0;
        scene.sound.play(SANDBAG.landSound.key, { rate: SANDBAG.landSound.rate, volume: SANDBAG.landSound.volume });
        api.spawnDirtBurst(scene, wall.x, nextBottom, 12, 3, 7, 1.3, SANDBAG.dust, 180, 320, false);
    }
    wall.body.reset(wall.x, nextBottom - SANDBAG.wallSize.height / 2);
    if (nextBottom > scene.physics.world.bounds.bottom + SANDBAG.fallOutMargin) api.fadeOutWall(scene, wall);
}

function placeSandbag(api, scene, player, x, surface, facing) {
    const wall = scene.physics.add.image(x, surface - SANDBAG.wallSize.height / 2, SANDBAG.wallTexture)
        .setFlipX(facing < 0)
        .setDepth(3);
    api.applySkin(wall, player.skin);
    scene.objs.add(wall);
    scene.planks.add(wall);
    wall.body.setSize(SANDBAG.wallBody.width, SANDBAG.wallBody.height);
    wall.body.setOffset((SANDBAG.wallSize.width - SANDBAG.wallBody.width) / 2, SANDBAG.wallSize.height - SANDBAG.wallBody.height);
    wall.health = SANDBAG.health;
    wall.maxHealth = SANDBAG.health;
    wall.owner = player;
    wall.ownerHitDamage = SANDBAG.ownerHitDamage;
    wall.fadesOnBreak = true;
    wall.fallSpeed = 0;
    const stopSettling = api.addSceneUpdateListener(scene, (_time, delta) => settleSandbag(api, scene, wall, delta));
    wall.once('destroy', stopSettling);
    scene.sound.play(SANDBAG.landSound.key, { rate: SANDBAG.landSound.rate, volume: SANDBAG.landSound.volume });
    api.spawnDirtBurst(scene, x, surface, 12, 3, 7, 1.3, SANDBAG.dust, 180, 320, false);
    player.sandbags = (player.sandbags ?? []).filter(bag => bag.active);
    player.sandbags.push(wall);
    while (player.sandbags.length > SANDBAG.maxBags) api.fadeOutWall(scene, player.sandbags.shift());
}

function throwSandbag(api, scene, player, facing) {
    const bag = scene.physics.add.image(
        player.x + facing * SANDBAG.bagOffset.x,
        player.y + SANDBAG.bagOffset.y,
        SANDBAG.bagTexture
    )
        .setAngle(facing * SANDBAG.bagAngle)
        .setFlipX(facing < 0)
        .setDepth((player.depth ?? 5) + 1);
    api.applySkin(bag, player.skin);
    scene.objs.add(bag);
    bag.body.setSize(SANDBAG.bagBody, SANDBAG.bagBody);
    bag.body.setOffset((bag.width - SANDBAG.bagBody) / 2, (bag.height - SANDBAG.bagBody) / 2);
    bag.body.setGravityY(SANDBAG.extraGravity);
    bag.setVelocity(facing * SANDBAG.throwSpeed.x + player.body.velocity.x * SANDBAG.carryVelocity, -SANDBAG.throwSpeed.y);
    bag.setAngularVelocity(facing * SANDBAG.spinDegrees);
    scene.sound.play(SANDBAG.throwSound.key, { rate: SANDBAG.throwSound.rate, volume: SANDBAG.throwSound.volume });

    let collider = null;
    let hitSomeone = false;
    const checkHit = () => {
        if (hitSomeone || !bag.active) return;
        const pad = SANDBAG.hitPad;
        const bounds = bag.body;
        for (const foe of api.getEnemies(scene, player)) {
            const body = foe.body;
            if (!body?.enable || api.isInvincible(foe)) continue;
            const reach = new Phaser.Geom.Rectangle(body.x - pad, body.y - pad, body.width + pad * 2, body.height + pad * 2);
            const box = new Phaser.Geom.Rectangle(bounds.x, bounds.y, bounds.width, bounds.height);
            if (!Phaser.Geom.Intersects.RectangleToRectangle(box, reach)) continue;
            hitSomeone = true;
            foe.flash?.();
            scene.sound.play(SANDBAG.hitSound.key, { rate: SANDBAG.hitSound.rate, volume: SANDBAG.hitSound.volume });
            api.landHit(scene, player, foe, { ability: true, ...SANDBAG.hit, direction: { x: facing, y: 0 } });
            bag.setVelocity(0, 0);
            bag.setAngularVelocity(bag.body.angularVelocity * 0.3);
            return;
        }
    };
    const removeUpdate = api.addSceneUpdateListener(scene, checkHit);
    const remove = () => {
        removeUpdate();
        collider?.destroy();
        collider = null;
        expire.remove(false);
        scene.events.off('shutdown', remove);
        if (bag.active) bag.destroy();
    };
    const land = () => {
        if (!bag.active || !(bag.body.blocked.down || bag.body.touching.down)) return;
        const x = bag.x;
        const surface = bag.body.bottom;
        remove();
        placeSandbag(api, scene, player, x, surface, facing);
    };
    const expire = scene.time.delayedCall(SANDBAG.flightMs, remove);
    scene.events.once('shutdown', remove);
    collider = scene.physics.add.collider(bag, [...api.getMapPlatforms(scene), scene.planks], land);
}

function sandbag(api, scene, player) {
    if (player.hitstun || player.freeze || player.pullingSandbag) return;
    if (scene.time.now < (player.attackLockedUntil ?? 0)) return;
    const facing = player.facingX || Math.sign(player.lastDir.x) || 1;
    const sequence = (player.sandbagSequence ?? 0) + 1;
    const animation = scene.anims.get(SANDBAG.anim);
    const frameMs = 1000 / animation.frameRate;
    player.sandbagSequence = sequence;
    player.pullingSandbag = true;
    player.attackLockedUntil = Math.max(player.attackLockedUntil ?? 0, scene.time.now + SANDBAG.releaseFrame * frameMs);
    player.atk.stop();
    player.atk.setVisible(false);

    const pull = scene.add.sprite(player.x, player.y, SANDBAG.anim, 0)
        .setFlipX(facing < 0)
        .setDepth((player.depth ?? 5) + 1);
    api.applySkin(pull, player.skin);
    scene.objs.add(pull);
    const follow = () => pull.setPosition(player.x + facing * SANDBAG.frameOffset.x, player.y + SANDBAG.frameOffset.y);
    follow();

    const stillPulling = () => player.sandbagSequence === sequence && player.pullingSandbag;
    let thrown = false;
    const end = () => {
        removeUpdate();
        if (pull.active) pull.destroy();
        if (player.sandbagSequence === sequence) player.pullingSandbag = false;
    };
    const removeUpdate = api.addSceneUpdateListener(scene, () => {
        if (!stillPulling()) return;
        if (!player.active || (player.hitstun && !thrown)) {
            end();
            return;
        }
        follow();
    });
    pull.on('animationupdate', (_animation, frame) => {
        if (thrown || String(frame.textureFrame) !== String(SANDBAG.releaseFrame)) return;
        thrown = true;
        throwSandbag(api, scene, player, facing);
    });
    pull.once(`animationcomplete-${SANDBAG.anim}`, end);
    pull.play(SANDBAG.anim);
}

function sandNotBuiltYet() {
    return undefined;
}

const ROCK_HEAT = { damageScale: 1.3, slideScale: 1.3, speedScale: 1.5, resistanceScale: 0.75, rangeBonus: 10, tint: 0xff9c8a };

function forSand(sand, slate) {
    return (api, scene, attacker, ...rest) => {
        if (attacker.variant === 'SAND') {
            return sand(api, scene, attacker, ...rest);
        }
        return slate(api, scene, attacker, ...rest);
    };
}

export default {
    spikeAnimation: player => {
        if (player.variant === 'SAND') return SAND_SLASH.stoneDownAnim;
        return 'slateatk';
    },
    demoAnimations: ['slateatk', 'slateatksecond', 'slateatkthird', 'slateatktilt'],
    demoIdle: 'slateatk1',
    variantDemoAnimations: { SAND: [SAND_SLASH.downAnim, SAND_SLASH.upAnim] },
    variantDemoIdle: { SAND: false },
    armColor: 0x2c2d31,
    impact: { style: 'blunt' },
    variantStats: {
        SLATE: { anchorsGrapple: player => (player.slatePhase ?? 0) <= 1, hazardResistance: 2 },
        // TODO: LOOSE GRAIN passive goes here.
        SAND: {
            armColor: 0xf5e9cf,
            heat: { ...ROCK_HEAT, attackTint: 0xffffff },
            wetAttackTint: 0x8f7a60,
            comboLength: SAND_SLASH.comboLength,
            neutralAirFirstAnim: SAND_SLASH.stoneUpAnim,
            aerials: sandAerials(),
            impact: { style: 'sharp', weeScale: 0.5 },
            hitSounds: { light: SAND_LIGHT_SLASH_SOUND, finisher: 'scythethirdhitsfx' },
            chargedAttack: false,
            chargePose: 'pull',
            chargeAnimation: GLASS_FIST.anim,
            chargePullFrames: GLASS_FIST_CHARGE_FRAMES
        }
    },
    heat: ROCK_HEAT,
    hitSounds: {
        light: ['slatelight1', 'slatelight2'],
        finisher: 'slatepunch'
    },
    // His arms are drawn facing right.
    rightFacingAttackSprites: ['slateatk1', SAND_SLASH.downAnim, SAND_SLASH.upAnim, SAND_SLASH.stoneDownAnim, SAND_SLASH.stoneUpAnim, GLASS_FIST.anim],
    textureAttackSpriteScales: {
        [SAND_SLASH.downAnim]: SAND_SLASH.spriteScale,
        [SAND_SLASH.upAnim]: SAND_SLASH.spriteScale,
        [SAND_SLASH.stoneDownAnim]: SAND_SLASH.spriteScale,
        [SAND_SLASH.stoneUpAnim]: SAND_SLASH.spriteScale
    },
    textureAttackSpriteOffsets: {
        slateatk1: { x: 5, y: -10, up: { x: 28, y: 15 }, down: { x: -28, y: 15 } },
        [GLASS_FIST.anim]: { x: 0, y: -16 }
    },
    // Second hit of the combo punches with the other arm, like SWORDMAN's back swing.
    handleAttack: forSand(sandAttack, unlessPlunging((api, scene, attacker, victim) => {
        let tryAttackArg;
        if (attacker.combo === 1) {
            tryAttackArg = 'slateatksecond';
        } else {
            tryAttackArg = 'slateatk';
        }
        return api.tryAttack(scene, attacker, victim,
                tryAttackArg, 'slateatkthird');
    })),
    aerialVariants: ['SLATE', 'SAND'],
    upAbilityVariants: ['SLATE', 'SAND'],
    downAbilityVariants: ['SLATE', 'SAND'],
    handleDirAbility: forSand((api, scene, attacker, direction, currentTime, victim) => {
        if (direction === 'up') return tryDustTopDevil(api, scene, attacker, victim, currentTime);
        if (direction === 'left' || direction === 'right') return tryDustDevilToss(api, scene, attacker, direction, currentTime);
        if (direction === 'down') return trySinkhole(api, scene, attacker, currentTime);
        return sandNotBuiltYet();
    }, (api, scene, attacker, direction, currentTime, victim) => {
        if (direction === 'up' || direction === 'down') {
            return tryPlungeDash(api, scene, attacker, victim, direction, currentTime);
        }
        return tryPlunge(api, scene, attacker, victim, direction, currentTime);
    }),
    update: (api, scene, player) => {
        updatePlungeMovement(api, scene, player);
        updateBrace(api, scene, player);
    },
    onMatchEnd: (scene, player) => stopBrace(player),
    handleNeutralAbility: unlessPlunging(brace),
    variantNeutralAbilities: { SLATE: unlessPlunging(brace), SAND: sandbag },
    // TODO: SAND's light attacks (wide sand sweeps).
    handleHorizantalLightAttack: forSand(sandNotBuiltYet, unlessPlunging((api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0.6, 1, 600))),
    handleDownLightAttack: forSand(sandNotBuiltYet, unlessPlunging((api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0, 2, 300))),
    handleUpLightAttack: forSand(sandNotBuiltYet, unlessPlunging((api, scene, attacker, victim) =>
        lightAttack(api, scene, attacker, victim, 0, 0.88, 300)))
};