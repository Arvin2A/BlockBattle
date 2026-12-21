// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { grindExplosion, grindTick, setGrindFloat, ALWAYS_ON_GRINDERS, interruptGrinder, grinderCanResume, holdGrinderInPlace } from '../combat/grinder.js';
import { MIN_ABILITY_COOLDOWN_MS, SIDE_ABILITY_POWER } from '../gameSettings.js';
import { jitterVictim } from '../combat/knockback.js';
import { planksLastForever } from '../modifiers.js';
import { applySkin } from '../combat/skins.js';
import { isHitFrozen } from '../combat/freezeState.js';

export const MAX_WOOD_COUNT = 225;
const WOOD_PER_TICK = 10;
export const CHAINSAW_COOLDOWN_MS = 4000;
const CHAINSAW_UPWARD_REACH = 1;
const CHAINSAW_CHIP_DAMAGE = 0.005;
const CHAINSAW_EXPLOSION_KNOCKBACK_BOOST = 1.3;
const VERTICAL_RAMPAGE = {
    grindMs: { up: 390, downAir: 390 },
    chipScale: { up: 2.1, downAir: 1 },
    hitInterval: 50,
    jitter: 10,
    jitterMs: 120,
    tickSound: 'hammerhit',
    tickRate: 1.6,
    launchSound: 'hammerhit',
    damage: 0.06,
    hitstun: 450,
    hitFreeze: 60,
    sawOffMs: 500
};
const UP_RAMPAGE = { maxX: 240, y: 450 * 1.5 };
const TEAR_DOWN = {
    x: 150,
    y: 600,
    groundRange: 90,
    groundHit: {
        damage: 0.05,
        plankDamage: 0,
        hitstun: 300,
        hitstunGrowth: false,
        hitFreeze: 60,
        sound: 'axeslash1',
        knockback: { x: 300, y: 420, growth: false, scaleWithDamage: false },
        decelerateAfter: 500,
        resetCombo: false
    }
};
const WOOD_INTERVAL_MS = 100;
const GRINDING_RAMPAGES = new Set(['up', 'downAir']);

function lightAttack(api, scene, attacker, victim, xMul, yMul, kbTime) {
    api.lightAttack(scene, attacker, victim, {
        animKey: 'axeatktilt', kb: 0.035, xMul, yMul,
        range: 150, freeze: 80, sfx: 'swosh', kbTime
    });
}

function deactivateChainsaw(scene, attacker, {keepProgress = false} = {}) {
    if (!attacker.chainsawActive) return false;
    setGrindFloat(scene, attacker, false);
    attacker.chainsawSFX.stop();
    attacker.clearTint();
    attacker.chainsawSFX.setRate(1);
    attacker.rampageUntil = 0;
    attacker.rampageMode = null;
    attacker.aimLock = null;
    attacker.rampageEvent?.remove(false);
    attacker.rampageEvent = null;
    scene.sound.play('deactivatechainsaw');
    attacker.chainsawActive = false;
    attacker.chainsawActiveTime = 0;
    if (!keepProgress) attacker.chainsawContactDuration = 0;
    attacker.chainsawLastContactTime = 0;
    attacker.chainsawHasExploded = false;
    attacker.chainsawHitEvent?.remove(false);
    attacker.chainsawHitEvent = null;
    attacker.chainsawTarget = null;
    if (attacker.atk.active) {
        attacker.atk.stop();
        attacker.atk.setTexture('inactivechainsaw').setFrame(0).setVisible(true);
    }
    return true;
}

function startChainsawHitEvent(api, scene, attacker, victim, options) {
    attacker.chainsawHitEvent?.remove(false);
    attacker.chainsawHitEvent = scene.time.addEvent({
        delay: attacker.chainsawHitInterval,
        loop: true,
        callback: () => updateChainsaw(api, scene, attacker, api.nearestEnemy(scene, attacker) ?? victim, options)
    });
}

function activateChainsaw(api, scene, attacker, victim, options = {}) {
    if (attacker.chainsawActive) return;
    attacker.chainsawSFX.play();
    attacker.chainsawActive = true;
    attacker.chainsawActiveTime = scene.time.now;
    if (!Number.isFinite(attacker.chainsawContactDuration)) attacker.chainsawContactDuration = 0;
    attacker.chainsawLastContactTime = 0;
    attacker.chainsawHasExploded = false;
    attacker.chainsawHitInterval = options.hitInterval ?? 50;
    api.positionAttackSprite(attacker, 'activechainsaw');
    attacker.atk.play('activechainsaw', true);
    startChainsawHitEvent(api, scene, attacker, victim, options);
}

// RAMPAGE: for 1s the saw cuts twice as fast, contact counts double toward the
// explosion (a full rampage in contact detonates in ~1s instead of 2s), and an
// explosion set off during it hits harder. Contact only starts counting on the
// first chip hit, so the harder explosion gets a short grace past the rampage.
const RAMPAGE_EXPLOSION_DAMAGE_SCALE = 1.4;
const RAMPAGE_EXPLOSION_KNOCKBACK_SCALE = 1.25;
const RAMPAGE_EXPLOSION_GRACE_MS = 300;
const RAMPAGE_MS = 1000;
const RAMPAGE_REACH = { maxExtension: 50, outPortion: 0.3, backPortion: 0.35, ropeWidth: 3, ropeColor: 0x111111, sawBack: 0.42 };

function isRampaging(scene, attacker) {
    return scene.time.now < (attacker.rampageUntil ?? 0);
}

function rampageModeFor(attacker, direction) {
    if (direction === 'up') return 'up';
    if (direction !== 'down') return 'side';
    if (attacker.body.blocked.down || attacker.body.touching.down) {
        return 'downGround';
    }
    return 'downAir';
}

function tearIntoGround(api, scene, attacker) {
    for (const enemy of api.getEnemies(scene, attacker)) {
        if (!api.attackIsElligible(attacker, enemy, TEAR_DOWN.groundRange, { ignoreCanAttack: true, ignoreFacing: true })) continue;
        api.landHit(scene, attacker, enemy, {
            ability: true,
            ...TEAR_DOWN.groundHit,
            direction: { x: Math.sign(enemy.x - attacker.x) || attacker.lastDir.x || 1, y: 0 }
        });
    }
}

function startRampage(api, scene, attacker, victim, mode = 'side') {
    if (!attacker.chainsawMode || attacker.hitstun || attacker.freeze ||
        scene.time.now < (attacker.rampageCooldownUntil ?? 0) ||
        scene.time.now < (attacker.chainsawCooldownUntil ?? 0)) return;

    if (!attacker.chainsawActive) {
        activateChainsaw(api, scene, attacker, victim);
    }

    attacker.rampageEvent?.remove(false);
    attacker.rampageUntil = scene.time.now + RAMPAGE_MS;
    attacker.rampageExplosionUntil = attacker.rampageUntil + RAMPAGE_EXPLOSION_GRACE_MS;
    attacker.rampageCooldownUntil = attacker.rampageUntil;
    attacker.rampageMode = mode;
    attacker.rampageContact = 0;
    if (mode === 'side') {
        attacker.chainsawHitInterval = 25;
    } else {
        attacker.chainsawHitInterval = VERTICAL_RAMPAGE.hitInterval;
    }
    attacker.chainsawSFX.setRate(1.2);
    attacker.setTint(0xff3333);
    if (mode === 'downAir' || mode === 'downGround') attacker.lastDir = { x: 0, y: 1 };
    attacker.aimLock = { ...attacker.lastDir };
    if (mode === 'downGround') tearIntoGround(api, scene, attacker);
    startChainsawHitEvent(api, scene, attacker, victim, {});
    attacker.rampageEvent = scene.time.delayedCall(RAMPAGE_MS, () => endRampage(api, scene, attacker, victim));
}

function endRampage(api, scene, attacker, victim) {
    attacker.rampageEvent?.remove(false);
    attacker.rampageEvent = null;
    attacker.rampageUntil = 0;
    attacker.rampageMode = null;
    attacker.aimLock = null;
    attacker.clearTint();
    attacker.chainsawSFX.setRate(1);
    if (!attacker.chainsawActive) return;
    attacker.chainsawHitInterval = 50;
    startChainsawHitEvent(api, scene, attacker, victim, {});
}

