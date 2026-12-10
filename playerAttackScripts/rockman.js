// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { SIDE_SPECIAL_POWER } from '../gameSettings.js';
import { applySkin } from '../combat/skins.js';

function tilt(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.tiltAttack(scene, attacker, victim, {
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
    maxFallSelfDamage: 1,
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
            special: true,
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
            player.KBmultiplier += ROCKFALL.maxFallSelfDamage * fallPower;
        }
        if (landed) {
            stopBrace(player);
            player.setVelocity(-side * ROCKFALL.bounce.x, -ROCKFALL.bounce.y);
            api.triggerScreenShake(scene, ROCKFALL.shake, 200);
            return;
        }
    }
    if (isGrounded(player)) {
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
const PLUNGE_DRAW_HIT = {
    range: 150,
    damage: 0.035,
    hitstun: 900,
    hitstunGrowth: false,
    hitFreeze: 80,
    sound: 'swosh',
    knockback: { x: 600, y: 500, growth: false, maxDamageScale: 2 },
    decelerateAfter: 600
};
const PLUNGE_BLADE_HIT = {
    range: 150,
    damage: 0.075,
    plankDamage: 0.08,
    hitstun: 450,
    hitFreeze: 50,
    sound: 'plunge',
    knockback: { x: 300, y: 500 },
    decelerateAfter: 600
};

const PLUNGE_DASH = { speed: 800, ms: 196, angle: Math.PI / 4, endSlowdown: 3, armOffset: 38, minDot: 0.3 };

function facingOf(player) {
    return player.lastDir.x || player.facingX || 1;
}

function tryPlungeDash(api, scene, player, target, direction, currentTime) {
    if (player.isPlunging || player.isPlungeDashing || player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideSpecialTime) return;
    api.startSideSpecialCooldown(player, currentTime, player.dirSpecialCooldown);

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
    player.isUsingSideSpecial = true;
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
            api.attackIsElligible(player, enemy, PLUNGE_BLADE_HIT.range, { ...bypass, silent: true }));
        if (!foe) return;
        tried = true;
        landed = api.strike(scene, player, foe, { special: true, ...PLUNGE_BLADE_HIT, bypass, direction: aim, singleTarget: true });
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
        player.isUsingSideSpecial = false;
        player.afterimage = false;
        if (player.attackSequence === sequence) player.isAttacking = false;
        if (!player.hitstun) {
            player.setVelocity(player.body.velocity.x / PLUNGE_DASH.endSlowdown, player.body.velocity.y / PLUNGE_DASH.endSlowdown);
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

function plungeHit(api, scene, attacker, target, dirX, spec) {
    const bypass = { ignoreCanAttack: true, direction: { x: dirX, y: 0 }, verticalReach: { up: SLIDE_UP_REACH, down: Infinity } };
    if (!api.attackIsElligible(attacker, target, spec.range, { ...bypass, silent: true })) return null;
    return api.strike(scene, attacker, target, { special: true, ...spec, power: SIDE_SPECIAL_POWER, bypass, direction: bypass.direction });
}

const PLUNGED_MS = 2500 / 1.5;

function markPlunged(scene, target) {
    target.plunged = true;
    target.plungeEvent?.remove(false);
    target.plungeEvent = scene.time.delayedCall(PLUNGED_MS, () => {
        target.plunged = false;
        target.plungeEvent = null;
    });
}

function updatePlungeMovement(api, scene, player) {
    if (!player.isPlunging || player.hitstun || player.freeze || !player.horizontalMovementActive) return;
    let boost;
    if (player.plungeBladeOut) {
        boost = PLUNGE_BLADE_SPEED_BOOST;
    } else {
        boost = 1;
    }
    player.movementSpeed = player.baseMovementSpeed * (1 + player.playerSpeedScaling) * boost *
        api.getHeatStat(player, 'speedScale') * api.getHeatStat(player, 'slideScale');
}

function tryPlunge(api, scene, player, target, direction, currentTime) {
    const dtapDelay = 250;
    const pullCD = player.dirSpecialCooldown;

    if (player.isPlunging || player.isPlungeDashing || player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideSpecialTime) return;

    if (
        currentTime - player.lastTap[direction] >= dtapDelay &&
        !player.isBot
    ) {
        player.lastTap[direction] = currentTime;
        return;
    }

    api.startSideSpecialCooldown(player, currentTime, pullCD);
    player.attackBypassesHitstun = false;
    player.isAttacking = true;
    player.attackSequence = (player.attackSequence ?? 0) + 1;

    let dirX;
    if (direction === 'left') {
        dirX = -1;
    } else {
        dirX = 1;
    }
    const arm = scene.physics.add.sprite(player.x + dirX * PLUNGE_ARM_OFFSET, player.y, 'slateplunge');
    arm.body.setAllowGravity(false);
    arm.setFrame(0);
    arm.setFlipX(dirX < 0);
    applySkin(arm, player.skin);
    if (player.heated) arm.setTint(player.tintTopLeft);
    scene.objs.add(arm);

    player.atk.stop();
    player.atk.setVisible(false);

    const hits = { drawOut: false, blade: false, drawIn: false };
    const tried = { drawOut: false, blade: false, drawIn: false };
    const tryHit = (key, spec) => {
        if (tried[key]) return false;
        const result = plungeHit(api, scene, player, target, dirX, spec);
        if (result === null) return false;
        tried[key] = true;
        hits[key] = result;
        return result;
    };
    let missPlayed = false;

    const plungeUpdate = () => {
        if (!arm.active || !arm.anims) {
            finishPlunge();
            return;
        }
        arm.setPosition(player.x + dirX * PLUNGE_ARM_OFFSET, player.y);
        player.atk.setVisible(false);
        const frame = arm.anims.currentFrame?.index - 1;
        if (!(frame >= 0)) return;

        player.plungeBladeOut = frame >= PLUNGE_FRAMES.bladeOut && frame < PLUNGE_FRAMES.bladeIn;

        if (frame < PLUNGE_FRAMES.bladeOut) {
            tryHit('drawOut', PLUNGE_DRAW_HIT);
        } else if (player.plungeBladeOut) {
            if (tryHit('blade', PLUNGE_BLADE_HIT)) {
                markPlunged(scene, target);
                api.clearQueuedStunTimers(scene, player, target);
            }
        } else {
            if (!hits.blade && !missPlayed) {
                missPlayed = true;
                player.combo = 0;
                scene.sound.play('miss');
            }
            if (!hits.blade) tryHit('drawIn', PLUNGE_DRAW_HIT);
        }
    };

    const removePlungeUpdate = api.addSceneUpdateListener(scene, plungeUpdate);

    arm.play('slateplunge');
    player.afterimage = true;
    player.isPlunging = true;
    player.plungeBladeOut = false;

    let finished = false;
    const finishPlunge = () => {
        if (finished) return;
        finished = true;
        removePlungeUpdate();
        player.afterimage = false;
        player.isPlunging = false;
        player.plungeBladeOut = false;
        player.isAttacking = false;
        player.attackBypassesHitstun = false;
        api.hideAttackSprite(player);
        if (arm.active) arm.destroy();
    };
    arm.once('animationcomplete-slateplunge', finishPlunge);

    player.lastTap[direction] = currentTime;
}

const unlessPlunging = handler => (api, scene, attacker, ...args) => {
    if (attacker.isPlunging || attacker.isPlungeDashing) return;
    return handler(api, scene, attacker, ...args);
};

const SAND_SLASH = {
    downAnim: 'sandslashdown',
    upAnim: 'sandslashup',
    comboLength: 3,
    spriteScale: 1.25,
    frameHeight: 125,
    spriteRaise: 20,
    hitboxBuffer: 10
};

function sandSlashHit() {
    const halfHeight = SAND_SLASH.frameHeight * SAND_SLASH.spriteScale / 2;
    const up = SAND_SLASH.spriteRaise + halfHeight + SAND_SLASH.hitboxBuffer;
    const down = halfHeight - SAND_SLASH.spriteRaise + SAND_SLASH.hitboxBuffer;
    return { bypass: { verticalReach: { up, down }, hitbox: { width: 2 * Math.max(up, down) } } };
}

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
        sound: 'glassbreak',
        knockback: { x: 675, y: 250, onDown: 'popUp' }
    },
    selfHit: {
        damage: 0.05,
        hitstun: 250,
        hitstunGrowth: false,
        knockback: { x: 250, y: 200, growth: false },
        unblockable: true
    },
    selfExtraStunMs: 400
};

function spawnGlassFist(api, scene, attacker, landed) {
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
    const base = { x: atk.x - firstOffset.x, y: atk.y - firstOffset.y };
    const poses = {
        [SAND_SLASH.upAnim]: { scale: SAND_SLASH.spriteScale, offset: firstOffset },
        [GLASS_FIST.anim]: { scale: 1, offset: api.getAttackSpriteOffset(attacker, GLASS_FIST.anim) }
    };
    let dropped = false;
    fist.on('animationupdate', (_animation, frame) => {
        const pose = poses[frame.textureKey];
        if (!pose) return;
        fist.setScale(pose.scale);
        if (!dropped) fist.setPosition(base.x + pose.offset.x, base.y + pose.offset.y);
    });

    if (landed) {
        fist.play(GLASS_FIST.anim);
        fist.once(`animationcomplete-${GLASS_FIST.anim}`, () => {
            scene.tweens.add({ targets: fist, alpha: 0, duration: GLASS_FIST.fadeMs, onComplete: () => fist.destroy() });
        });
        return;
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

    fist.play(GLASS_FIST.missAnim);
    fist.once(`animationcomplete-${GLASS_FIST.missAnim}`, () => {
        dropped = true;
        fist.body.setAllowGravity(true);
    });
}

function glassFist(api, scene, attacker, victim) {
    const facing = attacker.facingX || Math.sign(attacker.lastDir.x) || 1;
    const animation = scene.anims.get(GLASS_FIST.anim);
    const frameMs = 1000 / animation.frameRate;
    const crackIndex = animation.frames.findIndex(frame =>
        frame.textureKey === GLASS_FIST.anim && String(frame.textureFrame) === String(GLASS_FIST.crackFrame));
    const crackDelay = crackIndex * frameMs;
    const aim = { x: attacker.lastDir.x, y: attacker.lastDir.y };
    let knockbackY = GLASS_FIST.hit.knockback.y;
    if (aim.y !== 0) knockbackY = GLASS_FIST.hit.knockback.x;
    const caught = [];
    const slashSound = scene.sound.add('slash');
    slashSound.once('complete', () => slashSound.destroy());
    slashSound.play();
    const hit = api.strike(scene, attacker, victim, {
        ...api.STANDARD_HITS.jab,
        ...sandSlashHit(),
        stun: null,
        knockback: null,
        hitstun: crackDelay,
        resetCombo: false,
        sound: null,
        onHit: (hitScene, target) => {
            api.applyStun(hitScene, target, crackDelay);
            caught.push(target);
        }
    });
    spawnGlassFist(api, scene, attacker, hit);
    if (hit) {
        const finisher = api.STANDARD_HITS.finisher;
        const knockDelay = GLASS_FIST.hit.hitFreeze + frameMs;
        scene.time.delayedCall(crackDelay, () => {
            if (slashSound.isPlaying) {
                slashSound.stop();
                slashSound.destroy();
            }
            scene.time.delayedCall(knockDelay, () => scene.sound.play(GLASS_FIST.hit.sound));
            for (const target of caught) {
                if (!target.active) continue;
                api.landHit(scene, attacker, target, {
                    ...finisher,
                    ...GLASS_FIST.hit,
                    unblockable: true,
                    sound: null,
                    hitstun: finisher.hitstun + knockDelay,
                    decelerateAfter: finisher.decelerateAfter + knockDelay,
                    direction: aim,
                    knockback: { ...GLASS_FIST.hit.knockback, y: knockbackY, delay: knockDelay },
                    onHit: (hitScene, struck) => api.applyStun(hitScene, struck, knockDelay)
                });
            }
            api.landHit(scene, attacker, attacker, {
                ...GLASS_FIST.selfHit,
                hitstun: GLASS_FIST.selfHit.hitstun + knockDelay,
                knockback: { ...GLASS_FIST.selfHit.knockback, delay: knockDelay },
                direction: { x: -facing, y: 0 }
            });
            api.applyStun(scene, attacker, knockDelay + GLASS_FIST.selfHit.hitstun + GLASS_FIST.selfExtraStunMs);
        });
    } else {
        attacker.combo = 0;
    }
    api.clearQueuedStunTimers(scene, attacker, victim);
    const lockMs = animation.frames.length * frameMs;
    attacker.attackLockedUntil = Math.max(attacker.attackLockedUntil ?? 0, scene.time.now + lockMs);
    api.recoverAfterAttack(scene, attacker, { recovery: lockMs, hideAfter: null });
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
    if (api.tryAerial(scene, attacker, victim, animKey)) return;
    if (attacker.combo >= SAND_SLASH.comboLength - 1) {
        glassFist(api, scene, attacker, victim);
    } else if (api.aimsDown(attacker)) {
        api.spikeAttack(scene, attacker, victim, SAND_SLASH.downAnim);
    } else if (api.wantsPush(attacker)) {
        api.pushAttack(scene, attacker, victim, animKey, sandSlashHit());
    } else {
        api.attack(scene, attacker, victim, animKey, sandSlashHit());
    }
    attacker.nextAttackTime = scene.time.now + api.getAttackCooldown(attacker);
}

function sandNotBuiltYet() {
    return undefined;
}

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
        if (player.variant === 'SAND') return SAND_SLASH.downAnim;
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
        // TODO: LOOSE GRAIN passive and SAND's own DESERT heat buff (GLASS slashes) go here. Right now he shares SLATE's heat block below.
        SAND: {
            comboLength: SAND_SLASH.comboLength,
            impact: { style: 'sharp', weeScale: 0.5 },
            hitSounds: { light: { key: 'slash', rate: { min: 1.25, max: 1.5 }, volume: 0.5 }, finisher: 'scythethirdhitsfx' }
        }
    },
    heat: { damageScale: 1.3, slideScale: 1.3, speedScale: 1.5, resistanceScale: 0.75, rangeBonus: 10, tint: 0xff9c8a },
    hitSounds: {
        light: ['slatelight1', 'slatelight2'],
        finisher: 'slatepunch'
    },
    // His arms are drawn facing right.
    rightFacingAttackSprites: ['slateatk1', SAND_SLASH.downAnim, SAND_SLASH.upAnim, GLASS_FIST.anim],
    textureAttackSpriteScales: { [SAND_SLASH.downAnim]: SAND_SLASH.spriteScale, [SAND_SLASH.upAnim]: SAND_SLASH.spriteScale },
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
    aerialVariants: ['SLATE'],
    upSpecialVariants: ['SLATE'],
    downSpecialVariants: ['SLATE'],
    // TODO: SAND's specials. Side: DUNE SURF. Up: DUST DEVIL. Down: SINKHOLE. Add 'SAND' to upSpecialVariants / downSpecialVariants once they exist.
    handleDirSpecial: forSand(sandNotBuiltYet, (api, scene, attacker, direction, currentTime, victim) => {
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
    handleNeutralSpecial: unlessPlunging(brace),
    // TODO: SAND's neutral special, SANDBAG.
    variantNeutralSpecials: { SLATE: unlessPlunging(brace), SAND: sandNotBuiltYet },
    // TODO: SAND's tilts (wide sand sweeps) and aerials (add 'SAND' to aerialVariants).
    handleHorizantalTilt: forSand(sandNotBuiltYet, unlessPlunging((api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0.6, 1, 600))),
    handleDownTilt: forSand(sandNotBuiltYet, unlessPlunging((api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0, 2, 300))),
    handleUpTilt: forSand(sandNotBuiltYet, unlessPlunging((api, scene, attacker, victim) =>
        tilt(api, scene, attacker, victim, 0, 0.88, 300)))
};