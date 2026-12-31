// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { isGrounded } from '../combat/pin.js';
import { applySkin } from '../combat/skins.js';
import { SIDE_ABILITY_POWER } from '../gameSettings.js';
import { smackHitSpec, smackAftermath, startUpLightAttackArc, UP_LIGHT_ATTACK_RANGE } from '../combat/universalMoves.js';
import {
    findPryCorner,
    announceWedge,
    tryNotch,
    notchesFaded,
    relaxNotches,
    clearNotches,
    releaseBar,
    buildBar,
    barTop,
    hookFlipped,
    launchPlatform,
    updateFlight,
    abandonFlight
} from './superPry.js';

const ANCHORED = { speedScale: 0.6, jumpScale: 0.8 };
const BUSY_SPEED_SCALE = 0.3;

const TAPE = {
    shoulder: { x: 6, y: 4 },
    armLength: 50,
    caseOrigin: { x: 1 / 75, y: 33 / 60 },
    stripLength: 700,
    stripHeight: 3,
    hitReach: 34,
    latchWindow: 70,
    cancelEndlagMs: 150,
    extendRate: 1.6,
    ratchetVolume: 1,
    snapRate: 2.4
};

const PUNCH = {
    length: 250,
    chargedReachScale: 1.7,
    extendMs: 300 / 1.4,
    cycleMs: 1000 / 1.4,
    minRetractMs: 100 / 1.4,
    parriedRetractScale: 0.25,
    recoil: { push: 650, lift: 200, lockMs: 250 },
    hit: {
        damage: 0.06,
        plankDamage: 0.13,
        hitstun: 450,
        hitFreeze: 80,
        sound: 'light',
        knockback: { x: 560, y: 220, growthPower: 1.5 },
        decelerateAfter: 700
    }
};

const ARM_SHAKE = {
    ms: 500,
    keys: [
        { at: 0, deg: 0 },
        { at: 0.08, deg: 20 },
        { at: 0.24, deg: -10 },
        { at: 0.4, deg: 20 },
        { at: 0.56, deg: -10 },
        { at: 0.72, deg: 20 },
        { at: 0.86, deg: -10 },
        { at: 1, deg: 0 }
    ]
};

function startArmShake(scene, player, d) {
    const now = scene.time.now;
    d.armShakeAt = now;
    d.tape.readyAt = Math.max(d.tape.readyAt ?? 0, now + ARM_SHAKE.ms);
    player.nextAttackTime = Math.max(player.nextAttackTime ?? 0, now + ARM_SHAKE.ms);
}

function armShakeDegrees(scene, d) {
    if (d.armShakeAt === undefined) return 0;
    const t = (scene.time.now - d.armShakeAt) / ARM_SHAKE.ms;
    if (t < 0 || t >= 1) return 0;
    const keys = ARM_SHAKE.keys;
    for (let i = 1; i < keys.length; i++) {
        if (t > keys[i].at) continue;
        const from = keys[i - 1];
        const to = keys[i];
        const local = Phaser.Math.Easing.Sine.InOut((t - from.at) / (to.at - from.at));
        return Phaser.Math.Linear(from.deg, to.deg, local);
    }
    return 0;
}

const LIGHT_ATTACK = {
    outMs: 60,
    holdMs: 50,
    inMs: 110,
    cooldownMs: 200,
    damage: 0.035,
    hitFreeze: 80,
    lineReach: 32,
    kinds: {
        up: { length: UP_LIGHT_ATTACK_RANGE, dir: () => ({ x: 0, y: -1 }), kbTime: 300, arc: true },
        down: { length: 170, dir: facing => ({ x: facing, y: 0.12 }), kbTime: 300, knockback: { x: 150, y: -380 }, popUp: true },
        side: { length: 210, dir: facing => ({ x: facing, y: 0 }), kbTime: 600, knockback: { x: 600, y: 500 } }
    }
};

const ZIP = { speed: 1500, arriveDistance: 45, timeoutMs: 700, keepVelocity: 0.25, latchRadius: 50, gripHeight: 50 };

const CROWBAR = {
    origin: { x: 3 / 100, y: 23 / 50 },
    sink: 10,
    plantOffset: 28,
    plantTilt: 0.12,
    backOffset: { x: -30, y: -20 },
    plantMs: 180,
    pickupMs: 250,
    busyMs: 300,
    pickupReach: { x: 55, y: 80 },
    returnSpeed: 1600,
    returnSpin: 0.025,
    catchDistance: 30,
    clangRate: 1.8,
    wedgeClangRate: 1.1
};

const CROWBAR_WALL = { width: 14, height: 87 };

const FLING = { speed: { x: 900, y: 1300 }, gravity: 2600, spin: 0.03, returnMs: 2000, returnFrom: { x: 700, y: 600 } };

const SLAM_SPEED = 3.6;
const SLAM_CLANG_LEAD_MS = 250;
const SLAM_IMPACT_AT = 3000;
const SLAM_PUTBACK_MS = 2000;

function slamTime(at) {
    if (at <= SLAM_IMPACT_AT) return at / SLAM_SPEED;
    return SLAM_IMPACT_AT / SLAM_SPEED + (at - SLAM_IMPACT_AT) / 1000 * SLAM_PUTBACK_MS;
}