function verticalRampageLaunch(api, scene, attacker, victim) {
    const side = Math.sign(victim.x - attacker.x) || attacker.lastDir.x || 1;
    const angle = Math.atan2(victim.y - attacker.y, victim.x - attacker.x);
    let launch;
    if (attacker.rampageMode === 'up') {
        launch = { x: side * UP_RAMPAGE.maxX * Math.abs(Math.cos(angle)), y: -UP_RAMPAGE.y };
    } else {
        launch = { x: side * TEAR_DOWN.x, y: TEAR_DOWN.y };
    }
    endRampage(api, scene, attacker, victim);
    attacker.chainsawContactDuration = 0;
    api.landHit(scene, attacker, victim, {
        ability: true,
        damage: VERTICAL_RAMPAGE.damage,
        plankDamage: 0,
        hitstun: VERTICAL_RAMPAGE.hitstun,
        hitFreeze: VERTICAL_RAMPAGE.hitFreeze,
        sound: VERTICAL_RAMPAGE.launchSound,
        knockback: ({ kb }) => ({ x: launch.x * kb, y: launch.y * kb }),
        decelerateAfter: target => VERTICAL_RAMPAGE.hitstun * target.KBmultiplier,
        resetCombo: false
    });
    deactivateChainsaw(scene, attacker, { keepProgress: true });
    attacker.chainsawCooldownUntil = Math.max(attacker.chainsawCooldownUntil ?? 0, scene.time.now + VERTICAL_RAMPAGE.sawOffMs);
}

// The explosion follows the same curve as a combo finisher: speed and hitstun
// both grow with KB, so it starts KOing around where a 3-hit combo does. It used
// to square the target's KB for speed but keep a flat 500ms of hitstun, which
// the death ray's freeze mostly used up, so 250% launches were recoverable.
function explodeChainsaw(api, scene, attacker, victim, options = {}) {
    if (attacker.chainsawHasExploded || !victim.active || api.isInvincible(victim)) return;

    attacker.chainsawHasExploded = true;
    let chainsawCooldownUntilPart;
    if (attacker.noAbilityCooldown) {
        chainsawCooldownUntilPart = MIN_ABILITY_COOLDOWN_MS;
    } else {
        chainsawCooldownUntilPart = CHAINSAW_COOLDOWN_MS;
    }
    attacker.chainsawCooldownUntil = scene.time.now + chainsawCooldownUntilPart;
    const rampaging = scene.time.now < (attacker.rampageExplosionUntil ?? 0);
    attacker.rampageExplosionUntil = 0;
    let forcePart;
    if (rampaging) {
        forcePart = RAMPAGE_EXPLOSION_KNOCKBACK_SCALE;
    } else {
        forcePart = 1;
    }
    const force = (options.explosionKnockback ?? 450) * CHAINSAW_EXPLOSION_KNOCKBACK_BOOST *
        forcePart;
    let damagePart;
    if (rampaging) {
        damagePart = RAMPAGE_EXPLOSION_DAMAGE_SCALE;
    } else {
        damagePart = 1;
    }
    let explosionScaleValue;
    if (rampaging) {
        explosionScaleValue = 0.9;
    } else {
        explosionScaleValue = 0.7;
    }
    grindExplosion(api, scene, attacker, victim, {
        ability: rampaging,
        damage: (options.explosionDamage ?? 0.25) * damagePart,
        force,
        hitstun: options.explosionHitstun ?? 400,
        hitFreeze: options.hitFreezeDuration ?? 60,
        explosionScale: explosionScaleValue
    });
    deactivateChainsaw(scene, attacker);
}

const FINAL_STAND_MS = 100;

const PLANK = { length: 200, thickness: 10, wallGap: 95, segments: 10, segmentSize: 24, rampAnchorAlong: 70, diagonalGraceMs: 200 };
const RAMP = { supportWidth: 60, supportHeight: 10, landSlack: 6, stickSlack: 4 };
const BUILD = { jumpDoubleTapMs: 300, standSlack: 4 };

function finalStand(api, scene, plank) {
    plank.broken = true;
    plank.expireEvent?.remove(false);
    plank.body.checkCollision.none = true;
    plank.setVisible(false);
    burstPlank(api, scene, plank);
    scene.time.delayedCall(FINAL_STAND_MS, () => {
        if (!plank.active) return;
        scene.planks.remove(plank, false, false);
        plank.destroy();
    });
}

function burstPlank(api, scene, plank) {
    api.spawnDirtBurst(
        scene,
        plank.x,
        plank.y,
        12,
        3,
        7,
        1.3,
        [0x6b4423, 0x8b5a2b, 0xa66a35],
        180,
        320,
        false
    );
    scene.sound.play('plankbreak');
}

function destroyPlank(api, scene, plank) {
    plank = plank.plankParent ?? plank;
    if (!plank.active || plank.broken) return;
    plank.expireEvent?.remove(false);
    scene.planks.remove(plank, false, false);
    plank.segments?.forEach(segment => {
        scene.planks.remove(segment, false, false);
        segment.destroy();
    });
    burstPlank(api, scene, plank);
    plank.destroy();
}

const WALL_CRACKS = [
    { above: 0.75, stage: 0 },
    { above: 0.50, stage: 1 },
    { above: 0.25, stage: 2 },
    { above: -Infinity, stage: 3 }
];

const WALL_FLING = {
    speedX: { min: 250, max: 450 },
    speedY: { min: 600, max: 800 },
    spinDegrees: { min: 540, max: 900 },
    lifeMs: 1500
};

const WALL_FADE = { ms: 350, dust: [0xd8c4a0, 0xc8ae80, 0xeadcbf] };

export function fadeOutWall(scene, plank) {
    plank = plank.plankParent ?? plank;
    if (!plank.active || plank.broken) return;
    plank.broken = true;
    plank.expireEvent?.remove(false);
    scene.planks.remove(plank, false, false);
    if (plank.body) plank.body.enable = false;
    spawnDirtBurstForWall(scene, plank);
    scene.tweens.add({ targets: plank, alpha: 0, duration: WALL_FADE.ms, onComplete: () => plank.destroy() });
}

function spawnDirtBurstForWall(scene, plank) {
    const burst = scene.add.particles(plank.x, plank.y, '__WHITE', {
        x: { min: -20, max: 20 },
        y: { min: -30, max: 30 },
        speedX: { min: -60, max: 60 },
        speedY: { min: -40, max: 40 },
        gravityY: 300,
        scale: { start: 2, end: 0.5 },
        alpha: { start: 0.9, end: 0 },
        tint: WALL_FADE.dust,
        lifespan: 450,
        emitting: false
    });
    scene.objs.add(burst);
    burst.explode(24);
    scene.time.delayedCall(600, () => burst.destroy());
}

export function wallTextureKey(plank) {
    return plank.wallTexture ?? plank.texture.key;
}

function crackWall(plank, healthRatio) {
    const base = wallTextureKey(plank);
    plank.wallTexture = base;
    const stage = WALL_CRACKS.find(step => healthRatio > step.above).stage;
    let key = base;
    if (stage > 0) key = `${base}_crack${stage}`;
    if (plank.texture.key !== key && plank.scene.textures.exists(key)) plank.setTexture(key);
}

function flingWall(scene, plank, fromX) {
    if (!plank.visible) return;
    let side;
    if (fromX === null || fromX === undefined) {
        side = Phaser.Math.RND.sign();
    } else {
        side = Math.sign(plank.x - fromX) || 1;
    }
    const debris = scene.physics.add.image(plank.x, plank.y, plank.texture.key)
        .setOrigin(plank.originX, plank.originY)
        .setAngle(plank.angle)
        .setDepth(plank.depth);
    applySkin(debris, plank.skin);
    scene.objs.add(debris);
    debris.body.checkCollision.none = true;
    debris.setVelocity(
        side * Phaser.Math.FloatBetween(WALL_FLING.speedX.min, WALL_FLING.speedX.max),
        -Phaser.Math.FloatBetween(WALL_FLING.speedY.min, WALL_FLING.speedY.max)
    );
    debris.setAngularVelocity(side * Phaser.Math.FloatBetween(WALL_FLING.spinDegrees.min, WALL_FLING.spinDegrees.max));
    scene.time.delayedCall(WALL_FLING.lifeMs, () => debris.destroy());
}

const WALL_CLANG = { sound: 'ripfling', rate: 1.8, volume: 0.6, gapMs: 150 };

function clangWall(scene, plank) {
    if (scene.time.now < (plank.nextClangAt ?? 0)) return;
    plank.nextClangAt = scene.time.now + WALL_CLANG.gapMs;
    scene.sound.play(WALL_CLANG.sound, { rate: WALL_CLANG.rate, volume: WALL_CLANG.volume });
}

