// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

const HIT_DEBUG = { fadeMs: 350, hit: 0x33dd55, miss: 0xff4444, fillAlpha: 0.12, defaultFacingDot: 0.7, depth: 9999 };

let enabled = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hitboxes');

export function hitDebugEnabled() {
    return enabled;
}

export function toggleHitDebug() {
    enabled = !enabled;
    return enabled;
}

function coneHalfAngle(options) {
    if (options.ignoreFacing) return Math.PI;
    return Math.acos(options.minDot ?? HIT_DEBUG.defaultFacingDot);
}

export function drawEligibility(attacker, target, { range, options, eligible }) {
    const scene = attacker.scene;
    if (!enabled || !scene?.add || !target) return;
    let color;
    if (eligible) {
        color = HIT_DEBUG.hit;
    } else {
        color = HIT_DEBUG.miss;
    }
    const aim = options.direction ?? attacker.lastDir ?? { x: attacker.facingX || 1, y: 0 };
    const aimAngle = Math.atan2(aim.y, aim.x);
    const half = coneHalfAngle(options);
    const { x, y } = attacker;
    const debug = scene.add.graphics().setDepth(HIT_DEBUG.depth);
    scene.objs?.add(debug);
    debug.lineStyle(1, color, 0.5).strokeCircle(x, y, range);
    debug.fillStyle(color, HIT_DEBUG.fillAlpha).lineStyle(2, color, 0.9);
    if (half >= Math.PI) {
        debug.fillCircle(x, y, range);
    } else {
        debug.slice(x, y, range, aimAngle - half, aimAngle + half, false).fillPath();
        debug.beginPath().slice(x, y, range, aimAngle - half, aimAngle + half, false).strokePath();
    }
    if (options.verticalReach) {
        const { up, down } = options.verticalReach;
        debug.lineStyle(2, color, 0.9)
            .lineBetween(x - range, y - up, x + range, y - up)
            .lineBetween(x - range, y + down, x + range, y + down);
    }
    debug.lineStyle(2, color, 1).lineBetween(x, y, target.x, target.y).fillStyle(color, 1).fillCircle(target.x, target.y, 4);
    scene.tweens.add({ targets: debug, alpha: 0, duration: HIT_DEBUG.fadeMs, onComplete: () => debug.destroy() });
}
