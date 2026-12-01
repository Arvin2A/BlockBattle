// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

// Shared look for every screen: fonts, colors and the dark-panel button style
// that the online lobby started with.

export const FONTS = {
    title: 'GameFont',
    body: 'VCROSD'
};

export const COLORS = {
    p1: '#ff4343',
    p2: '#3d8bff',
    cpu: '#686868',
    accent: '#ffd34d',
    text: '#ffffff',
    muted: '#bbbbbb',
    error: '#ff6b6b',
    ready: '#2fa100',
    stroke: '#000000',
    new: '#5dff6a',
    changed: '#ffde4d',
    mastery: '#ff9a2e'
};

export const HEX = {
    p1: 0xff4343,
    p2: 0x3d8bff,
    cpu: 0x686868,
    // Character select only: in SIMULATION the two CPUs are told apart by these.
    simCpu1: 0x000000,
    simCpu2: 0xffffff,
    accent: 0xffd34d,
    mastery: 0xff9a2e,
    panel: 0x171717,
    panelHover: 0x444444,
    button: 0x111111,
    buttonHover: 0xffffff,
    border: 0x000000,
    borderHover: 0xbbbbbb,
    highlight: 0x808080,
    white: 0xffffff,
    error: 0xff6b6b,
    danger: 0xff1010,
    lockedPanel: 0x3a1414,
    lockedTint: 0xff8a8a,
    shieldP1: 0xff4343,
    shieldP1Stroke: 0xa01c1c,
    shieldP2: 0x3d8bff,
    shieldP2Stroke: 0x1a4fa8,
    shieldCpu: 0x8a8a8a,
    shieldCpuStroke: 0x444444
};

export const CHAOS_TIERS = {
    misc: { rank: -1, hex: 0xffffff, css: '#ffffff' },
    yellow: { rank: 0, hex: 0xffde4d, css: '#ffde4d' },
    orange: { rank: 1, hex: 0xff9a2e, css: '#ff9a2e' },
    red: { rank: 2, hex: 0xff4d4d, css: '#ff4d4d' },
    purple: { rank: 3, hex: 0xb46bff, css: '#b46bff' }
};

export function playerColor(slot) {
    if (slot === 'p2') {
        return COLORS.p2;
    }
    return COLORS.p1;
}

export function playerHex(slot) {
    if (slot === 'p2') {
        return HEX.p2;
    }
    return HEX.p1;
}

export function darken(hex, amount = 0.5) {
    const channel = shift => Math.round(((hex >> shift) & 0xff) * (1 - amount)) << shift;
    return channel(16) | channel(8) | channel(0);
}

export function textStyle(kind = 'body', overrides = {}) {
    let base;
    if (kind === 'title') {
        base = { fontFamily: FONTS.title, fontSize: '32px', fill: COLORS.text, stroke: COLORS.stroke, strokeThickness: 5 };
    } else {
        base = { fontFamily: FONTS.body, fontSize: '24px', fill: COLORS.text };
    }
    return { ...base, ...overrides };
}

export function makePanel(scene, x, y, width, height, alpha = 0.95) {
    return scene.add.rectangle(x, y, width, height, HEX.panel, alpha)
        .setStrokeStyle(3, HEX.border);
}

export function makeButton(scene, x, y, width, height, label, onClick, fontSize = 24) {
    const box = scene.add.rectangle(x, y, width, height, HEX.button)
        .setStrokeStyle(4, HEX.border)
        .setInteractive({ useHandCursor: true });
    const text = scene.add.text(x, y, label, textStyle('body', {
        fontSize: `${fontSize}px`,
        align: 'center',
        stroke: COLORS.stroke,
        strokeThickness: Math.max(3, Math.round(fontSize / 4))
    })).setOrigin(0.5);
    let restingStroke = null;
    box.on('pointerover', () => {
        restingStroke = { width: box.lineWidth, color: box.strokeColor };
        box.setFillStyle(HEX.buttonHover).setStrokeStyle(4, HEX.borderHover);
    });
    box.on('pointerout', () => {
        box.setFillStyle(HEX.button);
        if (restingStroke) box.setStrokeStyle(restingStroke.width, restingStroke.color);
        restingStroke = null;
    });
    box.on('pointerdown', () => {
        scene.sound.play('hover2');
        onClick();
    });
    return { box, text };
}