export function damagePlank(api, scene, plank, damage = 0.02, fromX = null) {
    plank = plank.plankParent ?? plank;
    if (!plank.active || plank.broken || !Number.isFinite(damage) || damage <= 0) return;
    if (plank.unbreakable) {
        clangWall(scene, plank);
        return;
    }

    plank.health = Math.max(0, plank.health - damage);

    crackWall(plank, plank.health / plank.maxHealth);

    scene.sound.play('axeslash1');

    if (plank.health > 0) return;
    if (plank.fadesOnBreak) {
        fadeOutWall(scene, plank);
        return;
    }
    flingWall(scene, plank, fromX);
    if (plank.finalStand) finalStand(api, scene, plank);
    else destroyPlank(api, scene, plank);
}

function breakPlanksWithChainsaw(api, scene, attacker) {
    const attackBounds = attacker.atk.getBounds();

    for (const plank of [...scene.planks.getChildren()]) {
        if (
            !plank.active ||
            !plank.body?.enable ||
            !Phaser.Geom.Intersects.RectangleToRectangle(
                attackBounds,
                plank.body
            )
        ) {
            continue;
        }

        if (plank.unbreakable) {
            clangWall(scene, plank);
            continue;
        }

        // Steel planks resist chainsaws.
        if (
            wallTextureKey(plank) === 'strongsteel' ||
            wallTextureKey(plank) === 'lightsteel'
        ) {
            damagePlank(api, scene, plank, 0.01, attacker.x);
        } else {
            // Regular wooden planks are destroyed instantly.
            if ((plank.plankParent ?? plank).fadesOnBreak) {
                fadeOutWall(scene, plank);
                continue;
            }
            flingWall(scene, plank.plankParent ?? plank, attacker.x);
            destroyPlank(api, scene, plank);
        }
    }
}


const CHAINSAW_HITBOX = { tipX: 0, centerY: 28, size: 50 };

function chainsawHitbox(saw) {
    const size = CHAINSAW_HITBOX.size / Math.abs(saw.scaleX || 1);
    return {
        left: CHAINSAW_HITBOX.tipX,
        right: CHAINSAW_HITBOX.tipX + size,
        top: CHAINSAW_HITBOX.centerY - size / 2,
        bottom: CHAINSAW_HITBOX.centerY + size / 2
    };
}

function updateChainsaw(api, scene, attacker, victim, options = {}) {
    if (!attacker.active || attacker.hitstun || attacker.freeze) {
        const blockedAHit = attacker.active && attacker.blocking && !attacker.hitstun;
        deactivateChainsaw(scene, attacker);
        if (!blockedAHit) interruptGrinder(scene, attacker);
        return;
    }
    api.positionAttackSprite(attacker, 'activechainsaw');
    breakPlanksWithChainsaw(api, scene, attacker);
    const rampaging = isRampaging(scene, attacker);
    const grinding = rampaging && GRINDING_RAMPAGES.has(attacker.rampageMode);
    const victimBlocking = Boolean(victim.blocking);
    let upwardScaleValue;
    if (rampaging && attacker.rampageMode === 'up') {
        upwardScaleValue = 1;
    } else {
        upwardScaleValue = CHAINSAW_UPWARD_REACH;
    }
    let chipDamagePart;
    if (grinding) {
        chipDamagePart = VERTICAL_RAMPAGE.chipScale[attacker.rampageMode];
    } else {
        chipDamagePart = 1;
    }
    let grindTickArg;
    if (grinding) {
        grindTickArg = { sound: VERTICAL_RAMPAGE.tickSound, soundConfig: { rate: VERTICAL_RAMPAGE.tickRate } };
    } else {
        grindTickArg = {};
    }
    const contact = grindTick(api, scene, attacker, victim, attacker.chainsawLastContactTime, {
        ability: rampaging,
        range: options.range ?? api.STANDARD_HITS.jab.range,
        extraReach: attacker.sawExtension ?? 0,
        upwardScale: upwardScaleValue,
        chipDamage: (options.chipDamage ?? CHAINSAW_CHIP_DAMAGE) * chipDamagePart,
        hitstun: options.hitstunDuration,
        freeze: options.freezeDuration,
        reboundOnBlock: rampaging,
        shape: () => [api.spriteRegion(attacker.atk, chainsawHitbox(attacker.atk))],
        ...grindTickArg
    });
    if (contact === null) {
        attacker.chainsawLastContactTime = 0;
        return;
    }
    if (rampaging && victimBlocking) {
        deactivateChainsaw(scene, attacker);
        interruptGrinder(scene, attacker);
        return;
    }
    if (grinding) {
        jitterVictim(victim, VERTICAL_RAMPAGE.jitter, VERTICAL_RAMPAGE.jitterMs);
        attacker.rampageContact += contact;
        attacker.chainsawLastContactTime = scene.time.now;
        if (attacker.rampageContact >= VERTICAL_RAMPAGE.grindMs[attacker.rampageMode] && victim.active && !api.isInvincible(victim)) {
            verticalRampageLaunch(api, scene, attacker, victim);
        }
        return;
    }
    let contactRate;
    if (rampaging) {
        contactRate = 2;
    } else {
        contactRate = 1;
    }
    attacker.chainsawContactDuration += contact * contactRate;
    attacker.chainsawLastContactTime = scene.time.now;

    if (!attacker.chainsawHasExploded &&
        attacker.chainsawContactDuration >= (options.duration ?? 2000)) {
        explodeChainsaw(api, scene, attacker, victim, options);
        return;
    }
}

function rampageExtension(scene, attacker) {
    if (!attacker.chainsawActive || !isRampaging(scene, attacker) || attacker.rampageMode === 'downGround') return 0;
    const t = Phaser.Math.Clamp(1 - (attacker.rampageUntil - scene.time.now) / RAMPAGE_MS, 0, 1);
    const reach = Math.min(1, t / RAMPAGE_REACH.outPortion, (1 - t) / RAMPAGE_REACH.backPortion);
    return RAMPAGE_REACH.maxExtension * (1 - Math.pow(1 - reach, 3));
}

function drawSawRope(scene, attacker) {
    let rope = attacker.sawRope;
    if (!rope?.active) {
        rope = attacker.sawRope = scene.add.graphics();
        scene.objs.add(rope);
    }
    rope.clear();
    const extension = attacker.sawAppliedExtension ?? 0;
    if (extension < 1 || !attacker.atk.visible) return;
    const angle = attacker.sawReachAngle ?? Math.atan2(attacker.lastDir.y, attacker.lastDir.x);
    const back = attacker.atk.displayWidth * RAMPAGE_REACH.sawBack;
    const endX = attacker.atk.x - Math.cos(angle) * back;
    const endY = attacker.atk.y - Math.sin(angle) * back;
    rope.lineStyle(RAMPAGE_REACH.ropeWidth, RAMPAGE_REACH.ropeColor, 1)
        .lineBetween(endX - Math.cos(angle) * extension, endY - Math.sin(angle) * extension, endX, endY);
}

function updateRampageReach(scene, attacker) {
    if (attacker.variant !== 'CHAINSAW') return;
    attacker.sawExtension = rampageExtension(scene, attacker);
    drawSawRope(scene, attacker);
}

function diagonalAim(scene, attacker) {
    if (attacker.isBot) return null;
    const input = scene.playerInputs?.[attacker.slot] ?? {};
    let x;
    if (input.right && !input.left) {
        x = 1;
    } else if (input.left && !input.right) {
        x = -1;
    } else {
        x = 0;
    }
    let y;
    if (input.down && !input.up) {
        y = 1;
    } else if (input.up && !input.down) {
        y = -1;
    } else {
        y = 0;
    }
    if (x && y) {
        attacker.heldDiagonal = { x, y, until: scene.time.now + PLANK.diagonalGraceMs };
        return attacker.heldDiagonal;
    }
    if (scene.time.now > (attacker.heldDiagonal?.until ?? 0)) attacker.heldDiagonal = null;
    return attacker.heldDiagonal;
}

function floorPlankY(attacker) {
    return attacker.body.bottom + PLANK.thickness / 2 + 1;
}

