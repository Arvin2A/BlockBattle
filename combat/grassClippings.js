// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { landHit } from './blueprints.js';
import { addSceneUpdateListener } from './effects.js';
import { isHitFrozen } from './freezeState.js';
import { isInvincible } from './knockback.js';
import { isAlive, nearestEnemy } from './targets.js';

const CLIPPING = {
    stallMs: 500,
    staggerMs: 20,
    speed: 1500,
    lifetimeMs: 2000,
    size: { w: 26, h: 10 },
    colors: { normal: 0x2f7d1f, malevolent: 0xb3121f },
    damage: 0.01,
    hitstun: 200,
    hitstunPerClipping: 20,
    knockback: { x: 100, y: 100, growth: false, scaleWithDamage: false, lift: -1 },
    impact: { style: 'wee', scale: 1.3, speed: 1 / 1.5 },
    soundGapMs: 60
};

const KEPT_ATTACKER_FIELDS = ['freezeUntil', 'willDecelerate', 'lastLandedHitAt', 'comboTimer', 'blockPenaltyUntil', 'hasHitSideAbility'];
const KEPT_VICTIM_FIELDS = ['lastHitAt', 'freezeUntil', 'willDecelerate', 'downLaunch'];

function snapshot(object, fields) {
    return Object.fromEntries(fields.map(field => [field, object[field]]));
}

export function queueGrassClipping(scene, cutter, grass) {
    let color = CLIPPING.colors.normal;
    if (grass.malevolent) color = CLIPPING.colors.malevolent;
    const clipping = scene.add.rectangle(grass.x, grass.y, CLIPPING.size.w, CLIPPING.size.h, color)
        .setDepth(cutter.depth + 1)
        .setAngle(Phaser.Math.Between(-60, 60));
    scene.objs.add(clipping);
    cutter.waitingClippings ??= [];
    cutter.waitingClippings.push(clipping);
    cutter.lastGrassCutAt = scene.time.now;
    if (cutter.waitingClippings.length === 1) waitForQuiet(scene, cutter);
}

function waitForQuiet(scene, cutter) {
    const stop = addSceneUpdateListener(scene, () => {
        if (isAlive(cutter) && scene.time.now - cutter.lastGrassCutAt < CLIPPING.stallMs) return;
        stop();
        const clippings = cutter.waitingClippings;
        cutter.waitingClippings = [];
        launchVolley(scene, cutter, clippings);
    });
}

function launchVolley(scene, cutter, clippings) {
    let target = null;
    if (isAlive(cutter)) target = nearestEnemy(scene, cutter);
    if (!target) {
        clippings.forEach(clipping => clipping.destroy());
        return;
    }
    scene.sound.play('whoosh');
    const startedAt = scene.time.now;
    const volley = { landed: 0, lastSoundAt: -Infinity };
    let flying = clippings.map((clipping, index) => ({ clipping, launchAt: startedAt + index * CLIPPING.staggerMs }));
    const stop = addSceneUpdateListener(scene, (_time, delta) => {
        if (isHitFrozen(scene)) return;
        const now = scene.time.now;
        const targetGone = !isAlive(target) || !isAlive(cutter) || now < (target.koLockedUntil ?? 0);
        flying = flying.filter(({ clipping, launchAt }) => {
            if (!targetGone && now < launchAt) return true;
            const expired = targetGone || now - launchAt > CLIPPING.lifetimeMs;
            if (!expired && !flyToward(clipping, target, CLIPPING.speed * delta / 1000)) return true;
            if (!expired) hitWithClipping(scene, cutter, target, clipping, volley);
            clipping.destroy();
            return false;
        });
        if (!flying.length) stop();
    });
}

function flyToward(clipping, target, step) {
    const dx = target.x - clipping.x;
    const dy = target.y - clipping.y;
    const distance = Math.hypot(dx, dy);
    clipping.setRotation(Math.atan2(dy, dx));
    clipping.flightSide = Math.sign(dx) || clipping.flightSide || 1;
    const touching = target.body.width / 2;
    if (distance <= step + touching) return true;
    clipping.x += dx / distance * step;
    clipping.y += dy / distance * step;
    return false;
}

function caughtInAnotherHit(scene, victim) {
    if (victim.smackedBy || victim.grabbedBy || victim.carriedBy) return true;
    return victim.hitstunUntil > scene.time.now && victim.lastHitAt !== victim.clippingHitAt;
}

function hitWithClipping(scene, cutter, victim, clipping, volley) {
    if (isInvincible(victim)) return;
    const now = scene.time.now;
    const caught = caughtInAnotherHit(scene, victim);
    const cutterBefore = snapshot(cutter, KEPT_ATTACKER_FIELDS);
    const victimBefore = snapshot(victim, KEPT_VICTIM_FIELDS);
    const stunnedUntil = victim.hitstunUntil ?? 0;
    let knockback = CLIPPING.knockback;
    if (caught) knockback = null;
    let sound = null;
    if (now - volley.lastSoundAt >= CLIPPING.soundGapMs) {
        sound = 'anyhit';
        volley.lastSoundAt = now;
    }
    const hit = landHit(scene, cutter, victim, {
        ability: true,
        ranged: true,
        seeds: false,
        noStale: true,
        direction: { x: clipping.flightSide, y: 0 },
        damage: CLIPPING.damage,
        plankDamage: 0,
        shieldCost: 0,
        hitstun: CLIPPING.hitstun + CLIPPING.hitstunPerClipping * volley.landed,
        hitstunGrowth: false,
        chargeFreeze: false,
        knockback,
        impact: CLIPPING.impact,
        sound,
        noDeathRay: true,
        resetCombo: false,
        onHit: () => {
            victim.flash();
            victim.hitstunUntil = Math.max(victim.hitstunUntil, stunnedUntil);
            if (caught) Object.assign(victim, victimBefore);
        }
    });
    Object.assign(cutter, cutterBefore);
    if (!hit) return;
    volley.landed += 1;
    if (!caught) victim.clippingHitAt = victim.lastHitAt;
}
