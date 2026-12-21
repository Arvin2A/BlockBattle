// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import demolitionist from './demolitionist.js';
import { applySkin } from '../combat/skins.js';
import { SIDE_ABILITY_POWER } from '../gameSettings.js';
import { kickSquash, SQUASH } from '../combat/squash.js';
import { overAnyPlatform, smackAftermath } from '../combat/universalMoves.js';
import { startTumble } from '../combat/hitPose.js';
import { isHitFrozen } from '../combat/freezeState.js';

function lightAttack(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.lightAttack(scene, attacker, victim, {
        animKey: 'crowbaratk', kb: 0.035, xMul, yMul,
        range: 150, freeze: 80, sfx: 'swosh', kbTime
    });
}

const VAULT = {
    plantMs: 140,
    tipMs: 94,
    plantAhead: 30,
    sink: 4,
    scale: 1.3,
    originY: 12.5 / 18,
    plantAngle: Math.PI / 3,
    tipAngle: 0.62 * Math.PI,
    launch: 680,
    forward: 160,
    returnOut: { x: 650, y: 300 },
    curveMs: 400,
    homing: 6,
    returnSpeed: 1500,
    returnSpin: 0.03,
    catchDistance: 30,
    catchAfterMs: 250,
    depthOffset: 1
};
const SPIKE = {
    recoil: { push: 200, lift: 300 },
    voidRecoilScale: 0.5,
    aim: { x: 0.35, y: 1 },
    speed: 1400,
    spawn: 20,
    scale: 1.3,
    spriteAngle: 0,
    returnAfterMs: 1000,
    returnSpeed: 900,
    returnAccel: 3000,
    returnMaxSpeed: 1800,
    returnSpin: Math.PI * 6,
    catchDistance: 45,
    burst: { count: 10, minSize: 3, maxSize: 6, colors: [0x6b4423, 0x8b5a2b, 0xa66a35] },
    out: { left: -200, right: 2200, bottom: 1400 },
    hitPad: 10,
    hit: { damage: 0.03, hitstun: 1000, hitstunGrowth: false, hitFreeze: 60 },
    impale: { stunMs: 1000, fallSpeed: 700, sideSpeed: 60, depth: 20, bodyInset: 14, attackLockMs: 50 }
}