function aimedPlank(scene, attacker) {
    const diagonal = diagonalAim(scene, attacker);
    if (diagonal) {
        const anchorX = attacker.x;
        const anchorY = attacker.body.bottom + rampTopOffset();
        const offset = PLANK.rampAnchorAlong / Math.SQRT2;
        let angleValue;
        if (diagonal.x * diagonal.y > 0) {
            angleValue = 45;
        } else {
            angleValue = -45;
        }
        return {
            x: anchorX + diagonal.x * offset,
            y: anchorY + diagonal.y * offset,
            angle: angleValue
        };
    }
    const floorY = floorPlankY(attacker);
    const wallY = floorY + PLANK.thickness / 2 - PLANK.length / 2;
    if (attacker.lastDir.y === 0) return { x: attacker.x + attacker.lastDir.x * PLANK.wallGap, y: wallY, angle: 90 };
    if (attacker.lastDir.y < 0) return { x: attacker.x, y: wallY - PLANK.length / 2 + PLANK.thickness / 2, angle: 0 };
    return { x: attacker.x, y: floorY, angle: 0 };
}

function floorPlankUnder(scene, attacker) {
    if (!attacker.body.touching.down) return null;
    const feet = attacker.body.bottom;
    return scene.planks.getChildren().find(plank =>
        plank.active && !plank.plankParent && plank.owner && wallTextureKey(plank) === 'plank' && plank.angle === 0 &&
        Math.abs(plank.body.top - feet) <= BUILD.standSlack &&
        attacker.body.right > plank.body.left && attacker.body.left < plank.body.right) ?? null;
}

function buildDirection(scene, attacker) {
    const input = scene.playerInputs?.[attacker.slot] ?? {};
    if (input.left && !input.right) return -1;
    if (input.right && !input.left) return 1;
    return attacker.lastDir.x || attacker.facingX || 1;
}

function plankAt(scene, spot) {
    const near = plank => plank.active && plank.angle === spot.angle &&
        Math.abs(plank.x - spot.x) < 2 && Math.abs(plank.y - spot.y) < 2;
    if (spot.angle % 90 !== 0) return [...(scene.diagonalPlanks ?? [])].find(near) ?? null;
    return scene.planks.getChildren().find(plank => !plank.plankParent && near(plank)) ?? null;
}

function nextAlong(plank, direction) {
    if (plank.angle === 0) return { x: plank.x + PLANK.length * direction, y: plank.y, angle: 0 };
    const run = PLANK.length * Math.SQRT1_2 * direction;
    return { x: plank.x + run, y: plank.y + run * Math.tan(Phaser.Math.DegToRad(plank.angle)), angle: plank.angle };
}

function chainedPlank(scene, attacker) {
    let ramp;
    if (attacker.onRamp && attacker.rampUnder?.active) {
        ramp = attacker.rampUnder;
    } else {
        ramp = null;
    }
    const current = ramp ?? floorPlankUnder(scene, attacker);
    if (!current) return null;
    const spot = nextAlong(current, buildDirection(scene, attacker));
    if (plankAt(scene, spot)) {
        return { ...spot, blocked: true };
    }
    return spot;
}

function updateChainsawWood(scene, attacker, victim) {
    if (attacker.name !== 'AXEMAN' || attacker.variant !== 'CHAINSAW') return;

    const aim = chainedPlank(scene, attacker) ?? aimedPlank(scene, attacker);
    attacker.plankBlocked = Boolean(aim.blocked) && !attacker.isBot;
    attacker.plankGhost.setPosition(aim.x, aim.y);
    attacker.plankGhost.setAngle(aim.angle);
    attacker.plankGhost.setVisible(!attacker.chainsawMode && !attacker.plankBlocked);
    attacker.plankGhost.setTint(0x000080);
    let alpha;
    if (attacker.woodCount >= 15) {
        alpha = 0.45;
    } else {
        alpha = 0.2;
    }
    attacker.plankGhost.setAlpha(alpha);

    const standingOnVictim = attacker.body.touching.down &&
        victim?.body?.touching?.up &&
        attacker.body.right > victim.body.left &&
        attacker.body.left < victim.body.right;
    const canCollect = attacker.chainsawMode &&
        attacker.chainsawActive &&
        (attacker.body.blocked.down || attacker.body.touching.down) &&
        attacker.lastDir.y > 0 &&
        !standingOnVictim;

    attacker.woodText.setPosition(attacker.x, attacker.y - 75);
    attacker.woodCollectSprite.setPosition(attacker.atk.x, attacker.atk.y);

    if (!canCollect) {
        attacker.woodCollectionLastTick = null;
        attacker.woodCollecting = false;
        if (attacker.woodCollectSprite.visible || attacker.woodCollectSprite.anims.isPlaying) {
            attacker.woodCollectSprite.stop();
            attacker.woodCollectSprite.setVisible(false);
        }
        return;
    }

    const now = scene.time.now;
    if (attacker.woodCollectionLastTick === null) {
        attacker.woodCollectionLastTick = now;
    } else {
        const collectionInterval = WOOD_INTERVAL_MS;
        const collectionTicks = Math.floor(
            (now - attacker.woodCollectionLastTick) / collectionInterval
        );
        if (collectionTicks > 0) {
            const nextWoodCount = Math.min(
                attacker.woodCount + collectionTicks * WOOD_PER_TICK,
                MAX_WOOD_COUNT
            );
            if (nextWoodCount > attacker.woodCount) {
                attacker.woodCount = nextWoodCount;
                scene.sound.play('collectwood');
            }
            attacker.woodCollectionLastTick += collectionTicks * collectionInterval;
            attacker.woodText.setText(`Wood: ${attacker.woodCount} ft³`);
        }
    }

    attacker.woodCollectionLastTick ??= now;
    attacker.woodCollecting = true;
    attacker.woodCollectSprite.setVisible(true);
    if (!attacker.woodCollectSprite.anims.isPlaying) {
        attacker.woodCollectSprite.play('woodcollect');
    }
}

function rampTopOffset() {
    return PLANK.thickness / 2 / Math.SQRT1_2;
}

function rampSurfaceAt(ramp, x) {
    const slope = Math.tan(Phaser.Math.DegToRad(ramp.angle));
    const halfSpan = PLANK.length / 2 * Math.SQRT1_2;
    if (Math.abs(x - ramp.x) > halfSpan) return null;
    return ramp.y + (x - ramp.x) * slope - rampTopOffset();
}

function prepareRampSupports(scene) {
    if (!scene.rampSupports?.children) {
        scene.rampSupports = scene.physics.add.group({ allowGravity: false, immovable: true });
        scene.gameState.players.forEach(player => scene.physics.add.collider(player, scene.rampSupports));
    }
    scene.gameState.players.forEach(player => player?.active && rampSupport(scene, player));
}

function onRampTopSide(fighter, ramp) {
    if (!fighter.body || fighter.onRamp) return true;
    const previous = fighter.rampPrevious;
    const x = previous?.x ?? fighter.x;
    const halfSpan = PLANK.length / 2 * Math.SQRT1_2;
    const top = rampSurfaceAt(ramp, Phaser.Math.Clamp(x, ramp.x - halfSpan, ramp.x + halfSpan));
    return (previous?.feet ?? fighter.body.bottom) <= top + RAMP.stickSlack;
}

function rampSupport(scene, fighter) {
    if (fighter.rampSupport?.active) return fighter.rampSupport;
    if (!scene.rampSupports?.children) prepareRampSupports(scene);
    const support = scene.physics.add.image(fighter.x, fighter.y, 'plank').setVisible(false);
    scene.objs.add(support);
    scene.rampSupports.add(support);
    support.body.setSize(RAMP.supportWidth, RAMP.supportHeight);
    support.body.enable = false;
    fighter.rampSupport = support;
    return support;
}

function solidOverlapping(scene, fighter, left, bottom) {
    const { width, height } = fighter.body;
    const planks = scene.planks.getChildren().filter(plank => !plank.plankParent).map(plank => plank.body);
    const platforms = scene.gameState.map?.platforms?.getChildren().map(platform => platform.body) ?? [];
    return [...planks, ...platforms].find(body =>
        body?.enable && !body.checkCollision.none &&
        left < body.right && left + width > body.left &&
        bottom - height < body.bottom && bottom > body.top + 0.5) ?? null;
}

function platformFloorUnder(scene, fighter, bottom, feet) {
    const { left, width } = fighter.body;
    const platforms = scene.gameState.map?.topPlatforms?.getChildren() ?? [];
    return platforms.map(platform => platform.body).find(body =>
        body?.enable && left < body.right && left + width > body.left &&
        bottom > body.top && body.top >= feet - RAMP.stickSlack) ?? null;
}