const SLAM = {
    origin: { x: 65 / 200, y: 125 / 150 },
    frames: [
        [0, 1], [500, 2], [1000, 3], [1500, 4], [2000, 5], [2500, 6], [3000, 7], [3050, 8],
        [3400, 9], [3500, 10], [3600, 11], [3700, 12], [3780, 13], [3835, 14], [3890, 15], [3945, 16]
    ].map(([at, frame]) => [slamTime(at), frame]),
    soundAtMs: 3000 / SLAM_SPEED - SLAM_CLANG_LEAD_MS,
    swingAtMs: 2500 / SLAM_SPEED,
    impactMs: slamTime(SLAM_IMPACT_AT),
    totalMs: slamTime(4000),
    damage: 0.25,
    reach: { front: 175, back: 10, up: 120, down: 70 },
    dirtOffset: 120,
    invincibleStepMs: 50,
    rushSpeedScale: 2.5,
    recoverSpeedScale: 0.6
};

const DEPTH = { planted: 1.8, back: 1.9, slam: 2.2, strip: 2.3, fist: 2.4, case: 2.5 };

function lerp(min, max, t) {
    return min + (max - min) * t;
}

function stateOf(scene, player) {
    if (player.demolition) return player.demolition;
    const add = object => {
        scene.objs.add(object);
        return object;
    };
    const parts = {
        slam: add(scene.add.sprite(player.x, player.y, 'bigcrowbarslam', 0).setDepth(DEPTH.back)),
        strip: add(scene.add.image(player.x, player.y, 'tapestrip').setOrigin(1, 0.5).setDepth(DEPTH.strip).setVisible(false)),
        fist: add(scene.add.image(player.x, player.y, 'tapefist').setDepth(DEPTH.fist).setVisible(false)),
        tapeCase: add(scene.add.sprite(player.x, player.y, 'tapecast', 0).setDepth(DEPTH.case)),
        crowbar: add(scene.add.image(player.x, player.y, 'bigcrowbar')
            .setOrigin(CROWBAR.origin.x, CROWBAR.origin.y).setDepth(DEPTH.planted).setVisible(false))
    };
    Object.values(parts).forEach(part => applySkin(part, player.skin));
    player.attachedWeapons = [parts.slam, parts.strip, parts.fist, parts.tapeCase];
    player.demolition = {
        parts,
        facing: player.lastDir.x || 1,
        anchored: true,
        busyUntil: 0,
        lockMoveUntil: 0,
        ownsSideAbility: false,
        respawnSeen: false,
        tape: { phase: 'idle', readyAt: 0, nextLightAttackAt: 0, dir: { x: 1, y: 0 }, length: 0 },
        slam: null,
        crowbar: { state: 'back', x: 0, y: 0 },
        pry: null,
        wall: null,
        flight: null,
        snap: scene.sound.add('ratchet', { loop: true, volume: TAPE.ratchetVolume, rate: TAPE.snapRate })
    };
    return player.demolition;
}

function setLooping(sound, on) {
    if (on && !sound.isPlaying) sound.play();
    else if (!on && sound.isPlaying) sound.stop();
}

function shoulderOf(player, facing) {
    return { x: player.x + facing * TAPE.shoulder.x, y: player.y + TAPE.shoulder.y };
}

function mouthOf(player, d, dir) {
    const shoulder = shoulderOf(player, d.facing);
    return { x: shoulder.x + dir.x * TAPE.armLength, y: shoulder.y + dir.y * TAPE.armLength };
}

function normalize(dir) {
    const length = Math.hypot(dir.x, dir.y) || 1;
    return { x: dir.x / length, y: dir.y / length };
}

function distanceToSegment(point, from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSq = dx * dx + dy * dy;
    let t;
    if (lengthSq === 0) {
        t = 0;
    } else {
        t = Phaser.Math.Clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSq, 0, 1);
    }
    return Math.hypot(point.x - (from.x + dx * t), point.y - (from.y + dy * t));
}

function drawTape(scene, player, d) {
    const { tapeCase, strip, fist } = d.parts;
    const tape = d.tape;
    let dir;
    if (tape.phase === 'idle') {
        dir = punchDirection(scene, player, d);
    } else {
        dir = tape.dir;
    }
    const flip = dir.x < 0 || (dir.x === 0 && d.facing < 0);
    const angle = Math.atan2(dir.y, dir.x);
    let turn;
    if (flip) {
        turn = angle - Math.PI;
    } else {
        turn = angle;
    }
    const origin = TAPE.caseOrigin;
    const shoulder = shoulderOf(player, d.facing);

    let originValue;
    if (flip) {
        originValue = 1 - origin.x;
    } else {
        originValue = origin.x;
    }
    let shake = 0;
    if (tape.phase === 'idle') shake = Phaser.Math.DegToRad(armShakeDegrees(scene, d));
    let shakeSide = -1;
    if (flip) shakeSide = 1;
    tapeCase.setFrame(0).setFlipX(flip).setOrigin(originValue, origin.y)
        .setPosition(shoulder.x, shoulder.y).setRotation(turn + shake * shakeSide).setVisible(true);

    const length = Math.min(tape.length, TAPE.stripLength);
    if (tape.phase === 'idle' || length < 1) {
        strip.setVisible(false);
        fist.setVisible(false);
        return;
    }
    const mouth = mouthOf(player, d, dir);
    const tip = { x: mouth.x + dir.x * length, y: mouth.y + dir.y * length };
    strip.setVisible(true).setPosition(tip.x, tip.y).setRotation(angle)
        .setCrop(TAPE.stripLength - length, 0, length, TAPE.stripHeight);
    fist.setVisible(true).setPosition(tip.x, tip.y).setFlipX(flip).setRotation(turn);
}

function slamFrame(elapsed) {
    let frame = 0;
    for (const [at, index] of SLAM.frames) {
        if (elapsed >= at) frame = index;
    }
    if (elapsed >= SLAM.totalMs) {
        return 0;
    }
    return frame;
}