function isGrounded(player) {
    return player.body.touching.down || player.body.blocked.down;
}
function crowbarOut(player) {
    return player.vault || player.spike;
}
function cancelSpike(player) {
    if (player.spike?.sprite.active) player.spike.sprite.destroy();
    player.spike = null;
}
function weaponless(player) {
    return Boolean(player.spike?.impaled);
}
function impaleLaunch(facing) {
    return ({ grounded, damageScale }) => {
        if (grounded) return { x: 0, y: 0 };
        return { x: facing * SPIKE.impale.sideSpeed * damageScale, y: SPIKE.impale.fallSpeed * damageScale };
    };
}
function pathEntry(path, rect) {
    if (rect.contains(path.x1, path.y1)) return { x: path.x1, y: path.y1 };
    let entry = { x: path.x2, y: path.y2 };
    let nearest = Infinity;
    for (const point of Phaser.Geom.Intersects.GetLineToRectangle(path, rect)) {
        const distance = Phaser.Math.Distance.Between(path.x1, path.y1, point.x, point.y);
        if (distance < nearest) {
            nearest = distance;
            entry = { x: point.x, y: point.y };
        }
    }
    return entry;
}
function pullOntoCrowbar(foe, tip) {
    const body = foe.body;
    const inset = SPIKE.impale.bodyInset;
    const dx = tip.x - Phaser.Math.Clamp(tip.x, body.left + inset, body.right - inset);
    let dy = tip.y - Phaser.Math.Clamp(tip.y, body.top + inset, body.bottom - inset);
    if (isGrounded(foe)) dy = 0;
    if (!dx && !dy) return;
    body.reset(foe.x + dx, foe.y + dy);
    foe.lastFrameBottom = body.bottom;
    foe.lastFrameLeft = body.left;
}
function impale(api, scene, player, spike, foe, entry) {
    const speed = Math.hypot(spike.vx, spike.vy) || 1;
    const tip = { x: entry.x + spike.vx / speed * SPIKE.impale.depth, y: entry.y + spike.vy / speed * SPIKE.impale.depth };
    pullOntoCrowbar(foe, tip);
    const landed = api.landHit(scene, player, foe, {
        ability: true,
        ...SPIKE.hit,
        direction: { x: spike.facing, y: 1 },
        knockback: impaleLaunch(spike.facing),
        landPush: { side: spike.facing, ratio: 0 }
    });
    if (!landed) {
        recallSpike(scene, spike);
        return;
    }
    api.applyStun(scene, foe, SPIKE.impale.stunMs);
    spike.phase = 'impaled';
    spike.impaled = true;
    spike.victim = foe;
    spike.releaseAt = scene.time.now + SPIKE.impale.stunMs;
    const half = spike.sprite.displayWidth / 2;
    const center = { x: tip.x - spike.vx / speed * half, y: tip.y - spike.vy / speed * half };
    spike.offset = { x: center.x - foe.x, y: center.y - foe.y };
    spike.sprite.setPosition(center.x, center.y);
}
function updateImpaledCrowbar(scene, spike) {
    const foe = spike.victim;
    if (!foe?.active || scene.time.now >= spike.releaseAt) {
        recallSpike(scene, spike);
        return;
    }
    spike.sprite.setPosition(foe.x + spike.offset.x, foe.y + spike.offset.y);
    if (!spike.hitGround && isGrounded(foe)) {
        spike.hitGround = true;
        scene.sound.play('spikeimpact');
    }
}
function spikeCrowbar(api, scene, player) {
    if (crowbarOut(player)) return;
    if (player.hitstun || player.freeze || player.activeGrab || player.grabbedBy || player.isUsingSideAbility) return;
    let facingPart;
    if (player.flipX) {
        facingPart = -1;
    } else {
        facingPart = 1;
    }
    const facing = player.lastDir.x || facingPart;
    const length = Math.hypot(SPIKE.aim.x, SPIKE.aim.y);
    const dir  = { x: facing * SPIKE.aim.x / length, y: SPIKE.aim.y / length };
    const sprite = scene.add.image(player.x + dir.x * SPIKE.spawn, player.y + dir.y * SPIKE.spawn, 'lilcrowbar') .setScale(SPIKE.scale).setRotation(Math.atan2(dir.y, dir.x) + SPIKE.spriteAngle);
    applySkin(sprite, player.skin);
    scene.objs.add(sprite);
    player.spike = { 
        sprite,
        phase: 'flying',
        vx: dir.x * SPIKE.speed,
        vy: dir.y * SPIKE.speed,
        speed: 0,
        outFor: 0,
        hasHit: false,
        facing
    };
    
    let recoilScale;
    if (isGrounded(player) || overAnyPlatform(scene, player)) {
        recoilScale = 1;
    } else {
        recoilScale = SPIKE.voidRecoilScale;
    }
    player.setVelocityX(-dir.x * SPIKE.recoil.push * recoilScale);
    player.setVelocityY(Math.min(player.body.velocity.y, -dir.y * SPIKE.recoil.lift * recoilScale));
    player.ignoreJumpRelease = true;
    scene.sound.play('swosh');
}
function recallSpike(scene, spike) {
    spike.phase = 'returning';
    spike.speed = SPIKE.returnSpeed;
    scene.sound.play('whoosh');
}
function updateFlyingCrowbar(api, scene, player, spike, seconds) {
    const sprite = spike.sprite;
    const from = { x: sprite.x, y: sprite.y };
    const to = { x: from.x + spike.vx * seconds, y: from.y + spike.vy * seconds };
    if (!spike.hasHit) {
        const path = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
        for (const foe of api.getEnemies(scene, player)) {
            const body = foe.body;
            if (!body?.enable || api.isInvincible(foe)) continue;
            const pad = SPIKE.hitPad;
            const reach = new Phaser.Geom.Rectangle(body.x - pad, body.y - pad, body.width + pad * 2, body.height + pad * 2);
            if (!Phaser.Geom.Intersects.LineToRectangle(path, reach)) continue;
            spike.hasHit = true;
            if (api.deflects(scene, foe, player, SPIKE.hit.damage)) {
                recallSpike(scene, spike);
                return;
            }
            foe.flash?.();
            impale(api, scene, player, spike, foe, pathEntry(path, reach));
            return;
        }
    }
    for (const platform of api.getMapPlatforms(scene)) {
        const body = platform.body;
        const overX = to.x >= body.left && to.x <= body.right;
        if (overX && from.y <= body.top && to.y >= body.top) {
            sprite.setPosition(to.x, body.top);
            spike.phase = 'stuck';
            const burst = SPIKE.burst;
            api.spawnDirtBurst(scene, to.x, body.top, burst.count, burst.minSize, burst.maxSize, 1, burst.colors);
            scene.sound.play('spikeimpact');
            return;
        }
    }
    sprite.setPosition(to.x, to.y);
    const out = SPIKE.out;
    if (to.x < out.left || to.x > out.right || to.y > out.bottom) recallSpike(scene, spike);
}
function updateReturningCrowbar(player, spike, seconds) {
    const sprite = spike.sprite;
    const dx = player.x - sprite.x;
    const dy = player.y - sprite.y;
    const distance = Math.hypot(dx, dy) || 1;
    spike.speed = Math.min(SPIKE.returnMaxSpeed, spike.speed + SPIKE.returnAccel * seconds);
    const step = spike.speed * seconds;
    if (distance <= Math.max(SPIKE.catchDistance, step)) {
        cancelSpike(player);
        return;
    }
    sprite.setPosition(sprite.x + dx / distance * step, sprite.y + dy / distance * step);
    sprite.rotation += SPIKE.returnSpin * seconds;
}
function updateSpike(api, scene, player) {
    const spike = player.spike;
    if (!spike) return;
    if (!spike.sprite.active) {
        cancelSpike(player);
        return;
    }
    let change;
    if (isHitFrozen(scene, player)) {
        change = 0;
    } else {
        change = scene.game.loop.delta;
    }
    const seconds = change / 1000;
    spike.outFor += change;
    if (spike.phase === 'impaled') {
        updateImpaledCrowbar(scene, spike);
        return;
    }
    if (spike.phase !== 'returning' && spike.outFor >= SPIKE.returnAfterMs) recallSpike(scene, spike);
    if (spike.phase === 'flying') {
        updateFlyingCrowbar(api, scene, player, spike, seconds);
    } else if (spike.phase === 'stuck') {
        const distance = Math.hypot(player.x - spike.sprite.x, player.y - spike.sprite.y);
        if (distance <= SPIKE.catchDistance) cancelSpike(player);
    } else if (spike.phase === 'returning') {
        updateReturningCrowbar(player, spike, seconds);
    }
}    
function neutralAbility(api, scene, player) {
    
    if (player.hitstun || player.freeze || player.activeGrab || player.grabbedBy || player.isUsingSideAbility) return;
    if (!isGrounded(player)) {
        spikeCrowbar(api, scene, player);
        return;
    }
    if (crowbarOut(player)) return;
    let facingPart2;
    if (player.flipX) {
        facingPart2 = -1;
    } else {
        facingPart2 = 1;
    }
    const facing = player.lastDir.x || facingPart2;
    const base = { x: player.x + facing * VAULT.plantAhead, y: player.body.bottom + VAULT.sink };
    let origin;
    if (facing > 0) {
        origin = 1;
    } else {
        origin = 0;
    }
    const pole = scene.add.image(base.x, base.y, 'lilcrowbar')
        .setScale(VAULT.scale)
        .setFlipX(facing < 0)
        .setOrigin(origin, VAULT.originY)
        .setRotation(facing * VAULT.plantAngle)
        .setDepth((player.depth ?? 5) + VAULT.depthOffset);
    applySkin(pole, player.skin);
    scene.objs.add(pole);
    player.vault = { phase: 'plant', start: scene.time.now, facing, pole };
    player.moveSpeedScale = 0;
    player.canAttack = false;
    player.setVelocityX(0);
    scene.sound.play('swosh');
    api.spawnDirtBurst(scene, base.x, player.body.bottom, 8, 3, 6, 1);
}