function shiftFighter(fighter, dx, dy) {
    fighter.x += dx;
    fighter.y += dy;
    fighter.body.x += dx;
    fighter.body.y += dy;
    fighter.body.updateCenter();
}

function respectFlatPlanks(scene, fighter, surface, ramp, feet) {
    const floor = platformFloorUnder(scene, fighter, surface, feet);
    if (floor) {
        shiftFighter(fighter, 0, floor.top - feet);
        fighter.setVelocityY(0);
        return null;
    }
    const blocker = solidOverlapping(scene, fighter, fighter.body.left, surface);
    if (!blocker) return surface;
    if (blocker.top >= feet - RAMP.stickSlack) {
        shiftFighter(fighter, 0, blocker.top - feet);
        fighter.setVelocityY(0);
        return null;
    }
    const previous = fighter.rampPrevious;
    if (!fighter.onRamp || !previous) return null;
    const top = rampSurfaceAt(ramp, previous.x);
    const dx = previous.x - fighter.x;
    if (top === null || solidOverlapping(scene, fighter, fighter.body.left + dx, top)) return null;
    shiftFighter(fighter, dx, 0);
    fighter.setVelocityX(0);
    return top;
}

function standOnRamps(scene) {
    if (scene.rampFrame === scene.game.loop.frame) return;
    scene.rampFrame = scene.game.loop.frame;
    const ramps = [...(scene.diagonalPlanks ?? [])].filter(ramp => ramp.active);
    const dt = scene.game.loop.delta / 1000;
    for (const fighter of scene.gameState.players) {
        if (!fighter?.active || !fighter.body) continue;
        const { velocity } = fighter.body;
        const feet = fighter.body.bottom;
        let above;
        if (fighter.onRamp) {
            above = Math.abs(velocity.x) * dt + RAMP.stickSlack;
        } else {
            above = 1;
        }
        const below = Math.max(velocity.y, 0) * dt + Math.abs(velocity.x) * dt + RAMP.landSlack;
        const previous = fighter.rampPrevious;
        let surface = null;
        let surfaceRamp = null;
        if (velocity.y >= 0) {
            for (const ramp of ramps) {
                const top = rampSurfaceAt(ramp, fighter.x);
                if (top === null || feet < top - above || feet > top + below) continue;
                let previousTop;
                if (previous) {
                    previousTop = rampSurfaceAt(ramp, previous.x) ?? top;
                } else {
                    previousTop = top;
                }
                let cameFromAbovePart;
                if (previous) {
                    cameFromAbovePart = previous.feet;
                } else {
                    cameFromAbovePart = feet;
                }
                const cameFromAbove = fighter.onRamp || cameFromAbovePart <= previousTop + RAMP.stickSlack;
                if (!cameFromAbove) continue;
                if (surface === null || top < surface) {
                    surface = top;
                    surfaceRamp = ramp;
                }
            }
        }
        if (surface !== null) surface = respectFlatPlanks(scene, fighter, surface, surfaceRamp, feet);
        fighter.rampPrevious = { x: fighter.x, feet: surface ?? fighter.body.bottom };
        fighter.onRamp = surface !== null;
        if (fighter.onRamp) {
            fighter.rampUnder = surfaceRamp;
        } else {
            fighter.rampUnder = null;
        }
        if (!fighter.onRamp) {
            if (fighter.rampSupport?.active) fighter.rampSupport.body.enable = false;
            continue;
        }
        shiftFighter(fighter, 0, surface - fighter.body.bottom);
        fighter.setVelocityY(0);
        const support = rampSupport(scene, fighter);
        support.body.enable = true;
        support.body.reset(fighter.x, surface + RAMP.supportHeight / 2);
    }
}

function addPlankSegments(scene, plank) {
    const radians = Phaser.Math.DegToRad(plank.angle);
    const step = PLANK.length / PLANK.segments;
    return Array.from({ length: PLANK.segments }, (_, index) => {
        const along = (index + 0.5) * step - PLANK.length / 2;
        const segment = scene.physics.add.image(
            plank.x + Math.cos(radians) * along,
            plank.y + Math.sin(radians) * along,
            'plank'
        ).setVisible(false);
        scene.objs.add(segment);
        scene.planks.add(segment);
        segment.body.allowGravity = false;
        segment.setImmovable(true);
        segment.body.setSize(PLANK.segmentSize, PLANK.segmentSize);
        segment.body.setOffset((segment.width - PLANK.segmentSize) / 2, (segment.height - PLANK.segmentSize) / 2);
        segment.solidFor = fighter => !onRampTopSide(fighter, plank);
        segment.plankParent = plank;
        segment.owner = plank.owner;
        Object.defineProperty(segment, 'health', { get: () => plank.health });
        Object.defineProperty(segment, 'maxHealth', { get: () => plank.maxHealth });
        return segment;
    });
}

function placePlank(
    api,
    scene,
    attacker,
    { x = attacker.plankGhost.x, y = attacker.plankGhost.y,
        angle = attacker.plankGhost.angle, allowChainsawMode = false } = {}
) {
    if ((!allowChainsawMode && attacker.chainsawMode) || attacker.hitstun || attacker.freeze ||
        attacker.woodCount < 15) return;

    const diagonal = Math.abs(angle) % 90 !== 0;
    const rotated = Math.abs(angle) === 90;
    let plank;
    if (diagonal) {
        plank = scene.add.image(x, y, 'plank');
    } else {
        plank = scene.physics.add.image(x, y, 'plank');
    }
    scene.sound.play('placeplank');
    api.applySkin(plank, attacker.skin);
    plank.setOrigin(0.5);
    plank.setAngle(angle);
    plank.setDepth(3);
    plank.health = 0.12;
    plank.maxHealth = plank.health;
    plank.owner = attacker;
    scene.objs.add(plank);
    if (diagonal) {
        plank.segments = addPlankSegments(scene, plank);
        if (!scene.diagonalPlanks || !scene.rampSupports?.children) scene.diagonalPlanks = new Set();
        scene.diagonalPlanks.add(plank);
        prepareRampSupports(scene);
        plank.once('destroy', () => scene.diagonalPlanks?.delete(plank));
    } else {
        plank.body.allowGravity = false;
        plank.setImmovable(true);
        let size;
        if (rotated) {
            size = PLANK.thickness;
        } else {
            size = PLANK.length;
        }
        let sizeValue;
        if (rotated) {
            sizeValue = PLANK.length;
        } else {
            sizeValue = PLANK.thickness;
        }
        plank.body.setSize(size, sizeValue);
        let offsetValue;
        if (rotated) {
            offsetValue = 95;
        } else {
            offsetValue = 0;
        }
        let offsetValue2;
        if (rotated) {
            offsetValue2 = 0;
        } else {
            offsetValue2 = 95;
        }
        plank.body.setOffset(offsetValue, offsetValue2);
        scene.planks.add(plank);
    }

    attacker.woodCount -= 15;
    attacker.woodText.setText(`Wood: ${attacker.woodCount} ft³`);
    if (!planksLastForever()) {
        plank.expireEvent = scene.time.delayedCall(10000, () => {
            destroyPlank(api, scene, plank);
        });
    }
}

function setChainsawMode(scene, attacker, enabled) {
    if (!enabled) {
        deactivateChainsaw(scene, attacker);
        attacker.rampageEvent?.remove(false);
        attacker.rampageEvent = null;
        attacker.rampageUntil = 0;
        attacker.chainsawSFX.setRate(1);
        attacker.chainsawMode = false;
        attacker.woodCollectionLastTick = null;
        attacker.woodCollecting = false;
        attacker.woodCollectSprite.stop().setVisible(false);
        attacker.atk.stop();
        attacker.atk.setTexture('clawhammer').setFrame(0).setVisible(true).setAlpha(1);
        attacker.modeSwitchIcon?.setTexture('clawhammer');
        return;
    }

    attacker.chainsawMode = true;
    attacker.atk.stop();
    attacker.atk.setTexture('inactivechainsaw').setFrame(0).setVisible(true).setAlpha(1);
    attacker.rampageEvent?.remove(false);
    attacker.rampageEvent = null;
    attacker.rampageUntil = 0;
    attacker.chainsawSFX.setRate(1);
    attacker.modeSwitchIcon?.setTexture('inactivechainsaw');
}

function toggleChainsawMode(scene, attacker) {
    if (attacker.name !== 'AXEMAN' || attacker.variant !== 'CHAINSAW' ||
        attacker.hitstun || attacker.freeze) return;
    setChainsawMode(scene, attacker, !attacker.chainsawMode);
}