function drawSlam(scene, player, d) {
    const sprite = d.parts.slam;
    if (!d.anchored) {
        sprite.setVisible(false);
        return;
    }
    let facing;
    if (d.slam) {
        facing = d.slam.facing;
    } else {
        facing = d.facing;
    }
    let frame;
    if (d.slam) {
        frame = slamFrame(scene.time.now - d.slam.start);
    } else {
        frame = 0;
    }
    let originValue2;
    if (facing < 0) {
        originValue2 = 1 - SLAM.origin.x;
    } else {
        originValue2 = SLAM.origin.x;
    }
    let depth;
    if (frame === 0) {
        depth = DEPTH.back;
    } else {
        depth = DEPTH.slam;
    }
    sprite.setVisible(true).setFrame(frame).setFlipX(facing < 0)
        .setOrigin(originValue2, SLAM.origin.y)
        .setPosition(player.x, player.y)
        .setDepth(depth);
}

function backPosition(player, d) {
    return { x: player.x + d.facing * CROWBAR.backOffset.x, y: player.y + CROWBAR.backOffset.y };
}

function crowbarGrip(d) {
    return { x: d.crowbar.x, y: d.crowbar.y - ZIP.gripHeight };
}

function enemiesOf(api, scene, player) {
    return api.getEnemies(scene, player).filter(foe => foe.active && !foe.eliminated);
}

function punchDirection(scene, player, d) {
    const input = scene.playerInputs?.[player.slot] ?? {};
    if (input.up && !input.down) return { x: 0, y: -1 };
    if (input.down && !input.up) return { x: 0, y: 1 };
    if (player.lastDir.x === 0 && player.lastDir.y) return { x: 0, y: Math.sign(player.lastDir.y) };
    return { x: d.facing, y: 0 };
}

function handleAttack(api, scene, player) {
    const d = stateOf(scene, player);
    const now = scene.time.now;
    if (player.hitstun || now < d.busyUntil || now < d.tape.readyAt || d.tape.phase === 'retract') return;
    if (now < player.nextAttackTime || isTapeBusy(player)) return;
    const dir = punchDirection(scene, player, d);
    player.nextAttackTime = now + PUNCH.cycleMs;
    scene.sound.play('ratchet', { rate: TAPE.extendRate, volume: TAPE.ratchetVolume });
    scene.sound.play('whoosh', { volume: 0.7 });
    if (!d.anchored) {
        if (dir.y === 0) {
            player.setVelocityX(-dir.x * PUNCH.recoil.push);
            player.setVelocityY(Math.min(player.body.velocity.y, -PUNCH.recoil.lift));
        } else {
            player.setVelocityY(-dir.y * PUNCH.recoil.push);
        }
        player.afterimage = true;
        d.lockMoveUntil = now + PUNCH.recoil.lockMs;
    }
    let aim = PUNCH.length;
    if (api.isChargedAttack(player)) aim = PUNCH.length * PUNCH.chargedReachScale;
    d.tape = { ...d.tape, phase: 'punch', aim, dir, length: 0, startedAt: now, readyAt: now + PUNCH.cycleMs };
}

function lineContact(mouth, dir, point, radius, reach) {
    const offsetX = point.x - mouth.x;
    const offsetY = point.y - mouth.y;
    const along = offsetX * dir.x + offsetY * dir.y;
    const side = Math.abs(offsetX * dir.y - offsetY * dir.x);
    if (side > radius || along < -radius || along > reach + radius) return null;
    return Phaser.Math.Clamp(along, 0, reach);
}

function boxContact(mouth, dir, box, reach) {
    let near = 0;
    let far = reach;
    for (const [origin, step, min, max] of [[mouth.x, dir.x, box.left, box.right], [mouth.y, dir.y, box.top, box.bottom]]) {
        if (Math.abs(step) < 1e-6) {
            if (origin < min || origin > max) return null;
            continue;
        }
        const enter = (min - origin) / step;
        const exit = (max - origin) / step;
        near = Math.max(near, Math.min(enter, exit));
        far = Math.min(far, Math.max(enter, exit));
        if (near > far) return null;
    }
    return near;
}

function tapeReach(tape) {
    return Math.max(TAPE_REACH, (tape?.aim ?? 0) + TAPE.armLength);
}

function firstContact(api, scene, player, d, mouth, reach) {
    const tape = d.tape;
    let best = null;
    for (const plank of scene.planks?.getChildren() ?? []) {
        if (!plank.active || !plank.body?.enable || plank === d.wall) continue;
        const at = boxContact(mouth, tape.dir, plank.body, reach);
        if (at !== null && (!best || at < best.at)) best = { at, plank };
    }
    for (const foe of enemiesOf(api, scene, player)) {
        const at = lineContact(mouth, tape.dir, foe, TAPE.hitReach, reach);
        if (at === null || (best && at >= best.at)) continue;
        if (!api.attackIsElligible(player, foe, tapeReach(tape) + TAPE.hitReach,
            { ignoreCanAttack: true, ignoreFacing: true, silent: true })) continue;
        best = { at, foe };
    }
    if (d.crowbar.state === 'planted') {
        const at = lineContact(mouth, tape.dir, crowbarGrip(d), ZIP.latchRadius, reach);
        if (at !== null && tape.aim - at <= TAPE.latchWindow && (!best || at < best.at)) {
            best = { at, grip: crowbarGrip(d) };
        }
    }
    return best;
}