function freeVaulter(player) {
    player.moveSpeedScale = 1;
    player.canAttack = true;
}

function releasePole(vault) {
    const { pole } = vault;
    const center = pole.getCenter();
    pole.setOrigin(0.5).setPosition(center.x, center.y);
    vault.phase = 'return';
    vault.releasedAt = pole.scene.time.now;
    vault.velocity = { x: vault.facing * VAULT.returnOut.x, y: -VAULT.returnOut.y };
}

function launchVault(scene, player, vault) {
    freeVaulter(player);
    player.setVelocity(vault.facing * VAULT.forward, -VAULT.launch);
    player.ignoreJumpRelease = true;
    kickSquash(player, SQUASH.jump);
    scene.sound.play('swosh');
    releasePole(vault);
}

function endVault(player) {
    player.vault?.pole.destroy();
    player.vault = null;
}

function updateVault(scene, player) {
    if (player.ignoreJumpRelease && (player.body.velocity.y >= 0 || player.hitstun)) player.ignoreJumpRelease = false;
    const vault = player.vault;
    if (!vault) return;
    if (!player.active || player.eliminated) {
        endVault(player);
        return;
    }
    const elapsed = scene.time.now - vault.start;
    if (vault.phase !== 'return') {
        if (player.hitstun || player.grabbedBy) {
            freeVaulter(player);
            releasePole(vault);
            return;
        }
        player.setVelocityX(0);
        if (elapsed >= VAULT.plantMs) {
            const t = Math.min(1, (elapsed - VAULT.plantMs) / VAULT.tipMs);
            const angle = VAULT.plantAngle + (VAULT.tipAngle - VAULT.plantAngle) * t * t;
            vault.pole.setRotation(vault.facing * angle);
            vault.phase = 'tip';
            if (t >= 1) launchVault(scene, player, vault);
        }
        return;
    }
    const dt = scene.game.loop.delta / 1000;
    const pole = vault.pole;
    const dx = player.x - pole.x;
    const dy = player.y - pole.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance <= VAULT.catchDistance && scene.time.now - vault.releasedAt >= VAULT.catchAfterMs) {
        endVault(player);
        return;
    }
    const steer = Math.min(1, (scene.time.now - vault.releasedAt) / VAULT.curveMs);
    const pull = Math.min(1, VAULT.homing * steer * steer * dt);
    vault.velocity.x += (dx / distance * VAULT.returnSpeed - vault.velocity.x) * pull;
    vault.velocity.y += (dy / distance * VAULT.returnSpeed - vault.velocity.y) * pull;
    pole.setPosition(pole.x + vault.velocity.x * dt, pole.y + vault.velocity.y * dt);
    pole.setRotation(pole.rotation - vault.facing * VAULT.returnSpin * scene.game.loop.delta);
}
const GRAB_WINDUP_MS = 500;
const GRAB_ATTACK_LOCK_EXTRA_MS = 600;
const GRAB_BLOCK_PUNISH = { windowMs: 600, windupMs: 200 };