function toggleChainsaw(api, scene, attacker, victim, options = {}) {
    if (!attacker.chainsawMode || attacker.hitstun || attacker.freeze) return;
    if (ALWAYS_ON_GRINDERS) return;
    if (attacker.chainsawActive || scene.time.now < (attacker.chainsawCooldownUntil ?? 0)) {
        deactivateChainsaw(scene, attacker);
        return;
    }
    if (scene.time.now < (attacker.chainsawCooldownUntil ?? 0)) return;
    activateChainsaw(api, scene, attacker, victim, options);
}

function keepChainsawRunning(api, scene, attacker, victim) {
    if (attacker.variant !== 'CHAINSAW') return;
    let holdGrinderInPlaceArg;
    if (attacker.chainsawActive) {
        holdGrinderInPlaceArg = attacker.chainsawLastContactTime;
    } else {
        holdGrinderInPlaceArg = 0;
    }
    holdGrinderInPlace(scene, attacker, holdGrinderInPlaceArg);
    if (!attacker.chainsawMode || attacker.chainsawActive) return;
    if (scene.time.now < (attacker.chainsawCooldownUntil ?? 0) || !grinderCanResume(scene, attacker)) return;
    activateChainsaw(api, scene, attacker, victim);
}

const AXE_DASH = { sound: ['axeslash1', 'axeslash2'], distanceScale: 5 / 8, shove: 110, shoveMs: 120, speed: 1500, gap: 85, arriveSlop: 3, maxMs: 300, endSlowdown: 5, holdMs: 480 };

function lumbererAttack(api, scene, attacker, victim) {
    if (scene.time.now < attacker.nextAttackTime) return;
    if (!attacker.canAttack || attacker.hitstun || attacker.shoveDashing) return;
    if (api.tryAerial(scene, attacker, victim, 'axeatk')) return;
    if (attacker.combo >= 1) {
        api.thirdAttack(scene, attacker, victim, 'axeatkthird');
    } else if (api.aimsDown(attacker)) {
        api.spikeAttack(scene, attacker, victim, 'axeatk');
    } else if (api.wantsPush(attacker)) {
        api.pushAttack(scene, attacker, victim, 'axeatk');
    } else if (api.attack(scene, attacker, victim, 'axeatk')) {
        api.shoveDash(scene, attacker, victim, AXE_DASH);
    }
    attacker.nextAttackTime = scene.time.now + api.getAttackCooldown(attacker);
}

function handleAttack(api, scene, attacker, victim) {
    if (attacker.variant !== 'CHAINSAW') {
        return lumbererAttack(api, scene, attacker, victim);
    }
    if (!attacker.chainsawMode) {
        if (attacker.plankBlocked) return;
        return placePlank(api, scene, attacker);
    }
    return toggleChainsaw(api, scene, attacker, victim);
}

function bypassPlacement(api, scene, attacker) {
    const input = scene.playerInputs?.[attacker.slot] ?? {};
    if (!input.ability && !input.abilityPressed) return;
    placePlank(api, scene, attacker, aimedPlank(scene, attacker));
}

function handleDirAbility(api, scene, attacker, direction, currentTime, victim) {
    if (attacker.variant === 'CHAINSAW') {
        if (!attacker.chainsawMode) return bypassPlacement(api, scene, attacker);
        if (attacker.hitstun || attacker.freeze ||
            currentTime < (attacker.chainsawCooldownUntil ?? 0)) return;

        const doubleTap = currentTime - attacker.lastTap[direction] < 250;
        attacker.lastTap[direction] = currentTime;
        if (!doubleTap || currentTime < (attacker.nextSideAbilityTime ?? 0)) return;
        api.startSideAbilityCooldown(attacker, currentTime, attacker.dirAbilityCooldown);
        startRampage(api, scene, attacker, victim, rampageModeFor(attacker, direction));
        return;
    }
    if (direction === 'up' || direction === 'down') return tryDiagonalPowerSwing(api, scene, attacker, direction, currentTime);
    return tryCleave(api, scene, attacker, direction, currentTime);
}
function neutralPlaceAndHarvest(api, scene, attacker, victim) {
    if (attacker.body.blocked.down || attacker.body.touching.down) {
        attacker.lastDir = { x: 0, y: 1 };
        if (!attacker.chainsawMode) toggleChainsawMode(scene, attacker);
        if (scene.time.now < (attacker.chainsawCooldownUntil ?? 0)) return;
        if (!attacker.chainsawActive) activateChainsaw(api, scene, attacker, victim);
        api.positionAttackSprite(attacker, 'activechainsaw');
        return;
    }

    if (attacker.chainsawActive) deactivateChainsaw(scene, attacker, { keepProgress: true });

    placePlank(api, scene, attacker, {
        x: attacker.x,
        y: floorPlankY(attacker),
        angle: 0,
        allowChainsawMode: true
    });
}
const AXE_THROW = {
    speed: 950,
    lift: 320,
    gravity: 1500,
    spin: Math.PI * 4.5,
    spawn: { x: 30, y: -12 },
    radius: 20,
    embed: 12,
    plankDamage: 0.3,
    autoRecallMs: 1500,
    out: { left: 0, right: 2000, bottom: 1200 }
};
const AXE_RECALL = { speed: 600, maxSpeed: 1700, accel: 3500, spin: Math.PI * 6, catchRange: 35 };
const AXE_DROP = { x: 140, y: -260 };
const AXE_REFLECT = { speedScale: 1.3 };
const AXE_THROW_HIT = {
    ranged: true,
    damage: 0.07,
    plankDamage: 0,
    hitstun: 400,
    hitstunGrowth: false,
    hitFreeze: 60,
    sound: 'axeslash1',
    knockback: { x: 600, y: 420, growth: false, scaleWithDamage: false },
    noDeathRay: true,
    decelerateAfter: 700,
    resetCombo: false,
    choppedMs: 500
};
const AXE_RECALL_HIT = {
    ...AXE_THROW_HIT,
    choppedMs: 0,
    damage: 0.05,
    hitstun: 320,
    sound: 'axeslash2',
    knockback: { x: 480, y: 360, growth: false, scaleWithDamage: false }
};

function axeOut(player) {
    return Boolean(player.thrownAxe);
}

function unlessAxeOut(handler) {
    return (api, scene, attacker, ...rest) => {
        if (attacker.variant === 'LUMBERER' && axeOut(attacker)) return;
        return handler(api, scene, attacker, ...rest);
    };
}

function catchAxe(scene, player) {
    const axe = player.thrownAxe;
    if (!axe) return;
    player.thrownAxe = null;
    if (axe.sprite.active) axe.sprite.destroy();
}

function throwAxe(api, scene, attacker) {
    if (attacker.hitstun || attacker.freeze) return;
    if (attacker.isAttacking && attacker.atk.anims.isPlaying) return;
    const dir = attacker.lastDir.x || attacker.axeFacing || 1;
    const sprite = scene.add.image(
        attacker.x + dir * AXE_THROW.spawn.x,
        attacker.y + AXE_THROW.spawn.y,
        'axeprojectile'
    ).setFlipX(dir > 0);
    api.applySkin(sprite, attacker.skin);
    scene.objs.add(sprite);
    attacker.thrownAxe = {
        sprite,
        phase: 'flying',
        dir,
        vx: dir * AXE_THROW.speed,
        vy: -AXE_THROW.lift,
        hit: new Set(),
        stuckOn: null,
        outFor: 0
    };
    scene.sound.play('swosh');
}

function recallAxe(scene, attacker) {
    const axe = attacker.thrownAxe;
    if (!axe || axe.phase === 'returning') return;
    axe.phase = 'returning';
    axe.speed = AXE_RECALL.speed;
    axe.stuckOn = null;
    axe.hit = new Set();
    scene.sound.play('whoosh');
}

function lumbererNeutral(api, scene, attacker) {
    if (!axeOut(attacker)) throwAxe(api, scene, attacker);
}

function hitFoes(api, scene, owner, axe, from, to, spec, direction) {
    const path = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
    for (const foe of api.getEnemies(scene, owner)) {
        const body = foe.body;
        if (axe.hit.has(foe) || !body?.enable || api.isInvincible(foe)) continue;
        const reach = new Phaser.Geom.Rectangle(
            body.x - AXE_THROW.radius, body.y - AXE_THROW.radius,
            body.width + AXE_THROW.radius * 2, body.height + AXE_THROW.radius * 2
        );
        if (!Phaser.Geom.Intersects.LineToRectangle(path, reach)) continue;
        axe.hit.add(foe);
        const scale = api.deflects(scene, foe, owner, spec.damage);
        if (scale) return { kind: 'deflected', foe, scale };
        foe.flash?.();
        const landed = api.landHit(scene, owner, foe, { ability: true, ...spec, direction });
        if (landed && spec.choppedMs) foe.choppedUntil = Math.max(foe.choppedUntil ?? 0, scene.time.now + spec.choppedMs);
        return { kind: 'hit', foe };
    }
    return null;
}

