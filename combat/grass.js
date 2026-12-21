// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { spawnDirtBurst, spawnHealFlash } from './effects.js';
import { isInvincible } from './knockback.js';
import { getCharacterStat } from './characterStats.js';

export const MALEVOLENT_GRASS = { damage: 0.05, speedScale: 0.5 };
const GRASS_DAMAGE = 0.025;
const MALEVOLENT_CUT_HEAL = { amount: 0.03, minKB: 1, flashMs: 200, sound: 'slateheal' };
const MALEVOLENT_PARTICLES = { everyMs: 120, count: 3, minSize: 2, maxSize: 4, colors: [0x5a0008, 0x8a0010, 0xb3121f], minMs: 300, maxMs: 500 };

function spawnMalevolentParticles(scene, player) {
    if (scene.time.now < (player.nextMalevolentParticleTime ?? 0)) return;
    player.nextMalevolentParticleTime = scene.time.now + MALEVOLENT_PARTICLES.everyMs;
    spawnDirtBurst(
        scene, player.x, player.y,
        MALEVOLENT_PARTICLES.count, MALEVOLENT_PARTICLES.minSize, MALEVOLENT_PARTICLES.maxSize, 1,
        MALEVOLENT_PARTICLES.colors, MALEVOLENT_PARTICLES.minMs, MALEVOLENT_PARTICLES.maxMs
    );
}

function healFromMalevolentGrass(scene, cutter) {
    cutter.KBmultiplier = Math.max(MALEVOLENT_CUT_HEAL.minKB, cutter.KBmultiplier - MALEVOLENT_CUT_HEAL.amount);
    spawnHealFlash(scene, cutter, MALEVOLENT_CUT_HEAL.flashMs);
    scene.sound.play(MALEVOLENT_CUT_HEAL.sound);
}
const IN_GRASS = { fullStage: 3, fullFrame: 2, originY: 1 - 37.5 / 80 };
const GRASS_TEXTURES = {
    normal: { grow: 'upgrassGrow', in: 'ingrass' },
    malevolent: { grow: 'upgrassGrowMalevolent', in: 'ingrassMalevolent' }
};

function grassTextures(grass) {
    if (grass.malevolent) return GRASS_TEXTURES.malevolent;
    return GRASS_TEXTURES.normal;
}

function nearestGrownGrass(player, touching) {
    let nearest = null;
    for (const grass of touching) {
        if (grass.grassStage < IN_GRASS.fullStage) continue;
        if (!nearest || Math.abs(grass.x - player.x) < Math.abs(nearest.x - player.x)) nearest = grass;
    }
    return nearest;
}

function showInGrass(grass, occupied) {
    if (grass.grassStage < IN_GRASS.fullStage) return;
    const textures = grassTextures(grass);
    const parted = grass.texture.key === textures.in;
    if (occupied && !parted) {
        grass.setTexture(textures.in).setOrigin(0.5, IN_GRASS.originY);
    } else if (!occupied && parted) {
        grass.setTexture(textures.grow, IN_GRASS.fullFrame).setOrigin(0.5, 0.5);
    }
}

export function removeGrass(scene, grass, cutter) {
    if (!grass || !grass.active) return;
    const index = scene.scytheGrass.indexOf(grass);
    if (index !== -1) scene.scytheGrass.splice(index, 1);
    if (cutter && cutter === grass.owner) {
        cutter.grassCutCount += 1;
        cutter.onGrassCut?.();
    }
    if (cutter) getCharacterStat(cutter, 'onCutGrass', null)?.(scene, cutter, grass);
    if (grass.malevolent && cutter && cutter.name !== 'SCYTHEMAN') healFromMalevolentGrass(scene, cutter);
    spawnDirtBurst(scene, grass.x, grass.y);
    grass.destroy();
    scene.sound.play('harvest');
}

export function cutNearbyGrass(scene, x, y, range, cutter) {
    let cut = 0;
    for (const grass of [...(scene.scytheGrass ?? [])]) {
        if (Phaser.Math.Distance.Between(x, y, grass.x, grass.y) <= range) {
            removeGrass(scene, grass, cutter);
            cut += 1;
        }
    }
    return cut;
}

export function cutGrassInSwing(attacker, range = 100, cutter = attacker) {
    const scene = attacker.scene;
    if (!scene || !scene.scytheGrass) return;

    const reach = Math.min(range, 130);
    const facingX = attacker.lastDir?.x ?? 0;
    for (const grass of [...scene.scytheGrass]) {
        const dx = grass.x - attacker.x;
        if (facingX !== 0 && dx * facingX < -25) continue;
        if (Phaser.Math.Distance.Between(attacker.x, attacker.y + 20, grass.x, grass.y) <= reach) {
            removeGrass(scene, grass, cutter);
        }
    }
}

