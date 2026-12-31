// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { HEX } from './theme.js';

const DIRECTIONS = ['left', 'right', 'up', 'down'];
const HORIZONTAL_DEADZONE = 0.35;
const VERTICAL_DEADZONE = Math.sin(Math.PI * 26.5 / 180);
const SIDE_PER_VERTICAL = Math.tan(Math.PI * 27.5 / 180);
const MAX_BASE_DRIFT = 110;

export function addThumbstick(scene, { x, y, radius = 80, onChange, container = null }) {
    const base = scene.add.circle(x, y, radius, HEX.panel, 0.4)
        .setStrokeStyle(3, HEX.white, 0.35)
        .setScrollFactor(0)
        .setDepth(999)
        .setInteractive()
        .setData('silentHover', true);
    const knob = scene.add.circle(x, y, radius * 0.45, HEX.white, 0.35)
        .setScrollFactor(0)
        .setDepth(1000);
    container?.add(base);
    container?.add(knob);

    const held = { left: false, right: false, up: false, down: false };
    let pointerId = null;
    let centerX = x;
    let centerY = y;

    const clampDrift = (value, home) => Math.min(home + MAX_BASE_DRIFT, Math.max(home - MAX_BASE_DRIFT, value));

    const setHeld = next => {
        for (const direction of DIRECTIONS) {
            if (held[direction] === next[direction]) continue;
            held[direction] = next[direction];
            onChange(direction, next[direction]);
        }
    };

    const follow = pointer => {
        let dx = pointer.x - centerX;
        let dy = pointer.y - centerY;
        let distance = Math.hypot(dx, dy);
        if (distance > radius) {
            const pull = 1 - radius / distance;
            centerX = clampDrift(centerX + dx * pull, x);
            centerY = clampDrift(centerY + dy * pull, y);
            base.setPosition(centerX, centerY);
            dx = pointer.x - centerX;
            dy = pointer.y - centerY;
            distance = Math.hypot(dx, dy);
        }
        let scale = 1;
        if (distance > radius) scale = radius / distance;
        knob.setPosition(centerX + dx * scale, centerY + dy * scale);
        const nx = dx * scale / radius;
        const ny = dy * scale / radius;
        const sideways = Math.abs(nx) > HORIZONTAL_DEADZONE && Math.abs(nx) > Math.abs(ny) * SIDE_PER_VERTICAL;
        setHeld({
            left: sideways && nx < 0,
            right: sideways && nx > 0,
            up: ny < -VERTICAL_DEADZONE,
            down: ny > VERTICAL_DEADZONE
        });
    };

    const press = pointer => {
        if (pointerId !== null && pointerId !== pointer.id) return;
        pointerId = pointer.id;
        knob.setFillStyle(HEX.white, 0.6);
        follow(pointer);
    };

    const release = pointer => {
        if (pointer.id !== pointerId) return;
        pointerId = null;
        centerX = x;
        centerY = y;
        base.setPosition(x, y);
        knob.setPosition(x, y).setFillStyle(HEX.white, 0.35);
        setHeld({ left: false, right: false, up: false, down: false });
    };

    const move = pointer => {
        if (pointer.id === pointerId) follow(pointer);
    };

    return { circle: base, knob, press, move, release, sticky: true };
}
