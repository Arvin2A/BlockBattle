// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { COLORS, FONTS, textStyle } from './theme.js';
import { getButtonTint } from './matchButtons.js';
import { hitDebugEnabled, toggleHitDebug } from '../combat/hitDebug.js';

const DEBUG_BUTTON = {
    x: 968,
    y: 140,
    scale: 0.12,
    depth: 1999,
    size: 400,
    border: 16,
    fontSize: 260,
    confirmMs: 500,
    textures: { up: 'debugBtn', down: 'debugBtnPressed' },
    up: { fill: '#e5b766', stroke: '#967b4b', text: '#fff0cf' },
    down: { fill: '#927541', stroke: '#604f30', text: '#9c8a6a' }
};

function drawButtonTexture(scene, key, colors) {
    if (scene.textures.exists(key)) return;
    const { size, border, fontSize } = DEBUG_BUTTON;
    const texture = scene.textures.createCanvas(key, size, size);
    const ctx = texture.getContext();
    ctx.fillStyle = colors.stroke;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = colors.fill;
    ctx.fillRect(border, border, size - border * 2, size - border * 2);
    ctx.fillStyle = colors.text;
    ctx.font = `${fontSize}px ${FONTS.body}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D', size / 2, size / 2 + fontSize * 0.04);
    texture.refresh();
}

function stateTexture(on) {
    if (on) return DEBUG_BUTTON.textures.down;
    return DEBUG_BUTTON.textures.up;
}

export function addDebugButton(scene, { container = null, onToggle } = {}) {
    drawButtonTexture(scene, DEBUG_BUTTON.textures.up, DEBUG_BUTTON.up);
    drawButtonTexture(scene, DEBUG_BUTTON.textures.down, DEBUG_BUTTON.down);
    const button = scene.add.image(DEBUG_BUTTON.x, DEBUG_BUTTON.y, stateTexture(hitDebugEnabled()))
        .setScale(DEBUG_BUTTON.scale)
        .setScrollFactor(0)
        .setDepth(DEBUG_BUTTON.depth)
        .setInteractive({ useHandCursor: true });
    const tint = getButtonTint(scene);
    if (tint !== null) button.setTint(tint);
    container?.add(button);

    const hint = scene.add.text(DEBUG_BUTTON.x, DEBUG_BUTTON.y + 34, 'TAP AGAIN',
        textStyle('body', { fontSize: '12px', fill: COLORS.accent, stroke: COLORS.stroke, strokeThickness: 3 }))
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(DEBUG_BUTTON.depth)
        .setVisible(false);
    container?.add(hint);

    let armedUntil = 0;
    let disarm = null;
    const refresh = () => {
        hint.setVisible(false);
        button.setTexture(stateTexture(hitDebugEnabled()));
    };
    button.on('pointerdown', () => {
        if (scene.settingsPanel || scene.advancedInfo || scene.gamePaused || scene.gameEnded) return;
        const now = Date.now();
        disarm?.remove(false);
        if (now < armedUntil) {
            armedUntil = 0;
            const on = toggleHitDebug();
            refresh();
            onToggle?.(on);
            return;
        }
        armedUntil = now + DEBUG_BUTTON.confirmMs;
        scene.sound.play('hover2');
        button.setTexture(stateTexture(!hitDebugEnabled()));
        hint.setVisible(true);
        disarm = scene.time.delayedCall(DEBUG_BUTTON.confirmMs, () => {
            armedUntil = 0;
            refresh();
        });
    });

    return {
        refresh,
        setVisible(visible) {
            button.setVisible(visible);
            if (!visible) hint.setVisible(false);
            return this;
        }
    };
}