export function getGrassPlatform(scene, x, feetY) {
    const platforms = [
        ...scene.gameState.map.platforms.getChildren(),
        ...scene.gameState.map.topPlatforms.getChildren()
    ];
    return platforms.find(platform =>
        platform.active && platform.body?.enable &&
        x >= platform.body.left && x <= platform.body.right &&
        Math.abs(platform.body.top - feetY) <= 8
    ) ?? null;
}

export function grassCutsThisStock(player) {
    return (player.grassCutCount || 0) - (player.grassCutBase || 0);
}

export function makeGrassMalevolent(grass) {
    if (grass.malevolent) return;
    const wasParted = grass.texture.key === GRASS_TEXTURES.normal.in;
    grass.malevolent = true;
    const textures = GRASS_TEXTURES.malevolent;
    if (wasParted) {
        grass.setTexture(textures.in);
    } else if (grass.anims.isPlaying) {
        grass.play({ key: textures.grow, startFrame: grass.frame.name });
    } else {
        grass.setTexture(textures.grow, grass.frame.name);
    }
}

export function plantGrass(scene, owner, x, y, malevolent = false) {
    if (!scene.scytheGrass) scene.scytheGrass = [];
    let textures = GRASS_TEXTURES.normal;
    if (malevolent) textures = GRASS_TEXTURES.malevolent;
    const grass = scene.add.sprite(x, y, textures.grow);
    grass.setDepth(3);
    grass.grassStage = 0;
    grass.owner = owner;
    grass.malevolent = malevolent;
    grass.on('animationupdate', (animation, frame) => {
        grass.grassStage = frame.index;
    });
    grass.play(textures.grow);
    scene.objs.add(grass);
    scene.scytheGrass.push(grass);
    return grass;
}

export function ownGrassNear(scene, owner, x, y, distance) {
    return (scene.scytheGrass ?? []).find(grass =>
        grass.active && grass.owner === owner &&
        Phaser.Math.Distance.Between(x, y, grass.x, grass.y) < distance
    ) ?? null;
}

export function hasOwnGrassNear(scene, owner, x, y, distance) {
    return Boolean(ownGrassNear(scene, owner, x, y, distance));
}

export function updateScythemanGrass(scene, players) {
    if (!scene.scytheGrass) scene.scytheGrass = [];

    const occupied = new Set();
    for (const key in players) {
        const player = players[key];
        const touching = scene.scytheGrass.filter(grass =>
            grass.active && grass.getBounds().contains(player.x, player.y + 20)
        );
        player.inGrass = touching.length > 0;
        const parted = nearestGrownGrass(player, touching);
        if (parted) occupied.add(parted);
        const inMalevolent = touching.some(grass => grass.malevolent);
        if (inMalevolent) spawnMalevolentParticles(scene, player);
        const isScytheman = player.name === 'SCYTHEMAN';
        const malevolent = !isScytheman && inMalevolent;
        let grassSpeedScale = 1;
        if (malevolent) grassSpeedScale = MALEVOLENT_GRASS.speedScale;
        player.grassSpeedScale = grassSpeedScale;
        const hurtByGrass = inMalevolent || (player.inGrass && !isScytheman);
        if (hurtByGrass && !isInvincible(player) && scene.time.now >= player.nextGrassDamageTime) {
            let grassDamage = GRASS_DAMAGE;
            if (inMalevolent) grassDamage = MALEVOLENT_GRASS.damage;
            player.KBmultiplier += grassDamage;
            player.nextGrassDamageTime = scene.time.now + 450;
            player.flash();
            scene.sound.play('grasstick');
        }
    }

    for (const grass of scene.scytheGrass) {
        if (grass.active) showInGrass(grass, occupied.has(grass));
    }

    for (const key in players) {
        const scytheman = players[key];
        if (scytheman.name !== 'SCYTHEMAN' || scytheman.noGrassTrail || !scytheman.body.blocked.down) continue;
        if (!getCharacterStat(scytheman, 'grassTrail', true)) continue;

        if (!getGrassPlatform(scene, scytheman.x, scytheman.body.bottom)) continue;
        if (hasOwnGrassNear(scene, scytheman, scytheman.x, scytheman.y, 45)) continue;
        if (scytheman.grassTrailX !== null && Phaser.Math.Distance.Between(
            scytheman.x, scytheman.y, scytheman.grassTrailX, scytheman.grassTrailY
        ) < 45) continue;

        plantGrass(scene, scytheman, scytheman.x, scytheman.y);
        scytheman.grassTrailX = scytheman.x;
        scytheman.grassTrailY = scytheman.y;
    }
}