function updatePunch(api, scene, player, d) {
    const tape = d.tape;
    if (player.hitstun) {
        startRetract(scene, player, d, TAPE.cancelEndlagMs);
        return;
    }
    const reach = Math.min(tape.aim, tape.length + tape.aim / PUNCH.extendMs * scene.game.loop.delta);
    const contact = firstContact(api, scene, player, d, mouthOf(player, d, tape.dir), reach);
    if (contact?.grip) {
        tape.length = contact.at;
        startZip(scene, player, d, contact.grip);
        return;
    }
    if (contact?.plank) {
        tape.length = contact.at;
        api.damagePlank(scene, contact.plank, PUNCH.hit.plankDamage * api.getAttackDamageScale(player));
        api.playHitSound(scene, player, PUNCH.hit.sound);
        finishPunch(scene, player, d, true);
        return;
    }
    if (contact) {
        tape.length = contact.at;
        player.pendingCounter = null;
        const hit = punchFoe(api, scene, player, contact.foe, tape.dir);
        if (player.pendingCounter) {
            parryPunch(scene, player, d);
            return;
        }
        finishPunch(scene, player, d, hit);
        return;
    }
    tape.length = reach;
    if (reach < tape.aim) return;
    const stunned = enemiesOf(api, scene, player).find(foe => api.punishesBlockStun(player, foe, tape.dir));
    let hit = false;
    if (stunned) hit = punchFoe(api, scene, player, stunned, tape.dir);
    finishPunch(scene, player, d, hit);
}

function finishPunch(scene, player, d, hit) {
    if (!hit) scene.sound.play('miss');
    const readyAt = d.tape.readyAt;
    startRetract(scene, player, d, Math.max(PUNCH.minRetractMs, readyAt - scene.time.now));
    d.tape.readyAt = Math.max(readyAt, d.tape.readyAt);
    d.tape.shakeOnReturn = true;
}

function parryPunch(scene, player, d) {
    const remaining = Math.max(PUNCH.minRetractMs, d.tape.readyAt - scene.time.now);
    startRetract(scene, player, d, remaining * PUNCH.parriedRetractScale);
    d.tape.parried = true;
    d.tape.shakeOnReturn = true;
}

function punchFoe(api, scene, player, foe, dir) {
    if (!api.attackIsElligible(player, foe, tapeReach(player.demolition.tape) + TAPE.hitReach,
        { ignoreCanAttack: true, ignoreFacing: true, direction: dir })) return false;
    return api.landHit(scene, player, foe, { ...PUNCH.hit, direction: dir, deferCounter: true });
}

function startRetract(scene, player, d, duration) {
    const now = scene.time.now;
    let phaseValue;
    if (d.tape.length > 0) {
        phaseValue = 'retract';
    } else {
        phaseValue = 'idle';
    }
    d.tape = {
        ...d.tape,
        parried: false,
        shakeOnReturn: false,
        phase: phaseValue,
        from: d.tape.length,
        retractStart: now,
        retractMs: duration,
        readyAt: now + duration
    };
}

function updateRetract(api, scene, player, d) {
    const tape = d.tape;
    const t = Phaser.Math.Clamp((scene.time.now - tape.retractStart) / tape.retractMs, 0, 1);
    tape.length = tape.from * (1 - t * t);
    setLooping(d.snap, t < 1);
    if (t >= 1) {
        tape.phase = 'idle';
        tape.length = 0;
        if (tape.shakeOnReturn) startArmShake(scene, player, d);
        tape.shakeOnReturn = false;
        if (tape.parried) {
            tape.parried = false;
            api.releaseCounter(scene, player);
        }
    }
}

function startZip(scene, player, d, grip) {
    scene.sound.play('grab');
    d.tape.phase = 'zip';
    d.tape.zipUntil = scene.time.now + ZIP.timeoutMs;
    d.tape.zipTarget = grip;
    player.body.allowGravity = false;
}

function endZip(scene, player, d) {
    player.body.allowGravity = true;
    player.setVelocity(player.body.velocity.x * ZIP.keepVelocity, player.body.velocity.y * ZIP.keepVelocity);
    startRetract(scene, player, d, TAPE.cancelEndlagMs);
}

function updateZip(scene, player, d) {
    const tape = d.tape;
    const target = tape.zipTarget;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (player.hitstun || distance <= ZIP.arriveDistance + 2 || scene.time.now >= tape.zipUntil ||
        d.crowbar.state !== 'planted') {
        endZip(scene, player, d);
        return;
    }
    const frameSeconds = Math.max(scene.game.loop.delta, 1) / 1000;
    const speed = Math.min(ZIP.speed, (distance - ZIP.arriveDistance) / frameSeconds);
    player.setVelocity(dx / distance * speed, dy / distance * speed);
    const mouth = mouthOf(player, d, tape.dir);
    tape.dir = normalize({ x: target.x - mouth.x, y: target.y - mouth.y });
    tape.length = Math.hypot(target.x - mouth.x, target.y - mouth.y);
    setLooping(d.snap, true);
}

function lightAttack(api, scene, player, kindName) {
    const d = stateOf(scene, player);
    const now = scene.time.now;
    if (player.hitstun || player.freeze || now < d.busyUntil || now < d.tape.readyAt || now < d.tape.nextLightAttackAt || d.tape.phase === 'retract') return;
    if (isTapeBusy(player)) return;
    const kind = LIGHT_ATTACK.kinds[kindName];
    const dir = normalize(kind.dir(d.facing));
    d.tape = {
        ...d.tape,
        phase: 'lightAttack',
        kind: kindName,
        startedAt: now,
        dir,
        length: 0,
        landed: false,
        readyAt: now + LIGHT_ATTACK.outMs + LIGHT_ATTACK.holdMs,
        nextLightAttackAt: now + LIGHT_ATTACK.cooldownMs
    };
    scene.sound.play('swosh');
}