function grabWindupMs(attacker, currentTime) {
    if (currentTime - (attacker.lastBlockedHitAt ?? -Infinity) <= GRAB_BLOCK_PUNISH.windowMs) {
        return GRAB_BLOCK_PUNISH.windupMs;
    }
    return GRAB_WINDUP_MS;
}
const GRAB_RETRACT_MS = 120;
const GRAB_MOVE_SPEED_SCALE = 0.25;
const GRAB_WINDUP_SPEED_SCALE = 0.15;
const GRAB_AIM = { originX: 62 / 200, originY: 98 / 200, tip: { x: -42, y: -3 } };
function tryGrab(api, scene, attacker, target, direction, currentTime, animKey = 'crowbargrab') {
    //Exclusive to the crowbarman, this attack initiates a grab on the target
    //When the target is grabbed, they are unable to move or attack, they will be hooked on the crowbar for 3 seconds before released
    //However, if the attacker presses the attack button again, they will swing the target away with a strong knockback
    //Longest range but weakest attack in the game, however it can easily turn the tides of a match.
    const dtapDelay = 250;
    const grabCD = attacker.dirAbilityCooldown;
    if (attacker.hitstun || attacker.freeze) return;
    if (currentTime < attacker.nextSideAbilityTime) return;

    if (currentTime - attacker.lastTap[direction] < dtapDelay || attacker.isBot) {
        let mode;
        if (direction === 'up' || direction === 'down') {
            mode = direction;
        } else {
            mode = 'side';
        }
        let facing;
        if (mode === 'side') {
            if (direction === 'left') {
                facing = -1;
            } else {
                facing = 1;
            }
        } else {
            facing = attacker.lastDir.x || attacker.facingX || 1;
        }
        const reach = GRAB_REACH[mode];
        const windupMs = grabWindupMs(attacker, currentTime);

        api.setAttackSprite(attacker, animKey);
        attacker.atk.anims.timeScale = GRAB_WINDUP_MS / windupMs;
        if (mode !== 'side') {
            attacker.atkAngleOverride = reach.spriteAngle * facing;
            attacker.atk.setAngle(attacker.atkAngleOverride);
        }
        attacker.isUsingSideAbility = true
        attacker.isUsingSideAbility = false;
        api.startSideAbilityCooldown(attacker, currentTime, grabCD);
        attacker.canAttack = false;
        attacker.grabWindingUp = true;
        if (isGrounded(attacker)) attacker.setVelocityX(attacker.body.velocity.x * GRAB_WINDUP_SPEED_SCALE);

        let interrupted = false;
        const unlockAim = api.lockAimDuringWindup(attacker);
        const removeInterruptCheck = api.addSceneUpdateListener(scene, () => {
            if (attacker.hitstun) interrupted = true;
        });
        scene.time.delayedCall(windupMs + GRAB_ATTACK_LOCK_EXTRA_MS, () => {
            attacker.canAttack = true;
        });
        scene.time.delayedCall(windupMs, () => {
            attacker.atk.anims.timeScale = 1;
            attacker.grabWindingUp = false;
            removeInterruptCheck();
            unlockAim();
            if (interrupted) {
                attacker.atkAngleOverride = null;
                api.hideAttackSprite(attacker);
                return;
            }
            const grabAnimPlaying = attacker.atk.anims.isPlaying && attacker.atk.anims.currentAnim?.key === animKey;

            //canAttack is already off for the windup, so skip that check; the interrupt check covers hitstun.
            const grabLands = api.attackIsElligible(attacker, target, 200, { ignoreCanAttack: true, ...reach.bypass });
            attacker.attackBypassesHitstun = false;
            api.damagePlanksInAttack(attacker, 0.03 * api.getAttackDamageScale(attacker));
            if (grabLands) {
                const side = Math.sign(target.x - attacker.x) || facing;
                let grabOffset;
                if (mode === 'side') {
                    grabOffset = { x: side * 150, y: Math.min(target.y - attacker.y, 0) };
                } else {
                    grabOffset = { x: side * reach.hold.x, y: reach.hold.y };
                }
                target.hitstunUntil = 3000 + scene.time.now;
                target.willDecelerate = false;
                target.freezeUntil = scene.time.now - 1;
                attacker.freezeUntil = scene.time.now - 1;
                attacker.willDecelerate = true;
                attacker.comboTimer = 600;
                target.KBmultiplier += 0.03 * api.getAttackDamageScale(attacker) * SIDE_ABILITY_POWER;
                //weak damage, but the target is grabbed and unable to move or attack for 3 seconds
                scene.sound.play('grab');
                target.body.allowGravity = false;
                target.setVelocity(0, 0);
                target.grabbedBy = attacker;
                attacker.activeGrab = {
                    target,
                    offset: grabOffset,
                    atkOffset: {
                        x: attacker.atk.x - attacker.x,
                        y: attacker.atk.y - attacker.y
                    },
                    direction: facing,
                    mode,
                    atkFlipX: attacker.atk.flipX,
                    atkAngle: attacker.atk.angle,
                    aim: GRAB_AIM,
                    releaseEvent: scene.time.delayedCall(3000, () => releaseGrab(api, scene, attacker, scene.time.now, false))
                };
                attacker.atkAngleOverride = null;
                const holdGrabPose = () => {
                    if (attacker.activeGrab && attacker.activeGrab.target === target) {
                        attacker.atk.setVisible(true);
                        attacker.atk.setFrame(6);
                        attacker.atk.stop();
                    }
                };
                if (grabAnimPlaying) {
                    attacker.atk.once(`animationcomplete-${animKey}`, holdGrabPose);
                } else {
                    holdGrabPose();
                }

                attacker.combo = 0;
                attacker.comboTimer = 0;
            } else {
                const sequence = attacker.attackSequence;
                const grabPose = attacker.atkPose;
                const missGrab = () => {
                    scene.sound.play('miss');
                    if (attacker.attackSequence !== sequence) {
                        attacker.atkAngleOverride = null;
                        return;
                    }
                    attacker.isAttacking = true;
                    attacker.atkPose = grabPose;
                    attacker.atk.setVisible(true);
                    attacker.atk.once(`animationcomplete-${animKey}`, () => {
                        attacker.atkAngleOverride = null;
                        if (attacker.attackSequence !== sequence) return;
                        attacker.isAttacking = false;
                        attacker.atkPose = null;
                        api.hideAttackSprite(attacker);
                    });
                    attacker.atk.playReverse({ key: animKey, duration: GRAB_RETRACT_MS });
                };
                if (grabAnimPlaying) {
                    attacker.atk.once(`animationcomplete-${animKey}`, missGrab);
                } else {
                    missGrab();
                }
            }

            if (attacker.revokeAggressorStun) scene.time.removeEvent(attacker.revokeAggressorStun);
            if (target.revokeVictimStun) scene.time.removeEvent(target.revokeVictimStun);
            scene.time.delayedCall(1000, () => {
                if (!target.grabbedBy) target.willDecelerate = true;
            });
        });
    }
    attacker.lastTap[direction] = currentTime;

}
const GRAB_REACH = {
    side: { bypass: {} },
    up: { spriteAngle: -60, bypass: { direction: { x: 0, y: -1 }, minDot: 0.3 }, hold: { x: 50, y: -140 } },
    down: { spriteAngle: 60, bypass: { direction: { x: 0, y: 1 }, minDot: 0.3, allowTargetBelow: true }, hold: { x: 70, y: 110 } }
};

