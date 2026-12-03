// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

const HIT_DEBUG = { fadeMs: 350, hit: 0x33dd55, miss: 0xff4444, hurtbox: 0xffdd33, fillAlpha: 0.12, depth: 9999, grindLingerMs: 150 };

let enabled = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hitboxes');

export function hitDebugEnabled() {
    return enabled;
}

export function toggleHitDebug() {
    enabled = !enabled;
    return enabled;
}

export function drawEligibility(attacker, target, { hitboxes, hurtbox, verticalReach, eligible }) {
    const scene = attacker.scene;
    if (!enabled || !scene?.add || !target) return;
    let color;
    if (eligible) {
        color = HIT_DEBUG.hit;
    } else {
        color = HIT_DEBUG.miss;
    }
    const debug = scene.add.graphics().setDepth(HIT_DEBUG.depth);
    scene.objs?.add(debug);
    for (const box of hitboxes) {
        debug.fillStyle(color, HIT_DEBUG.fillAlpha).fillPoints(box, true);
        debug.lineStyle(2, color, 0.9).strokePoints(box, true);
    }
    if (verticalReach) {
        const { x, y } = attacker;
        const span = 200;
        debug.lineStyle(1, color, 0.6)
            .lineBetween(x - span, y - verticalReach.up, x + span, y - verticalReach.up)
            .lineBetween(x - span, y + verticalReach.down, x + span, y + verticalReach.down);
    }
    debug.lineStyle(2, HIT_DEBUG.hurtbox, 0.9)
        .strokeRect(hurtbox.left, hurtbox.top, hurtbox.right - hurtbox.left, hurtbox.bottom - hurtbox.top);
    scene.tweens.add({ targets: debug, alpha: 0, duration: HIT_DEBUG.fadeMs, onComplete: () => debug.destroy() });
}

function drawGrindFrame(attacker, grind) {
    const debug = grind.graphics;
    debug.clear();
    const recent = attacker.scene.time.now - grind.tickedAt <= HIT_DEBUG.grindLingerMs;
    if (!enabled || !attacker.active || !recent) {
        debug.setVisible(false);
        return;
    }
    let color;
    if (grind.touching) {
        color = HIT_DEBUG.hit;
    } else {
        color = HIT_DEBUG.miss;
    }
    for (const box of grind.getShape() ?? []) {
        if (!box) continue;
        debug.fillStyle(color, HIT_DEBUG.fillAlpha).fillPoints(box, true);
        debug.lineStyle(2, color, 0.9).strokePoints(box, true);
    }
    debug.setVisible(true);
}

export function trackGrindHitbox(attacker, getShape, touching) {
    const scene = attacker.scene;
    if (!scene?.add) return;
    let grind = attacker.grindDebug;
    if (!grind || !grind.graphics.active) {
        const graphics = scene.add.graphics().setDepth(HIT_DEBUG.depth);
        scene.objs?.add(graphics);
        grind = { graphics, getShape, touching, tickedAt: 0 };
        attacker.grindDebug = grind;
        const redraw = () => drawGrindFrame(attacker, grind);
        scene.events.on('postupdate', redraw);
        const cleanup = () => {
            scene.events.off('postupdate', redraw);
            if (graphics.active) graphics.destroy();
        };
        attacker.once('destroy', cleanup);
        scene.events.once('shutdown', cleanup);
    }
    grind.getShape = getShape;
    grind.touching = touching;
    grind.tickedAt = scene.time.now;
}