function updateLightAttack(api, scene, player, d) {
    const tape = d.tape;
    const kind = LIGHT_ATTACK.kinds[tape.kind];
    const t = scene.time.now - tape.startedAt;
    if (t < LIGHT_ATTACK.outMs) {
        tape.length = kind.length * t / LIGHT_ATTACK.outMs;
    } else if (t < LIGHT_ATTACK.outMs + LIGHT_ATTACK.holdMs) {
        tape.length = kind.length;
    } else {
        tape.length = kind.length * Math.max(0, 1 - (t - LIGHT_ATTACK.outMs - LIGHT_ATTACK.holdMs) / LIGHT_ATTACK.inMs);
    }
    if (!tape.landed && t >= LIGHT_ATTACK.outMs) {
        tape.landed = true;
        landLightAttack(api, scene, player, d, kind);
    }
    if (t >= LIGHT_ATTACK.outMs + LIGHT_ATTACK.holdMs + LIGHT_ATTACK.inMs) {
        tape.phase = 'idle';
        tape.length = 0;
    }
}

function landLightAttack(api, scene, player, d, kind) {
    if (player.hitstun) return;
    const dir = d.tape.dir;
    const mouth = mouthOf(player, d, dir);
    const tip = { x: mouth.x + dir.x * kind.length, y: mouth.y + dir.y * kind.length };
    const facing = d.facing;
    let hitAny = false;
    for (const foe of enemiesOf(api, scene, player)) {
        const onTape = distanceToSegment(foe, mouth, tip) <= LIGHT_ATTACK.lineReach + 20;
        if (!onTape && !api.punishesBlockStun(player, foe, dir)) continue;
        if (!api.attackIsElligible(player, foe, kind.length + TAPE.armLength + LIGHT_ATTACK.lineReach,
            { ignoreCanAttack: true, ignoreFacing: true, direction: dir })) continue;
        let knockback;
        if (kind.arc) {
            knockback = null;
        } else if (kind.popUp) {
            knockback = () => ({ x: facing * kind.knockback.x, y: kind.knockback.y });
        } else {
            knockback = { x: kind.knockback.x, y: kind.knockback.y, growth: false, maxDamageScale: 2 };
        }
        let onHitValue;
        if (kind.arc) {
            onHitValue = (hitScene, victim) => startUpLightAttackArc(hitScene, player, victim);
        } else {
            onHitValue = null;
        }
        let decelerateAfterValue;
        if (kind.arc) {
            decelerateAfterValue = null;
        } else {
            decelerateAfterValue = kind.kbTime;
        }
        const hit = api.landHit(scene, player, foe, {
            damage: LIGHT_ATTACK.damage,
            hitstun: kind.kbTime + 300,
            hitstunGrowth: false,
            hitFreeze: LIGHT_ATTACK.hitFreeze,
            sound: 'anyhit',
            impact: 'wee',
            direction: dir,
            knockback,
            onHit: onHitValue,
            decelerateAfter: decelerateAfterValue
        });
        if (hit) hitAny = true;
    }
    if (!hitAny) scene.sound.play('miss');
}

function neutral(api, scene, player) {
    const d = stateOf(scene, player);
    const now = scene.time.now;
    if (player.hitstun || player.freeze || now < d.busyUntil || d.slam) return;
    if (isTapeBusy(player)) return;
    if (d.anchored && d.crowbar.state === 'back') {
        if (isGrounded(player)) plantCrowbar(api, scene, player, d);
        return;
    }
    if (d.crowbar.state !== 'planted') return;
    const near = Math.abs(d.crowbar.x - player.x) <= CROWBAR.pickupReach.x &&
        Math.abs(d.crowbar.y - player.body.bottom) <= CROWBAR.pickupReach.y;
    if (near) pickUpCrowbar(scene, player, d);
}

function plantCrowbar(api, scene, player, d) {
    const now = scene.time.now;
    const image = d.parts.crowbar;
    const from = backPosition(player, d);
    const groundY = player.body.bottom;
    const spot = { x: player.x + d.facing * CROWBAR.plantOffset, y: groundY + CROWBAR.sink };
    const wedge = findPryCorner(scene, spot.x, groundY) ?? findPryCorner(scene, player.x, groundY);
    if (wedge) spot.x = wedge.x;
    let rotation;
    if (wedge) {
        rotation = wedge.rotation;
    } else {
        rotation = -Math.PI / 2 + d.facing * CROWBAR.plantTilt;
    }
    if (wedge) {
        d.pry = { wedge, groundY, base: spot, notches: 0, lastNotchAt: 0, cracks: null, bar: null };
    } else {
        d.pry = null;
    }
    d.anchored = false;
    d.busyUntil = now + CROWBAR.busyMs;
    d.crowbar = { state: 'planting', x: spot.x, y: spot.y };
    scene.tweens.killTweensOf(image);
    image.setVisible(true).setPosition(from.x, from.y).setRotation(-Math.PI / 2)
        .setFlipY(Boolean(wedge && hookFlipped(wedge)));
    scene.sound.play('swosh');
    scene.tweens.add({
        targets: image,
        x: spot.x,
        y: spot.y,
        rotation,
        duration: CROWBAR.plantMs,
        ease: 'Quad.easeIn',
        onComplete: () => {
            if (d.crowbar.state !== 'planting') return;
            d.crowbar.state = 'planted';
            raiseCrowbarWall(api, scene, player, d, groundY);
            api.spawnDirtBurst(scene, spot.x, groundY, 10, 4, 8, 1.2);
            api.triggerScreenShake(scene, 3, 120);
            if (!d.pry) {
                scene.sound.play('ripfling', { rate: CROWBAR.clangRate });
                return;
            }
            scene.sound.play('ripfling', { rate: CROWBAR.wedgeClangRate });
            buildBar(scene, player, d.pry);
            announceWedge(scene, d.pry.wedge, groundY,
                (x, y) => api.spawnDirtBurst(scene, x, y, 18, 6, 10, 1.6));
        }
    });
}