const GRAB_SPIN = {
    hooks: [[13, 98], [64, 143], [157, 135], [190, 98], [141, 65], [52, 61], [13, 98]],
    behindFrames: [4, 5],
    launchFrame: 6,
    maxMs: 800,
    verticalAngle: 90,
    verticalClearance: 6,
    hit: {
        damage: 0.04,
        hitstun: 500,
        hitFreeze: 60,
        knockback: { x: 1000, y: 600, growth: false },
        unblockable: true
    },
    verticalKnockback: { x: 300, y: 950, growth: false },
    growthAt100: 0.5,
    whoosh: { key: 'whoosh', rate: 0.6 },
    attackLockMs: 2000
};

function dropGrab(api, scene, attacker, currentTime, hide = true) {
    const grab = attacker.activeGrab;
    const target = grab.target;
    if (grab.releaseEvent) grab.releaseEvent.remove(false);
    grab.cleanup?.();
    attacker.activeGrab = null;
    target.grabbedBy = null;
    target.body.allowGravity = true;
    target.hitstunUntil = 0;
    target.freezeUntil = 0;
    target.willDecelerate = true;
    if (hide) {
        attacker.atk.setAngle(0);
        api.hideAttackSprite(attacker);
    }
    api.startSideAbilityCooldown(attacker, currentTime, attacker.dirAbilityCooldown);
    return target;
}

