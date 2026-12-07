// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { COLORS, makeButton, makePanel, textStyle } from './theme.js';

const STORAGE_KEY = 'blockBattleWarnings';
const DEPTH = 6000;
const PANEL = { x: 500, y: 300, width: 540, height: 280 };

export const WARNINGS = {
    tournamentRostering: {
        version: '2026-12-07-1',
        timesToShow: 3,
        title: 'TOURNAMENT ROSTERING IS OPEN',
        body: 'ROSTERING FOR THE TOURNAMENT STARTS TODAY. IF YOU HAVEN\'T SIGNED UP YET, DO IT QUICK: EMAIL ZAMANARVIN@SEWANHAKASCHOOLS.ORG BEFORE THE SPOTS FILL UP.',
        proceedLabel: 'PROCEED'
    }
};

function loadShown() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
    } catch {
        return {};
    }
}

function timesShown(id, warning) {
    const saved = loadShown()[id];
    if (saved?.version === warning.version) return saved.shown ?? 0;
    return 0;
}

function countShown(id, warning) {
    try {
        const shown = loadShown();
        shown[id] = { version: warning.version, shown: timesShown(id, warning) + 1 };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(shown));
    } catch {
        return;
    }
}

export function warningOpen(scene) {
    return Boolean(scene.activeWarning);
}

export function withWarning(scene, id, onProceed, { onOpen = null, onClose = null } = {}) {
    if (scene.activeWarning) return;
    const warning = WARNINGS[id];
    if (!warning || timesShown(id, warning) >= warning.timesToShow) {
        onProceed();
        return;
    }
    countShown(id, warning);
    const parts = [];
    const add = (...objects) => {
        for (const object of objects) {
            object.setScrollFactor?.(0);
            object.setDepth?.(DEPTH + parts.length);
            parts.push(object);
        }
    };
    add(scene.add.rectangle(500, 300, 1000, 600, 0x000000, 0.6).setInteractive());
    add(makePanel(scene, PANEL.x, PANEL.y, PANEL.width, PANEL.height));
    add(scene.add.text(PANEL.x, PANEL.y - 100, warning.title, textStyle('title', { fontSize: '24px', fill: COLORS.accent })).setOrigin(0.5));
    add(scene.add.text(PANEL.x, PANEL.y - 15, warning.body,
        textStyle('body', { fontSize: '16px', align: 'center', wordWrap: { width: PANEL.width - 50 } })).setOrigin(0.5));

    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        parts.forEach(object => object.destroy());
        if (scene.activeWarning === handle) scene.activeWarning = null;
        onClose?.();
    };
    const proceed = () => {
        if (closed) return;
        close();
        onProceed();
    };
    const button = makeButton(scene, PANEL.x, PANEL.y + 85, 200, 46, warning.proceedLabel, proceed);
    add(button.box, button.text);

    const handle = { close };
    scene.activeWarning = handle;
    scene.events.once('shutdown', close);
    onOpen?.([{ button: button.box, action: proceed }]);
}