function pickUpCrowbar(scene, player, d) {
    const image = d.parts.crowbar;
    d.busyUntil = scene.time.now + CROWBAR.busyMs;
    d.crowbar.state = 'pickup';
    dropPry(d);
    scene.sound.play('grab');
    scene.tweens.killTweensOf(image);
    const target = backPosition(player, d);
    scene.tweens.add({
        targets: image,
        x: target.x,
        y: target.y,
        rotation: -Math.PI / 2,
        duration: CROWBAR.pickupMs,
        ease: 'Quad.easeOut',
        onComplete: () => {
            if (d.crowbar.state === 'pickup') strapOn(d);
        }
    });
}

function raiseCrowbarWall(api, scene, player, d, groundY) {
    const lean = Math.cos(d.parts.crowbar.rotation) * CROWBAR_WALL.height / 2;
    const wall = scene.physics.add.image(d.crowbar.x + lean, groundY - CROWBAR_WALL.height / 2, 'bigcrowbar').setVisible(false);
    scene.objs.add(wall);
    scene.planks.add(wall);
    wall.body.setSize(CROWBAR_WALL.width, CROWBAR_WALL.height);
    wall.health = 1;
    wall.maxHealth = 1;
    wall.unbreakable = true;
    wall.owner = player;
    wall.solidFor = fighter => fighter !== player;
    const stopWatching = api.addSceneUpdateListener(scene, () => {
        if (player.eliminated) strapOn(d);
    });
    wall.once('destroy', stopWatching);
    d.wall = wall;
}

function dropCrowbarWall(d) {
    d.wall?.destroy();
    d.wall = null;
}

function dropPry(d) {
    dropCrowbarWall(d);
    clearNotches(d.pry);
    releaseBar(d.pry);
    d.pry = null;
}

function strapOn(d) {
    dropPry(d);
    d.anchored = true;
    d.crowbar.state = 'back';
    d.parts.crowbar.setVisible(false);
}

function recallCrowbar(scene, player, d) {
    dropPry(d);
    scene.tweens.killTweensOf(d.parts.crowbar);
    d.crowbar.state = 'returning';
    scene.sound.play('whoosh');
}

function flingCrowbar(scene, d, side) {
    dropPry(d);
    scene.tweens.killTweensOf(d.parts.crowbar);
    d.crowbar = {
        state: 'flung',
        x: d.parts.crowbar.x,
        y: d.parts.crowbar.y,
        vx: side * FLING.speed.x,
        vy: -FLING.speed.y,
        side,
        returnAt: scene.time.now + FLING.returnMs
    };
    scene.sound.play('whoosh');
}

function updateFlung(scene, player, d) {
    const image = d.parts.crowbar;
    const bar = d.crowbar;
    if (scene.time.now >= bar.returnAt) {
        image.setVisible(true).setPosition(player.x + bar.side * FLING.returnFrom.x, player.y - FLING.returnFrom.y);
        d.crowbar = { state: 'returning', x: 0, y: 0 };
        scene.sound.play('whoosh');
        return;
    }
    const dt = scene.game.loop.delta / 1000;
    bar.vy += FLING.gravity * dt;
    image.setPosition(image.x + bar.vx * dt, image.y + bar.vy * dt);
    image.setRotation(image.rotation + bar.side * FLING.spin * scene.game.loop.delta);
}

function updateCrowbar(scene, player, d) {
    if (d.crowbar.state === 'flung') {
        updateFlung(scene, player, d);
        return;
    }
    if (d.crowbar.state !== 'returning') return;
    const image = d.parts.crowbar;
    const target = backPosition(player, d);
    const dx = target.x - image.x;
    const dy = target.y - image.y;
    const distance = Math.hypot(dx, dy);
    const step = CROWBAR.returnSpeed * scene.game.loop.delta / 1000;
    if (distance <= Math.max(CROWBAR.catchDistance, step)) {
        scene.sound.play('grab');
        strapOn(d);
        return;
    }
    image.setPosition(image.x + dx / distance * step, image.y + dy / distance * step);
    image.setRotation(image.rotation + CROWBAR.returnSpin * scene.game.loop.delta);
}

const POGO = {
    lift: 850,
    length: 70,
    extendMs: 90,
    retractMs: 200,
    slamInMs: 420,
    reach: { front: 175, back: 10, up: 80, down: 170 },
    hit: {
        damage: 0.2,
        plankDamage: 0,
        hitstun: 450,
        hitFreeze: 90,
        sound: 'slamimpact',
        knockback: { x: 220, y: 900 },
        decelerateAfter: 600,
        resetCombo: false
    }
};

const SLAM_DROP = { fallSpeed: 1300, maxMs: 900 };

