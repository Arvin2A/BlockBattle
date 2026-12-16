// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { damagePlank as damageAxemanPlank, fadeOutWall } from '../playerAttackScripts/axeman.js';

export { fadeOutWall };
import { spawnDirtBurst } from './effects.js';
import { getCharacterStat } from './characterStats.js';

// The plank scripts only need spawnDirtBurst from the shared api.
const plankApi = { spawnDirtBurst };

// True when a wall stands between attacker and target. Fighters hit through
// the walls they placed themselves, unless the wall blocks its owner too.
export function isBlockedByWall(attacker, target) {
    const planks = attacker.scene?.planks;
    if (!planks) return false;
    const line = new Phaser.Geom.Line(attacker.x, attacker.y, target.x, target.y);
    return planks.getChildren().some(plank =>
        plank.active && plank.body?.enable && (plank.owner !== attacker || plank.blocksOwner) &&
        Phaser.Geom.Intersects.LineToRectangle(line, plank.body)
    );
}

export function damagePlank(scene, plank, damage, fromX = null) {
    damageAxemanPlank(plankApi, scene, plank, damage, fromX);
}

// Damages every plank the attack sprite overlaps. Call it when the swing
// actually connects (after any windup), not when it starts. A character's
// plankDamageScale stat multiplies the attack's own value.
// Each swing (attackSequence) damages a plank at most once.
export function damagePlanksInAttack(attacker, damage, options = {}) {
    const scene = attacker.scene;
    if (!scene?.planks || !attacker.atk?.active || !(damage > 0)) return false;

    const attackSequence = attacker.attackSequence ?? 0;
    if (attacker.lastPlankDamageSequence === attackSequence) return false;
    const hit = damagePlanksInBounds(attacker, attacker.atk.getBounds(), damage, options);
    if (hit) attacker.lastPlankDamageSequence = attackSequence;
    return hit;
}

function fullyCharged(attacker) {
    const release = attacker.chargeRelease;
    if (!release || !(release.fraction >= 1)) return false;
    return Boolean(release.inCall || release.sequence === attacker.attackSequence);
}

function wallDamageFrom(attacker, plank, damage, options) {
    if (plank.owner !== attacker || plank.ownerHitDamage === undefined) return damage;
    if (options.breaksOwnWalls || fullyCharged(attacker)) return damage;
    return plank.ownerHitDamage;
}

export function damagePlanksInBounds(attacker, bounds, damage, options = {}) {
    const scene = attacker.scene;
    if (!scene?.planks || !(damage > 0)) return false;
    damage *= getCharacterStat(attacker, 'plankDamageScale', 1);
    const intersectingPlanks = scene.planks.getChildren().filter(plank =>
        plank.active && plank.body?.enable &&
        Phaser.Geom.Intersects.RectangleToRectangle(bounds, plank.body)
    );
    if (intersectingPlanks.length === 0) return false;
    new Set(intersectingPlanks.map(plank => plank.plankParent ?? plank))
        .forEach(plank => damagePlank(scene, plank, wallDamageFrom(attacker, plank, damage, options), attacker.x));
    return true;
}