function releaseGrab(api, scene, attacker, currentTime, fling = true) {
    const grab = attacker.activeGrab;
    if (!grab || grab.spin) return false;
    if (fling) {
        startGrabSpin(api, scene, attacker);
        return true;
    }
    dropGrab(api, scene, attacker, currentTime).setVelocity(0, 0);
    return true;
}

function startGrabSpin(api, scene, attacker) {
    const grab = attacker.activeGrab;
    const target = grab.target;
    if (grab.releaseEvent) grab.releaseEvent.remove(false);
    grab.releaseEvent = null;
    let flip = target.x > attacker.x;
    const depth = target.depth;
    let animKey = 'crowbargrabspin';
    let angle = 0;
    if (grab.mode === 'up' || grab.mode === 'down') {
        animKey = 'crowbargrabspintwice';
        flip = grab.direction < 0;
        angle = GRAB_SPIN.verticalAngle;
        if (grab.mode === 'down') angle = -angle;
        if (flip) angle = -angle;
    }
    grab.spin = { flip, angle, startedAt: scene.time.now, lastHitAt: attacker.lastHitAt, animKey };
    target.hitstunUntil = scene.time.now + GRAB_SPIN.maxMs + 100;
    attacker.attackLockedUntil = scene.time.now + GRAB_SPIN.attackLockMs;
    attacker.isAttacking = true;
    attacker.canAttack = false;
    grab.cleanup = () => {
        target.setDepth(depth);
        attacker.isAttacking = false;
        attacker.canAttack = true;
    };
    attacker.atk.setOrigin(0.5).setAngle(angle).setScale(1).setFlipX(flip).setVisible(true);
    attacker.atk.play(animKey, true);
    grab.follow = () => followGrabSpin(api, scene, attacker);
    grab.follow();
}

function followGrabSpin(api, scene, attacker) {
    const grab = attacker.activeGrab;
    const { target, spin } = grab;
    const now = scene.time.now;
    if (attacker.lastHitAt !== spin.lastHitAt) {
        dropGrab(api, scene, attacker, now);
        return;
    }
    const atk = attacker.atk;
    atk.setPosition(attacker.x, attacker.y);
    const frame = Phaser.Math.Clamp(Number(atk.frame.name) || 0, 0, GRAB_SPIN.hooks.length - 1);
    const [hookX, hookY] = GRAB_SPIN.hooks[frame];
    let offsetXPart;
    if (spin.flip) {
        offsetXPart = 200 - hookX;
    } else {
        offsetXPart = hookX;
    }
    const offsetX = offsetXPart - 100;
    const offsetY = hookY - 100;
    const radians = Phaser.Math.DegToRad(spin.angle);
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    atk.setAngle(spin.angle);
    let heldY = attacker.y + offsetX * sin + offsetY * cos;
    if (isGrounded(attacker)) heldY = Math.min(heldY, attacker.body.bottom - (target.body.bottom - target.y));
    target.setPosition(attacker.x + offsetX * cos - offsetY * sin, heldY);
    target.setVelocity(0, 0);
    target.body.allowGravity = false;
    let setDepthArg;
    if (GRAB_SPIN.behindFrames.includes(frame)) {
        setDepthArg = -0.01;
    } else {
        setDepthArg = 0.01;
    }
    target.setDepth(attacker.depth + setDepthArg);
    const lastFrame = atk.anims.currentAnim?.key === spin.animKey && atk.anims.currentFrame?.isLast;
    if ((lastFrame && frame >= GRAB_SPIN.launchFrame) || now - spin.startedAt > GRAB_SPIN.maxMs) launchFromSpin(api, scene, attacker);
}