function startSlam(api, scene, player, d, currentTime, facing, kind) {
    d.facing = facing;
    player.lastDir = { x: facing, y: 0 };
    d.slam = { start: currentTime, facing, kind, soundPlayed: false, swung: false, landed: false };
    api.startSideAbilityCooldown(player, currentTime, SLAM.totalMs + player.dirAbilityCooldown);
    scene.sound.play('swosh');
    return d.slam;
}

function handleDirAbility(api, scene, player, direction, currentTime) {
    const dtapDelay = 250;
    const d = stateOf(scene, player);
    const doubleTapped = currentTime - player.lastTap[direction] < dtapDelay || player.isBot;
    player.lastTap[direction] = currentTime;
    if (!doubleTapped || player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideAbilityTime || currentTime < d.busyUntil || d.slam) return;

    if (d.crowbar.state === 'planted') {
        recallCrowbar(scene, player, d);
        api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
        return;
    }
    if (!d.anchored || d.crowbar.state !== 'back') return;
    if (direction === 'up') return startPogo(api, scene, player, d, currentTime);
    if (direction === 'down') return startSlamDrop(api, scene, player, d, currentTime);
    let startSlamArg;
    if (direction === 'left') {
        startSlamArg = -1;
    } else {
        startSlamArg = 1;
    }
    startSlam(api, scene, player, d, currentTime, startSlamArg, 'side');
}

function startPogo(api, scene, player, d, currentTime) {
    if (isTapeBusy(player)) return;
    const slam = startSlam(api, scene, player, d, currentTime, d.facing, 'pogo');
    slam.start = currentTime - (SLAM.impactMs - POGO.slamInMs);
    d.tape = { ...d.tape, phase: 'pogo', dir: { x: 0, y: 1 }, length: 0, startedAt: currentTime, readyAt: currentTime + POGO.extendMs + POGO.retractMs };
    player.setVelocityY(-POGO.lift);
    player.afterimage = true;
    scene.sound.play('ratchet', { rate: TAPE.extendRate, volume: TAPE.ratchetVolume });
}

function updatePogo(scene, player, d) {
    const t = Math.min(1, (scene.time.now - d.tape.startedAt) / POGO.extendMs);
    d.tape.length = POGO.length * t;
    if (t >= 1) {
        player.afterimage = false;
        startRetract(scene, player, d, POGO.retractMs);
    }
}

function startSlamDrop(api, scene, player, d, currentTime) {
    if (isGrounded(player)) return;
    const slam = startSlam(api, scene, player, d, currentTime, d.facing, 'drop');
    slam.start = currentTime - SLAM.swingAtMs;
    slam.dropUntil = currentTime + SLAM_DROP.maxMs;
    player.afterimage = true;
}

function holdSlamDrop(api, scene, player, slam) {
    const now = scene.time.now;
    if (isGrounded(player) || now >= slam.dropUntil || player.hitstun) {
        if (isGrounded(player) && !player.hitstun) api.spawnGroundImpact(scene, player, 0, -1);
        slam.dropUntil = 0;
        slam.start = now - SLAM.impactMs;
        player.afterimage = false;
        return;
    }
    slam.start = now - SLAM.swingAtMs;
    player.setVelocity(player.body.velocity.x * 0.5, SLAM_DROP.fallSpeed);
}

function updateSlam(api, scene, player, d) {
    const slam = d.slam;
    if (!slam) return;
    const now = scene.time.now;
    if (slam.dropUntil) holdSlamDrop(api, scene, player, slam);
    const elapsed = now - slam.start;
    if (!slam.landed && player.respawnFalling) {
        d.slam = null;
        api.startSideAbilityCooldown(player, now, player.dirAbilityCooldown);
        return;
    }
    if (!slam.landed) {
        const shieldedUntil = Math.min(slam.start + SLAM.impactMs, now + SLAM.invincibleStepMs);
        player.invincibleUntil = Math.max(player.invincibleUntil ?? 0, shieldedUntil);
    }
    if (!slam.soundPlayed && elapsed >= SLAM.soundAtMs) {
        slam.soundPlayed = true;
        scene.sound.play('crowbarslam');
    }
    if (!slam.swung && elapsed >= SLAM.swingAtMs) {
        slam.swung = true;
        scene.sound.play('whoosh');
    }
    if (!slam.landed && elapsed >= SLAM.impactMs) {
        slam.landed = true;
        landSlam(api, scene, player, slam.facing, slam.kind);
    }
    if (elapsed >= SLAM.totalMs) {
        d.slam = null;
        api.startSideAbilityCooldown(player, now, player.dirAbilityCooldown);
    }
}

function inSlamReach(player, foe, facing, reach = SLAM.reach) {
    const ahead = (foe.x - player.x) * facing;
    const below = foe.y - player.y;
    return ahead >= -reach.back && ahead <= reach.front &&
        below >= -reach.up && below <= reach.down;
}

function landSlam(api, scene, player, facing, kind = 'side') {
    if (kind === 'pogo') {
        landPogoSlam(api, scene, player, facing);
        return;
    }
    api.spawnDirtBurst(scene, player.x + facing * SLAM.dirtOffset, player.body.bottom, 16, 6, 10, 1.5);
    api.triggerScreenShake(scene, 6, 200);
    for (const foe of enemiesOf(api, scene, player)) {
        if (!inSlamReach(player, foe, facing)) continue;
        if (api.isInvincible(foe) || api.isBlockedByWall(player, foe)) continue;
        foe.flash();
        let powerValue;
        if (kind === 'side') {
            powerValue = SIDE_ABILITY_POWER;
        } else {
            powerValue = 1;
        }
        if (!api.landHit(scene, player, foe, { ability: true, ...smackHitSpec(), damage: SLAM.damage, power: powerValue, windupPerfectBlock: true })) continue;
        smackAftermath(scene, foe, facing, foe.body.bottom);
    }
}