function reflectAxe(axe, player, deflector, scale, speed) {
    const sprite = axe.sprite;
    const dx = player.x - sprite.x;
    const dy = player.y - sprite.y;
    const distance = Math.hypot(dx, dy) || 1;
    const reflectSpeed = Math.max(speed, AXE_THROW.speed) * AXE_REFLECT.speedScale;
    axe.phase = 'reflected';
    axe.reflector = deflector;
    axe.damageScale = (axe.damageScale ?? 1) * scale;
    axe.vx = dx / distance * reflectSpeed;
    axe.vy = dy / distance * reflectSpeed;
    axe.stuckOn = null;
    axe.hit = new Set([deflector]);
    sprite.setFlipX(dx > 0);
}

function updateAxeReflected(api, scene, player, axe, seconds) {
    const sprite = axe.sprite;
    const from = { x: sprite.x, y: sprite.y };
    const to = { x: from.x + axe.vx * seconds, y: from.y + axe.vy * seconds };
    sprite.setPosition(to.x, to.y);
    sprite.rotation += Math.sign(axe.vx || 1) * AXE_RECALL.spin * seconds;
    const spec = { ...AXE_THROW_HIT, damage: AXE_THROW_HIT.damage * axe.damageScale };
    const result = hitFoes(api, scene, axe.reflector, axe, from, to, spec, { x: Math.sign(axe.vx) || 1, y: 0 });
    if (result?.kind === 'hit' && result.foe === player) {
        catchAxe(scene, player);
        return;
    }
    if (result?.kind === 'hit') {
        dropAxe(axe);
        return;
    }
    if (result?.kind === 'deflected') {
        reflectAxe(axe, player, result.foe, result.scale, Math.hypot(axe.vx, axe.vy));
        return;
    }
    if (stickInSurface(api, scene, axe, from, to)) return;
    const out = AXE_THROW.out;
    if (to.x < out.left || to.x > out.right || to.y < -200 || to.y > out.bottom) recallAxe(scene, player);
}

function embed(axe, point, normal) {
    axe.phase = 'stuck';
    axe.vx = 0;
    axe.vy = 0;
    axe.sprite.setRotation(Math.atan2(-normal.x, normal.y));
    axe.sprite.setPosition(point.x + normal.x * AXE_THROW.embed, point.y + normal.y * AXE_THROW.embed);
}

function stickInSurface(api, scene, axe, from, to) {
    const path = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
    const planks = scene.planks?.getChildren().filter(plank => plank.active && plank.body?.enable) ?? [];
    for (const plank of planks) {
        if (!Phaser.Geom.Intersects.LineToRectangle(path, plank.body)) continue;
        api.damagePlank(scene, plank, AXE_THROW.plankDamage, from.x);
        if (!plank.active) continue;
        let xValue;
        if (to.x < plank.x) {
            xValue = plank.body.left;
        } else {
            xValue = plank.body.right;
        }
        let xValue2;
        if (to.x < plank.x) {
            xValue2 = -1;
        } else {
            xValue2 = 1;
        }
        embed(axe, { x: xValue, y: to.y }, { x: xValue2, y: 0 });
        axe.stuckOn = plank;
        return true;
    }
    for (const platform of api.getMapPlatforms(scene)) {
        const body = platform.body;
        const overX = to.x >= body.left && to.x <= body.right;
        if (overX && to.y > from.y && from.y <= body.top && to.y >= body.top) {
            embed(axe, { x: to.x, y: body.top }, { x: 0, y: -1 });
        } else if (body.height > 4 && Phaser.Geom.Intersects.LineToRectangle(path, body)) {
            let side;
            if (from.x < body.left) {
                side = -1;
            } else if (from.x > body.right) {
                side = 1;
            } else {
                side = 0;
            }
            if (side) {
                let xValue3;
                if (side < 0) {
                    xValue3 = body.left;
                } else {
                    xValue3 = body.right;
                }
                embed(axe, { x: xValue3, y: to.y }, { x: side, y: 0 });
            }
            else embed(axe, { x: to.x, y: body.top }, { x: 0, y: -1 });
        } else {
            continue;
        }
        axe.stuckOn = platform;
        return true;
    }
    return false;
}

function dropAxe(axe) {
    axe.phase = 'falling';
    axe.vx = -Math.sign(axe.vx || axe.dir) * AXE_DROP.x;
    axe.vy = AXE_DROP.y;
}

function updateAxeFlight(api, scene, player, axe, seconds) {
    const sprite = axe.sprite;
    const from = { x: sprite.x, y: sprite.y };
    axe.vy += AXE_THROW.gravity * seconds;
    const to = { x: from.x + axe.vx * seconds, y: from.y + axe.vy * seconds };
    sprite.setPosition(to.x, to.y);
    sprite.rotation += Math.sign(axe.vx || axe.dir) * AXE_THROW.spin * seconds;
    if (axe.phase === 'flying') {
        const result = hitFoes(api, scene, player, axe, from, to, AXE_THROW_HIT, { x: Math.sign(axe.vx) || axe.dir, y: 0 });
        if (result?.kind === 'deflected') {
            reflectAxe(axe, player, result.foe, result.scale, Math.hypot(axe.vx, axe.vy));
            return;
        }
        if (result) {
            dropAxe(axe);
            return;
        }
    }
    if (stickInSurface(api, scene, axe, from, to)) return;
    const out = AXE_THROW.out;
    if (to.x < out.left || to.x > out.right || to.y > out.bottom) recallAxe(scene, player);
}

function updateAxeReturn(api, scene, player, axe, seconds) {
    const sprite = axe.sprite;
    const from = { x: sprite.x, y: sprite.y };
    const dx = player.x - from.x;
    const dy = player.y - from.y;
    const distance = Math.hypot(dx, dy);
    axe.speed = Math.min(AXE_RECALL.maxSpeed, axe.speed + AXE_RECALL.accel * seconds);
    const step = axe.speed * seconds;
    if (distance <= Math.max(AXE_RECALL.catchRange, step)) {
        hitFoes(api, scene, player, axe, from, { x: player.x, y: player.y }, AXE_RECALL_HIT, { x: Math.sign(dx) || 1, y: 0 });
        catchAxe(scene, player);
        scene.sound.play('collectwood', { volume: 0.6 });
        return;
    }
    const to = { x: from.x + dx / distance * step, y: from.y + dy / distance * step };
    sprite.setPosition(to.x, to.y);
    sprite.setFlipX(dx > 0);
    let rotationPart;
    if (dx > 0) {
        rotationPart = 1;
    } else {
        rotationPart = -1;
    }
    sprite.rotation += rotationPart * AXE_RECALL.spin * seconds;
    const result = hitFoes(api, scene, player, axe, from, to, AXE_RECALL_HIT, { x: Math.sign(dx) || 1, y: 0 });
    if (result?.kind === 'deflected') reflectAxe(axe, player, result.foe, result.scale, axe.speed);
}

function updateThrownAxe(api, scene, player) {
    if (player.lastDir.x) player.axeFacing = player.lastDir.x;
    const axe = player.thrownAxe;
    if (!axe) return;
    if (!axe.sprite.active || player.respawnFalling) {
        catchAxe(scene, player);
        return;
    }
    let delta;
    if (isHitFrozen(scene, player)) {
        delta = 0;
    } else {
        delta = scene.game.loop.delta;
    }
    const seconds = delta / 1000;
    axe.outFor += delta;
    if (axe.outFor >= AXE_THROW.autoRecallMs && axe.phase !== 'reflected') recallAxe(scene, player);
    switch (axe.phase) {
        case 'flying':
        case 'falling':
            updateAxeFlight(api, scene, player, axe, seconds);
            break;
        case 'stuck':
            if (!axe.stuckOn?.active || !axe.stuckOn.body?.enable) {
                axe.stuckOn = null;
                axe.phase = 'falling';
                axe.vx = 0;
                axe.vy = 0;
            }
            break;
        case 'returning':
            updateAxeReturn(api, scene, player, axe, seconds);
            break;
        case 'reflected':
            updateAxeReflected(api, scene, player, axe, seconds);
            break;
    }
}

