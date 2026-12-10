// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { getCharacterStat } from './characterStats.js';
import { spawnExplosion } from './effects.js';

export const IMPACT_TEXTURES = [
    { key: 'impact_sharp', path: 'assets/impact/sharp.png', frame: [150, 100], center: [130,50] ,frames: 9, frameRate: 30 },
    { key: 'impact_blunt', path: 'assets/impact/blunt.png', frame: [150, 150], center: [122, 75] ,frames: 6, frameRate: 30 },
    { key: 'impact_wee', path: 'assets/impact/wee.png', frame: [100, 100], frames: 6, frameRate: 30 },
    { key: 'impact_ground', path: 'assets/impact/groundImpact.png', frame: [150, 150], center: [75, 132], frames: 4, frameRate: 20 }
];

const IMPACT_STYLES = {
    sharp: { key: 'impact_sharp', minSpeed: 700, scale: 1 },
    smallSharp: { key: 'impact_sharp', minSpeed: 700, scale: 0.6 },
    blunt: { key: 'impact_blunt', minSpeed: 450, scale: 1 },
    explosion: { minSpeed: 450, scale: 0.7 },
    wee: { key: 'impact_wee', minSpeed: 0, scale: 1 }
};

const WEE_SPEED = { min: 1, max: 250 };
const IMPACT_DEPTH = 8;
const GROUND_IMPACT_REPEAT_MS = 150;

export function preloadImpactTextures(load) {
    IMPACT_TEXTURES.forEach(({ key, path, frame }) => {
        load.spritesheet(key, path, { frameWidth: frame[0], frameHeight: frame[1] });
    });
}

export function createImpactAnimations(scene) {
    IMPACT_TEXTURES.forEach(({ key, frames, frameRate }) => {
        if (scene.anims.exists(key) || !scene.textures.exists(key)) return;
        scene.anims.create({
            key,
            frames: scene.anims.generateFrameNumbers(key, { start: 0, end: frames - 1 }),
            frameRate,
            repeat: 0
        });
    });
}

function fighterImpact(attacker) {
    const impact = getCharacterStat(attacker, 'impact', null);
    if (typeof impact === 'function') return impact(attacker);
    return impact;
}

function kbPercent(target) {
    return (target.KBmultiplier ?? 1) * 100 - 100;
}

export function pickImpact(attacker, target, speed, override) {
    if (override === false) return null;
    if (typeof override === 'string') return { style: override };
    if (override?.weaponAngle !== undefined) {
        const own = fighterImpact(attacker) ?? { style: 'wee' };
        return { ...own, weaponAngle: override.weaponAngle, facing: override.facing };
    }
    if (override?.heavyAboveKbPercent !== undefined) {
        const heavy = fighterImpact(attacker);
        if (heavy && kbPercent(target) > override.heavyAboveKbPercent) return heavy;
        return { style: 'wee' };
    }
    if (override) return override;
    const impact = fighterImpact(attacker);
    const style = IMPACT_STYLES[impact?.style];
    if (style && speed >= style.minSpeed) return impact;
    if (speed >= WEE_SPEED.min && speed <= WEE_SPEED.max) return { style: 'wee' };
    return null;
}

export function spawnImpact(scene, target, impact, launchX) {
    const style = IMPACT_STYLES[impact?.style];
    if (!style) return;
    const scale = style.scale * (impact.scale ?? 1);
    if (impact.style === 'explosion') {
        spawnExplosion(scene, target, scale);
        return;
    }
    if (!scene.anims.exists(style.key)) return;
    let side = impact.facing ?? Math.sign(launchX);
    if (side === 0) side = 1;
    let tilt = Phaser.Math.DegToRad(impact.tiltUp ?? 0) * side;
    if (impact.weaponAngle !== undefined) tilt = Phaser.Math.DegToRad(impact.weaponAngle) * side;
    const sprite = scene.add.sprite(target.x, target.y, style.key)
        .setDepth(IMPACT_DEPTH)
        .setFlipX(side < 0)
        .setRotation(tilt)
        .setScale(scale);
    const sheet = IMPACT_TEXTURES.find(t => t.key === style.key);
    if (sheet?.center) {
        let originX = sheet.center[0] / sheet.frame[0];
        if (side < 0) originX = 1 - originX;
        sprite.setOrigin(originX, sheet.center[1] / sheet.frame[1]);
    }
    if (impact.tint !== undefined) sprite.setTint(impact.tint);
    scene.objs.add(sprite);
    sprite.play(style.key);
    sprite.anims.timeScale = impact.speed ?? 1;
    sprite.once(`animationcomplete-${style.key}`, () => sprite.destroy());
}

export function spawnGroundImpact(scene, player, normalX, normalY, scale = 1) {
    const sheet = IMPACT_TEXTURES.find(t => t.key === 'impact_ground');
    if (!sheet || !scene.anims.exists(sheet.key) || !player.body) return;
    if (scene.time.now - (player.lastGroundImpactAt ?? -Infinity) < GROUND_IMPACT_REPEAT_MS) return;
    player.lastGroundImpactAt = scene.time.now;
    const body = player.body;
    const x = body.center.x - normalX * body.halfWidth;
    const y = body.center.y - normalY * body.halfHeight;
    const sprite = scene.add.sprite(x, y, sheet.key)
        .setOrigin(sheet.center[0] / sheet.frame[0], sheet.center[1] / sheet.frame[1])
        .setRotation(Math.atan2(normalY, normalX) + Math.PI / 2)
        .setDepth(IMPACT_DEPTH)
        .setScale(scale);
    scene.objs.add(sprite);
    sprite.play(sheet.key);
    sprite.once(`animationcomplete-${sheet.key}`, () => sprite.destroy());
}

export function showHitImpact(scene, attacker, target, speed, launchX, override) {
    const impact = pickImpact(attacker, target, speed, override);
    if (!impact) return;
    let shown = impact;
    if (impact.style === 'wee') {
        shown = { scale: fighterImpact(attacker)?.weeScale, ...impact };
    }
    spawnImpact(scene, target, shown, launchX);
}