function launchFromSpin(api, scene, attacker) {
    const grab = attacker.activeGrab;
    let side;
    if (grab.spin.flip) {
        side = 1;
    } else {
        side = -1;
    }
    const mode = grab.mode ?? 'side';
    const animKey = grab.spin.animKey;
    const spinAngle = grab.spin.angle;
    const target = dropGrab(api, scene, attacker, scene.time.now, false);
    const putAway = () => {
        attacker.atk.setAngle(0);
        api.hideAttackSprite(attacker);
    };
    if (attacker.atk.anims.isPlaying && attacker.atk.anims.currentAnim?.key === animKey) {
        attacker.atk.once(`animationcomplete-${animKey}`, putAway);
    } else {
        putAway();
    }
    const holdAtPivot = () => {
        if (!attacker.active || attacker.atk.anims.currentAnim?.key !== animKey || !attacker.atk.anims.isPlaying) {
            scene.events.off('postupdate', holdAtPivot);
            return;
        }
        attacker.atk.setPosition(attacker.x, attacker.y);
        attacker.atk.setAngle(spinAngle);
    };
    scene.events.on('postupdate', holdAtPivot);
    scene.events.once('shutdown', () => scene.events.off('postupdate', holdAtPivot));
    scene.sound.play(GRAB_SPIN.whoosh.key, { rate: GRAB_SPIN.whoosh.rate });
    const flingDirection = attacker.lastDir.x || side;
    if (mode !== 'side') {
        const clearance = (attacker.body.width + target.body.width) / 2 + GRAB_SPIN.verticalClearance;
        target.setPosition(attacker.x + flingDirection * clearance, target.y);
    }
    target.flungAt = scene.time.now;
    const hit = GRAB_SPIN.hit;
    const growth = 1 + GRAB_SPIN.growthAt100 * Math.max(0, target.KBmultiplier - 1);
    let base;
    if (mode === 'side') {
        base = hit.knockback;
    } else {
        base = GRAB_SPIN.verticalKnockback;
    }
    const knockback = { ...base, x: base.x * growth, y: base.y * growth };
    let flingY;
    if (mode === 'up') {
        flingY = 1;
    } else if (mode === 'down') {
        flingY = -1;
    } else {
        flingY = 0;
    }
    let powerValue;
    if (mode === 'side') {
        powerValue = SIDE_ABILITY_POWER;
    } else {
        powerValue = 1;
    }
    api.landHit(scene, attacker, target, {
        ability: true,
        ...hit,
        knockback,
        power: powerValue,
        direction: { x: flingDirection, y: flingY }
    });
}

const SMACK_BAT = {
    windupMs: 1000,
    bounce: { away: 0, height: 130, ms: 2000 },
    holdPastBatMs: 100,
    aimLimits: { up: -80, down: 30 },
    handHeight: 20
};

function batAim(attacker, target, dir) {
    const across = Math.max(1, (target.x - attacker.x) * dir);
    const rise = target.y - (attacker.y - SMACK_BAT.handHeight);
    return Phaser.Math.Clamp(Phaser.Math.RadToDeg(Math.atan2(rise, across)), SMACK_BAT.aimLimits.up, SMACK_BAT.aimLimits.down);
}

function smackBat(api, scene, attacker, target, smack) {
    if (weaponless(attacker)) return false;
    smackAftermath(scene, target, smack.dir, smack.groundTop, SMACK_BAT.bounce);
    const windupMs = SMACK_BAT.windupMs;
    startTumble(target, smack.dir, windupMs + SMACK_BAT.holdPastBatMs);
    target.hitstunUntil = Math.max(target.hitstunUntil ?? 0, scene.time.now + windupMs + SMACK_BAT.holdPastBatMs);
    attacker.facingX = smack.dir;
    const releaseCharge = api.playChargeWindup(scene, attacker, windupMs);
    attacker.freezeUntil = Math.max(attacker.freezeUntil ?? 0, scene.time.now + windupMs);
    scene.time.delayedCall(windupMs, () => {
        const crashAngle = releaseCharge();
        if (!attacker.active || attacker.hitstun || weaponless(attacker)) return;
        const swingAngle = batAim(attacker, target, smack.dir) * smack.dir;
        attacker.lastDir = { x: smack.dir, y: 0 };
        attacker.atkAngleOverride = swingAngle;
        api.setAttackSprite(attacker, 'crowbaratk');
        attacker.atk.setAngle(swingAngle);
        if (crashAngle === null) {
            attacker.atk.once('animationcomplete-crowbaratk', () => {
                attacker.atkAngleOverride = null;
            });
        } else {
            api.crashFromCharge(scene, attacker, crashAngle, swingAngle);
        }
        if (!target.active || target.eliminated) return;
        api.landHit(scene, attacker, target, {
            ...api.STANDARD_HITS.finisher,
            unblockable: true,
            direction: { x: smack.dir, y: 0 }
        });
    });
    return true;
}

