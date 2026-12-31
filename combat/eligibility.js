// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { isInvincible } from './knockback.js';
import { isBlockedByWall } from './planks.js';
import { isTeammate } from './targets.js';
import { getHeatBonus } from './characterStats.js';
import { drawEligibility, hitDebugEnabled } from './hitDebug.js';

// Every check attackIsElligible makes can be skipped with one of these.
// Pass only the ones you need: attackIsElligible(a, t, 150, { ignoreCanAttack: true }).
export const DEFAULT_BYPASS_OPTIONS = Object.freeze({
    // Hit even while the attacker's attack is on cooldown. Used by abilities that
    // run on their own timers. A fighter in hitstun never lands a hit, so getting
    // hit mid-ability (PLUNGE's blade, a QUICKSLAM follow-up) cancels its hit.
    ignoreCanAttack: false,
    ignoreAttackerStun: false,
    // Hit a target more than 25px below, whichever way the attacker faces.
    allowTargetBelow: false,
    // Hit through spawn and dash invincibility.
    ignoreInvincibility: false,
    // Range is the only check; direction doesn't matter.
    ignoreFacing: false,
    // Hit through other fighters' walls. Your own walls never block you.
    ignoreWalls: false,
    // A pure check: no flash, no grass cutting, no hitstun bypass. For the bots.
    silent: false,
    comboHit: false,
    // Aim this way instead of attacker.lastDir, as { x, y }.
    direction: null,
    minDot: null,
    verticalReach: null,
    hitbox: null,
    extraLength: 0,
    cone: false,
    shape: null,
    showHitbox: false,
    solidPlatforms: false,
    ignorePlatforms: false,
    fixedRange: false
});

export const HITBOX = { back: 15, minHalfWidth: 30, maxHalfWidth: 80, widthScale: 0.45, belowStart: 25, belowHalfWidthScale: 0.6, coneSegments: 10 };

function aimOf(attacker, direction) {
    const aim = direction ?? attacker.lastDir ?? { x: attacker.facingX || 1, y: 0 };
    const length = Math.hypot(aim.x, aim.y);
    if (length < 0.0001) return { x: attacker.facingX || 1, y: 0 };
    return { x: aim.x / length, y: aim.y / length };
}

export function getHurtbox(target) {
    const body = target.body;
    if (body && body.width > 0 && body.height > 0) {
        return { left: body.x, top: body.y, right: body.x + body.width, bottom: body.y + body.height };
    }
    return { left: target.x, top: target.y, right: target.x, bottom: target.y };
}

function frontHalfWidth(range, minDot) {
    if (minDot !== null) {
        const spread = Math.sqrt(Math.max(0, 1 - minDot * minDot));
        return Math.max(HITBOX.minHalfWidth, range * spread);
    }
    return Math.min(HITBOX.maxHalfWidth, Math.max(HITBOX.minHalfWidth, range * HITBOX.widthScale));
}

function orientedBox(origin, aim, back, length, acrossMin, acrossMax) {
    const side = { x: -aim.y, y: aim.x };
    const at = (along, across) => ({
        x: origin.x + aim.x * along + side.x * across,
        y: origin.y + aim.y * along + side.y * across
    });
    return [at(-back, acrossMin), at(length, acrossMin), at(length, acrossMax), at(-back, acrossMax)];
}

function acrossLimits(aim, halfWidth, verticalReach) {
    if (!verticalReach || Math.abs(aim.y) > 0.01) return [-halfWidth, halfWidth];
    const down = Math.sign(aim.x) || 1;
    const low = Math.max(-halfWidth, Math.min(halfWidth, down * verticalReach.down));
    const high = Math.max(-halfWidth, Math.min(halfWidth, -down * verticalReach.up));
    return [Math.min(low, high), Math.max(low, high)];
}