// Cleave's hit. Flat knockback (no KB growth) plus the chopped debuff.
const SUPER_SWING = {
    damage: 0.34,
    hitstun: 500,
    hitstunGrowth: false,
    hitFreeze: 50,
    sound: 'axecleavesfx',
    knockback: { x: 800, y: 500, growth: false },
    decelerateAfter: 800
};
const SUPER_SWING_LOCK_MS = 400;
const CHOPPED_MS = 3000 / 1.5;

function superSwing(api, scene, attacker, target, animKey) {
    // The axe only swings when it connects.
    const aim = attacker.powerSwingAim;
    let bypassPart;
    if (aim) {
        bypassPart = { direction: aim, allowTargetBelow: true };
    } else {
        bypassPart = {};
    }
    const bypass = { ignoreCanAttack: true, ...bypassPart };
    const hit = api.attackIsElligible(attacker, target, 150, bypass);
    if (!hit) return false;
    api.setAttackSprite(attacker, animKey);
    attacker.hasHitSideAbility = true;
    let landHitArg;
    if (aim) {
        landHitArg = { direction: aim };
    } else {
        landHitArg = { power: SIDE_ABILITY_POWER };
    }
    const landed = api.landHit(scene, attacker, target, { ...SUPER_SWING, ability: true, ...landHitArg });
    if (landed) target.choppedUntil = scene.time.now + CHOPPED_MS;
    api.clearQueuedStunTimers(scene, attacker, target);
    attacker.canAttack = false;
    const lock = attacker.superSwingLock = (attacker.superSwingLock ?? 0) + 1;
    scene.time.delayedCall(SUPER_SWING_LOCK_MS, () => {
        if (attacker.superSwingLock !== lock) return;
        api.hideAttackSprite(attacker);
        attacker.canAttack = true;
    });
    return true;
}
const DIAGONAL_POWER_SWING = { speed: 800, ms: 140, angle: Math.PI / 4, endSlowdown: 5, recoverMs: 350 };

function tryDiagonalPowerSwing(api, scene, player, direction, currentTime) {
    if (player.hitstun || player.freeze || currentTime < player.nextSideAbilityTime) return;
    api.startSideAbilityCooldown(player, currentTime, player.dirAbilityCooldown);
    const dirX = player.lastDir.x || player.facingX || 1;
    let dirY;
    if (direction === 'up') {
        dirY = -1;
    } else {
        dirY = 1;
    }
    const aim = { x: dirX * Math.cos(DIAGONAL_POWER_SWING.angle), y: dirY * Math.sin(DIAGONAL_POWER_SWING.angle) };
    player.powerSwingAim = aim;
    player.isUsingSideAbility = true;
    player.isAttacking = true;
    player.hasHitSideAbility = false;
    player.afterimage = true;
    api.startDashTrail(player, DIAGONAL_POWER_SWING.ms);
    player.lastDir = { x: dirX, y: 0 };
    player.body.setAllowGravity(false);
    player.setVelocity(aim.x * DIAGONAL_POWER_SWING.speed, aim.y * DIAGONAL_POWER_SWING.speed);
    scene.time.delayedCall(DIAGONAL_POWER_SWING.ms, () => {
        player.body.setAllowGravity(true);
        player.afterimage = false;
        if (!player.hitstun) {
            player.setVelocity(player.body.velocity.x / DIAGONAL_POWER_SWING.endSlowdown, player.body.velocity.y / DIAGONAL_POWER_SWING.endSlowdown);
        }
        scene.time.delayedCall(DIAGONAL_POWER_SWING.recoverMs, () => {
            player.isUsingSideAbility = false;
            if (!player.atk.anims.isPlaying) player.isAttacking = false;
            if (player.powerSwingAim === aim) player.powerSwingAim = null;
        });
    });
}

function tryCleave(api, scene, player, direction, currentTime) {
    const dtapDelay = 250;
    const cleaveCD = player.dirAbilityCooldown;

    if (player.hitstun || player.freeze) return;
    if (currentTime < player.nextSideAbilityTime) return;

    if (currentTime - player.lastTap[direction] < dtapDelay || player.isBot) {

        player.isUsingSideAbility = true;
        player.isAttacking = true;
        player.hasHitSideAbility = false;

        const speed = 800;
        player.afterimage = true;


        if (direction === 'left') {
            player.setVelocityX(-speed);
            player.lastDir = { x: -1, y: 0 };
        } else {
            player.setVelocityX(speed);
            player.lastDir = { x: 1, y: 0 };
        }

        // Use third attack animation (hard to hit, so discarded)
        //api.thirdAttack(scene, player, players.player2, 'axeatkthird');

        scene.time.delayedCall(140, () => {
            scene.time.delayedCall(350, () => {
                player.isUsingSideAbility = false;
                if (!player.atk.anims.isPlaying) player.isAttacking = false;
            });
            player.setVelocityX(player.body.velocity.x / 5);
            player.afterimage = false;
        });

        api.startSideAbilityCooldown(player, currentTime, cleaveCD);
    }

    player.lastTap[direction] = currentTime;
}

export default {
    spikeAnimation: () => 'axeatk',
    variantDemoAnimations: {
        LUMBERER: ['axeatk', 'axeatkthird', 'axeatktilt'],
        CHAINSAW: ['activechainsaw']
    },
    variantDemoIdle: { CHAINSAW: 'inactivechainsaw' },
    armColor: 0xc81e1e,
    impact: { style: 'sharp', tiltUp: 25 },
    variantStats: { CHAINSAW: { armColor: 0xffc600 } },
    hitSounds: {
        light: ['axeslash1', 'axeslash2'],
        finisher: 'axethirdhitsfx'
    },
    // Axes are made for chopping wood.
    plankDamageScale: 3,
    handleAttack: unlessAxeOut(handleAttack),
    onMatchEnd: (scene, attacker) => {
        catchAxe(scene, attacker);
        attacker.chainsawHitEvent?.remove(false);
        attacker.chainsawHitEvent = null;
        attacker.chainsawSFX?.stop();
    },
    blocksGroundJump: player => {
        if (player.variant !== 'CHAINSAW' || player.chainsawMode) return false;
        const input = player.scene.playerInputs?.[player.slot] ?? {};
        return !(input.upPressed && player.scene.time.now - (player.lastInput?.up ?? -Infinity) <= BUILD.jumpDoubleTapMs);
    },
    update: (api, scene, attacker, victim) => {
        if (scene.diagonalPlanks) standOnRamps(scene);
        keepChainsawRunning(api, scene, attacker, victim);
        updateRampageReach(scene, attacker);
        updateThrownAxe(api, scene, attacker);
    },
    updateChainsawWood,
    toggleChainsawMode,
    miscVariants: ['CHAINSAW'],
    toggleAttackVariants: ['CHAINSAW'],
    handleMisc: (api, scene, attacker) => toggleChainsawMode(scene, attacker),
    handleDirAbility: unlessAxeOut(handleDirAbility),
    aerialVariants: ['LUMBERER'],
    upAbilityVariants: ['CHAINSAW', 'LUMBERER'],
    downAbilityVariants: ['CHAINSAW', 'LUMBERER'],
    variantNeutralAbilities: {
        LUMBERER: lumbererNeutral,
        CHAINSAW: neutralPlaceAndHarvest
    },
    handleDirAbilityAttack: unlessAxeOut((api, scene, attacker, victim) => {
        if (attacker.variant === 'CHAINSAW') return;
        if (api.distanceBetween(attacker, victim) <= 150 || api.punishesBlockStun(attacker, victim)) {
            superSwing(api, scene, attacker, victim, 'axeatkthird');
        }
    }),
    handleHorizantalLightAttack: unlessAxeOut((api, scene, attacker, victim) => {
        if (attacker.variant !== 'CHAINSAW') lightAttack(api, scene, attacker, victim, 0.6, 1, 600);
    }),
    handleDownLightAttack: unlessAxeOut((api, scene, attacker, victim) => {
        if (attacker.variant !== 'CHAINSAW') lightAttack(api, scene, attacker, victim, 0, 2, 300);
    }),
    handleUpLightAttack: unlessAxeOut((api, scene, attacker, victim) => {
        if (attacker.variant !== 'CHAINSAW') lightAttack(api, scene, attacker, victim, 0, 0.88, 300);
    })
};