const isDemolitionist = player => player.variant === 'DEMOLITIONIST';

function byVariant(hooker, demolitionist) {
    return (api, scene, player, ...rest) => {
        if (isDemolitionist(player)) {
            return demolitionist(api, scene, player, ...rest);
        }
        return hooker(api, scene, player, ...rest);
    };
}

export default {
    spikeAnimation: () => 'crowbaratk',
    variantDemoAnimations: {
        HOOKER: ['crowbaratk', 'crowbargrab'],
        DEMOLITIONIST: ['crowbarslam']
    },
    variantDemoIdle: { DEMOLITIONIST: 'bigcrowbarslam' },
    variantDemoAnchors: { DEMOLITIONIST: { x: 35, y: -50, facesRight: true } },
    armColor: 0x1a1a1a,
    impact: { style: 'smallSharp' },
    variantStats: {
        HOOKER: { ledgeHook: { reachX: 300, belowY: 300, anim: 'crowbargrab', throwMs: 120, pullMs: 160, holdFrame: 6 } },
        DEMOLITIONIST: { impact: { style: 'blunt' }, armColor: 0xbe5e00, downslamAirTime: 250, chargeStyle: 'reach', chargePose: 'tuck' }
    },
    variantSmackSlams: { HOOKER: smackBat },
    hitSounds: {
        light: ['crowbarclang1', 'crowbarclang2'],
        finisher: 'crowbarhit'
    },
    handleAttack: byVariant((api, scene, attacker, victim) => {
        if (attacker.activeGrab) {
            releaseGrab(api, scene, attacker, scene.time.now, true);
        } else if (!weaponless(attacker)) {
            api.tryAttack(scene, attacker, victim, 'crowbaratk', 'crowbaratk');
        }
    }, demolitionist.handleAttack),
    aerialVariants: ['HOOKER'],
    upAbilityVariants: ['HOOKER', 'DEMOLITIONIST'],
    downAbilityVariants: ['HOOKER', 'DEMOLITIONIST'],
    handleDirAbility: byVariant((api, scene, attacker, direction, currentTime, victim) => {
        if (weaponless(attacker)) return;
        tryGrab(api, scene, attacker, victim, direction, currentTime);
    }, demolitionist.handleDirAbility),
    handleNeutralAbility: neutralAbility,
    variantNeutralAbilities: { HOOKER: neutralAbility, DEMOLITIONIST: demolitionist.neutral },
    update: (api, scene, player) => {
        if (isDemolitionist(player)) demolitionist.update(api, scene, player);
        else {
            if (player.respawnFalling && !player.spikeRespawnSeen) cancelSpike(player);
            player.spikeRespawnSeen = player.respawnFalling;
            if (!player.vault) {
                if (player.grabWindingUp) {
                    player.moveSpeedScale = GRAB_WINDUP_SPEED_SCALE;
                } else if (player.activeGrab) {
                    player.moveSpeedScale = GRAB_MOVE_SPEED_SCALE;
                } else {
                    player.moveSpeedScale = 1;
                }
            }
            updateVault(scene, player);
            updateSpike(api, scene, player);
            player.weaponHiddenByMove = weaponless(player);
            if (weaponless(player)) player.nextAttackTime = Math.max(player.nextAttackTime ?? 0, scene.time.now + SPIKE.impale.attackLockMs);
        }
    },
    onDownslam: (api, scene, player) => {
        if (isDemolitionist(player)) demolitionist.onDownslam(api, scene, player);
    },
    onMatchEnd: (scene, player) => {
        if (isDemolitionist(player)) demolitionist.onMatchEnd(scene, player);
        else {
            endVault(player);
            cancelSpike(player);
            player.ignoreJumpRelease = false;
        }
    },
    handleHorizantalLightAttack: byVariant((api, scene, attacker, victim) =>
        weaponless(attacker) || lightAttack(api, scene, attacker, victim, 0.6, 1, 600), demolitionist.sideLightAttack),
    handleDownLightAttack: byVariant((api, scene, attacker, victim) =>
        weaponless(attacker) || lightAttack(api, scene, attacker, victim, 0, 2, 300), demolitionist.downLightAttack),
    handleUpLightAttack: byVariant((api, scene, attacker, victim) =>
        weaponless(attacker) || lightAttack(api, scene, attacker, victim, 0, 0.88, 300), demolitionist.upLightAttack)
};
