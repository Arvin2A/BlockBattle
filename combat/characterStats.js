// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { CHARACTER_ATTACK_SCRIPTS } from '../playerAttackScripts/index.js';

export function getCharacterScript(attacker) {
    return CHARACTER_ATTACK_SCRIPTS[attacker.name];
}

// Per-character tuning lives in each attack script. A value in
// variantStats[variant] wins over the script's own value, which wins over fallback.
export function getCharacterStat(attacker, key, fallback) {
    const script = getCharacterScript(attacker);
    return script?.variantStats?.[attacker.variant]?.[key] ?? script?.[key] ?? fallback;
}

export function getHeatStat(player, key) {
    if (!player.heated) return 1;
    return getCharacterStat(player, 'heat', null)?.[key] ?? 1;
}

export function hazardScale(player) {
    return 1 / getCharacterStat(player, 'hazardResistance', 1);
}

export function hazardWeakness(player, scale) {
    return 1 - (1 - scale) * hazardScale(player);
}

export function getHeatBonus(player, key) {
    if (!player.heated) return 0;
    return getCharacterStat(player, 'heat', null)?.[key] ?? 0;
}

export function getAttackCooldown(attacker) {
    return getCharacterStat(attacker, 'attackCooldown', 400);
}

// kind is 'light' (normal hits) or 'finisher' (combo enders). Scripts set these
// in hitSounds; an array picks one at random. Light hits fall back to anyhit,
// finishers stay silent.
export function getHitSound(attacker, kind) {
    let soundPart;
    if (kind === 'light') {
        soundPart = 'anyhit';
    } else {
        soundPart = null;
    }
    const sound = getCharacterStat(attacker, 'hitSounds', null)?.[kind] ??
        soundPart;
    if (Array.isArray(sound)) {
        return Phaser.Utils.Array.GetRandom(sound);
    }
    return sound;
}

export function getAttackDamageScale(attacker) {
    let baseDamageScale;
    if (Number.isFinite(attacker.baseDamageScale)) {
        baseDamageScale = attacker.baseDamageScale;
    } else {
        baseDamageScale = 1;
    }
    let externalDamageScale;
    if (Number.isFinite(attacker.externalDamageScale)) {
        externalDamageScale = attacker.externalDamageScale;
    } else {
        externalDamageScale = 1;
    }

    let grassDamageScale;
    if (attacker.inGrass && attacker.name !== 'SCYTHEMAN') {
        grassDamageScale = 0.75;
    } else {
        grassDamageScale = 1;
    }

    return baseDamageScale * externalDamageScale * grassDamageScale * getHeatStat(attacker, 'damageScale');
}

// How much a fighter's launches are divided by. Scripts with grassCutResistance
// ({ perCut, max }) get more of it for every grass cut (SCYTHEMAN).
export function getKnockbackResistance(target) {
    let base;
    if (Number.isFinite(target.playerKBresistance) && target.playerKBresistance > 0) {
        base = target.playerKBresistance;
    } else {
        base = 1;
    }
    const heated = base * getHeatStat(target, 'resistanceScale');
    const grass = getCharacterStat(target, 'grassCutResistance', null);
    if (!grass) return heated;
    return heated * (1 + Math.min((target.grassCutCount || 0) * grass.perCut, grass.max));
}

export function isSuppressed(player) {
    return Boolean(player?.scene) && player.scene.time.now < (player.suppressedUntil ?? 0);
}