function boxCorners(left, top, right, bottom) {
    return [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
}

function coneShape(origin, aim, range, minDot) {
    let halfAngle = Math.PI / 4;
    if (minDot !== null) halfAngle = Math.acos(Phaser.Math.Clamp(minDot, -1, 1));
    const center = Math.atan2(aim.y, aim.x);
    const points = [{ x: origin.x, y: origin.y }];
    for (let i = 0; i <= HITBOX.coneSegments; i++) {
        const angle = center - halfAngle + (2 * halfAngle * i) / HITBOX.coneSegments;
        points.push({ x: origin.x + Math.cos(angle) * range, y: origin.y + Math.sin(angle) * range });
    }
    return points;
}

function stretchedDown(box, distance) {
    const points = [...box, ...box.map(point => ({ x: point.x, y: point.y + distance }))]
        .sort((a, b) => a.x - b.x || a.y - b.y);
    const halfHull = ordered => {
        const hull = [];
        for (const point of ordered) {
            while (hull.length >= 2) {
                const from = hull[hull.length - 2];
                const to = hull[hull.length - 1];
                const turn = (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x);
                if (turn > 0) break;
                hull.pop();
            }
            hull.push(point);
        }
        hull.pop();
        return hull;
    };
    return [...halfHull(points), ...halfHull([...points].reverse())];
}

export function spriteRegion(sprite, region) {
    if (!sprite?.frame) return null;
    const frameWidth = sprite.frame.realWidth;
    const frameHeight = sprite.frame.realHeight;
    const matrix = sprite.getWorldTransformMatrix();
    const corner = (px, py) => {
        let x = px;
        if (sprite.flipX) x = frameWidth - px;
        const local = { x: x - sprite.displayOriginX, y: py - sprite.displayOriginY };
        return matrix.transformPoint(local.x, local.y, {});
    };
    return [
        corner(region.left, region.top),
        corner(region.right, region.top),
        corner(region.right, region.bottom),
        corner(region.left, region.bottom)
    ];
}

export function getHitboxes(attacker, range, options) {
    const { ignoreFacing, allowTargetBelow, direction, minDot, hitbox, verticalReach, cone, shape, extraLength } = options;
    if (shape) {
        let polygons = shape;
        if (typeof shape === 'function') polygons = shape();
        return (polygons ?? []).filter(Boolean);
    }
    const origin = { x: attacker.x, y: attacker.y };
    if (ignoreFacing) {
        return [boxCorners(origin.x - range, origin.y - range, origin.x + range, origin.y + range)];
    }
    const aim = aimOf(attacker, direction);
    if (cone) return [coneShape(origin, aim, range, minDot)];
    const halfWidth = (hitbox?.width ?? frontHalfWidth(range, minDot) * 2) / 2;
    let [acrossMin, acrossMax] = acrossLimits(aim, halfWidth, verticalReach);
    const sideX = -aim.y;
    if (hitbox?.extendX && Math.abs(sideX) > 0.5) {
        const across = hitbox.extendX * Math.sign(sideX);
        if (across > 0) acrossMax += across;
        else acrossMin += across;
    }
    let front = orientedBox(origin, aim, hitbox?.back ?? HITBOX.back, (hitbox?.length ?? range) + (extraLength ?? 0), acrossMin, acrossMax);
    if (hitbox?.stretchDown) front = stretchedDown(front, hitbox.stretchDown);
    const boxes = [front];
    if (allowTargetBelow) {
        const halfWidth = range * HITBOX.belowHalfWidthScale;
        boxes.push(boxCorners(origin.x - halfWidth, origin.y + HITBOX.belowStart, origin.x + halfWidth, origin.y + range));
    }
    return boxes;
}

function overlapsOnAxis(axis, a, b) {
    let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
    for (const p of a) {
        const d = p.x * axis.x + p.y * axis.y;
        aMin = Math.min(aMin, d);
        aMax = Math.max(aMax, d);
    }
    for (const p of b) {
        const d = p.x * axis.x + p.y * axis.y;
        bMin = Math.min(bMin, d);
        bMax = Math.max(bMax, d);
    }
    return aMax >= bMin && bMax >= aMin;
}

export function boxesOverlap(box, hurtCorners) {
    const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
    for (let i = 0; i < box.length; i++) {
        const next = box[(i + 1) % box.length];
        const edge = { x: next.x - box[i].x, y: next.y - box[i].y };
        if (Math.abs(edge.x) < 0.0001 && Math.abs(edge.y) < 0.0001) continue;
        axes.push({ x: -edge.y, y: edge.x });
    }
    return axes.every(axis => overlapsOnAxis(axis, box, hurtCorners));
}

function aimedToward(attacker, target, direction) {
    const aim = aimOf(attacker, direction);
    if (Math.abs(aim.y) > Math.abs(aim.x)) return true;
    return aim.x * (target.x - attacker.x) > 0;
}

export function punishesBlockStun(attacker, target, direction = null) {
    if (!target || target.blockStunnedBy !== attacker) return false;
    if (attacker.scene.time.now >= (target.blockStunnedUntil ?? 0)) return false;
    return aimedToward(attacker, target, direction);
}

export function continuesComboOn(attacker, target, direction = null) {
    if (!target || target.comboedBy !== attacker || target.comboedId !== attacker.comboId) return false;
    if (!attacker.combo || !(attacker.comboTimer > 0)) return false;
    return aimedToward(attacker, target, direction);
}

function hurtboxInReach(attacker, target, range, options) {
    const hurt = getHurtbox(target);
    const { verticalReach } = options;
    if (verticalReach && (hurt.bottom < attacker.y - verticalReach.up || hurt.top > attacker.y + verticalReach.down)) return false;
    const hurtCorners = boxCorners(hurt.left, hurt.top, hurt.right, hurt.bottom);
    return getHitboxes(attacker, range, options).some(box => boxesOverlap(box, hurtCorners));
}

export function attackIsElligible(attacker, target, range = 100, bypassOptions = {}) {
    if (typeof bypassOptions !== 'object' || bypassOptions === null) {
        throw new TypeError(
            'attackIsElligible: the 4th argument is now a bypassOptions object, ' +
            'e.g. { ignoreCanAttack: true, allowTargetBelow: true }'
        );
    }
    const eligible = checkEligibility(attacker, target, range, bypassOptions);
    if (hitDebugEnabled() && (!bypassOptions.silent || bypassOptions.showHitbox)) {
        const options = { ...DEFAULT_BYPASS_OPTIONS, ...bypassOptions };
        const reach = range + getHeatBonus(attacker, 'rangeBonus');
        drawEligibility(attacker, target, {
            hitboxes: getHitboxes(attacker, reach, options),
            hurtbox: getHurtbox(target),
            verticalReach: options.verticalReach,
            eligible
        });
    }
    return eligible;
}

function mapPlatforms(scene) {
    const map = scene?.gameState?.map;
    if (!map?.platforms) return [];
    const groups = [map.platforms, map.topPlatforms].filter(Boolean);
    return groups.flatMap(group => group.getChildren()).filter(platform => platform.active && platform.body?.enable);
}

function standingOnSomething(attacker) {
    const body = attacker.body;
    if (!body) return true;
    return Boolean(body.blocked.down || body.touching.down || attacker.onRamp);
}

export function isBlockedByPlatform(attacker, target) {
    const line = new Phaser.Geom.Line(attacker.x, attacker.y, target.x, target.y);
    return mapPlatforms(attacker.scene).some(platform => {
        const body = platform.body;
        const rect = new Phaser.Geom.Rectangle(body.x, body.y, body.width, Math.max(1, body.height));
        return Phaser.Geom.Intersects.LineToRectangle(line, rect);
    });
}

function checkEligibility(attacker, target, range, bypassOptions) {
    const options = { ...DEFAULT_BYPASS_OPTIONS, ...bypassOptions };
    const { ignoreCanAttack, ignoreAttackerStun, ignoreInvincibility, ignoreWalls, silent } = options;

    if ((attacker.hitstun && !ignoreAttackerStun) || target.eliminated || isTeammate(attacker, target)) return false;
    if (!ignoreCanAttack && !attacker.canAttack) return false;
    if (!ignoreInvincibility && isInvincible(target)) return false;
    const reach = range + getHeatBonus(attacker, 'rangeBonus');
    const punishes = !options.fixedRange && punishesBlockStun(attacker, target, options.direction);
    const comboed = options.comboHit && continuesComboOn(attacker, target, options.direction);
    if (!punishes && !comboed && !hurtboxInReach(attacker, target, reach, options)) return false;
    if (!ignoreWalls && isBlockedByWall(attacker, target)) return false;
    const platformsBlock = options.solidPlatforms || standingOnSomething(attacker);
    if (!options.ignorePlatforms && platformsBlock && isBlockedByPlatform(attacker, target)) return false;
    if (!silent) target.flash();
    if (!silent && ignoreCanAttack) attacker.attackBypassesHitstun = true;
    return true;
}