function landPogoSlam(api, scene, player, facing) {
    api.spawnDirtBurst(scene, player.x + facing * SLAM.dirtOffset, player.y + POGO.reach.down / 2, 12, 5, 8, 1.3);
    api.triggerScreenShake(scene, 5, 180);
    for (const foe of enemiesOf(api, scene, player)) {
        if (!inSlamReach(player, foe, facing, POGO.reach)) continue;
        if (api.isInvincible(foe) || api.isBlockedByWall(player, foe)) continue;
        foe.flash();
        api.landHit(scene, player, foe, { ability: true, ...POGO.hit, windupPerfectBlock: true, direction: { x: facing * 0.25, y: 1 } });
    }
}

function onDownslam(api, scene, player) {
    const d = player.demolition;
    if (!d || d.flight || d.crowbar.state !== 'planted' || !d.pry) return;
    if (!tryNotch(api, scene, player, d.pry, d.parts.crowbar)) return;
    const side = d.pry.wedge.side;
    d.flight = launchPlatform(api, scene, player, d.pry);
    flingCrowbar(scene, d, side);
}

function updatePry(api, scene, player, d) {
    if (notchesFaded(scene, d.pry)) relaxNotches(scene, player, d.pry, d.parts.crowbar);
    if (d.flight && updateFlight(api, scene, player, d.flight)) d.flight = null;
}

function resetDemolition(scene, player, d) {
    setLooping(d.snap, false);
    scene.tweens.killTweensOf(d.parts.crowbar);
    if (d.tape.phase === 'zip') player.body.allowGravity = true;
    d.tape = { ...d.tape, phase: 'idle', length: 0, readyAt: 0 };
    d.slam = null;
    player.moveDirLock = null;
    d.busyUntil = 0;
    d.lockMoveUntil = 0;
    strapOn(d);
}

function applyMovement(scene, player, d) {
    const now = scene.time.now;
    let speed;
    if (d.anchored) {
        speed = ANCHORED.speedScale;
    } else {
        speed = 1;
    }
    const rushing = d.slam && now - d.slam.start < SLAM.impactMs;
    if (d.slam) {
        if (rushing) {
            speed *= SLAM.rushSpeedScale;
        } else {
            speed *= SLAM.recoverSpeedScale;
        }
    }
    if (d.slam) {
        player.moveDirLock = d.slam.facing;
    } else {
        player.moveDirLock = null;
    }
    if (now < d.busyUntil) speed *= BUSY_SPEED_SCALE;
    player.moveSpeedScale = speed;

    const locked = d.tape.phase === 'zip' || now < d.lockMoveUntil;
    if (locked) {
        player.isUsingSideAbility = true;
        d.ownsSideAbility = true;
    } else if (d.ownsSideAbility) {
        player.isUsingSideAbility = false;
        d.ownsSideAbility = false;
    }
}

function update(api, scene, player) {
    const d = stateOf(scene, player);
    if (player.lastDir.x) d.facing = player.lastDir.x;

    if (player.respawnFalling && !d.respawnSeen) resetDemolition(scene, player, d);
    d.respawnSeen = player.respawnFalling;

    updateSlam(api, scene, player, d);
    switch (d.tape.phase) {
        case 'punch': updatePunch(api, scene, player, d); break;
        case 'retract': updateRetract(api, scene, player, d); break;
        case 'lightAttack': updateLightAttack(api, scene, player, d); break;
        case 'zip': updateZip(scene, player, d); break;
        case 'pogo': updatePogo(scene, player, d); break;
    }
    if (d.tape.phase === 'idle') setLooping(d.snap, false);
    updateCrowbar(scene, player, d);
    updatePry(api, scene, player, d);
    applyMovement(scene, player, d);
    drawSlam(scene, player, d);
    drawTape(scene, player, d);
}

function onMatchEnd(scene, player) {
    const d = player.demolition;
    if (!d) return;
    resetDemolition(scene, player, d);
    abandonFlight(d.flight);
    d.flight = null;
    for (const part of Object.values(d.parts)) part.setVisible(false);
    player.attachedWeapons = [];
}

export const TAPE_REACH = PUNCH.length + TAPE.armLength;

export function slamLandsWithin(player, now, ms) {
    const slam = player.demolition?.slam;
    return Boolean(slam && !slam.landed && slam.start + SLAM.impactMs - now <= ms);
}

export function superPryState(player) {
    const d = player.demolition;
    if (!d) return null;
    let topValue;
    if (d.pry?.bar) {
        topValue = barTop(d.pry);
    } else {
        topValue = null;
    }
    return {
        ready: d.anchored && d.crowbar.state === 'back' && !d.slam && !d.flight,
        planted: d.crowbar.state === 'planted',
        wedgeX: d.pry?.wedge.x ?? null,
        side: d.pry?.wedge.side ?? 0,
        top: topValue,
        flying: Boolean(d.flight)
    };
}

export function isTapeBusy(player) {
    const phase = player.demolition?.tape.phase;
    return phase === 'punch' || phase === 'zip';
}

export default {
    handleAttack,
    handleDirAbility,
    neutral,
    onDownslam,
    update,
    onMatchEnd,
    upLightAttack: (api, scene, player) => lightAttack(api, scene, player, 'up'),
    downLightAttack: (api, scene, player) => lightAttack(api, scene, player, 'down'),
    sideLightAttack: (api, scene, player) => lightAttack(api, scene, player, 'side')
};
