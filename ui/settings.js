// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { COLORS, HEX, makeButton, makePanel, textStyle } from './theme.js';
import { isPhoneScreen } from './touchAssist.js';
import { openAdvancedInfo } from './advancedInfo.js';
import { addAchievementsButton, openAchievements, openOverlayScene, setAchievementsButtonTint } from './achievementsButton.js';
import { readAccount } from '../mp/accountStore.js';

const STORAGE_KEY = 'blockBattleSettings';
const VOLUME_STEP = 0.1;
const MATCH_SCENES = ['GameScene', 'OnlineGameScene'];
const LAYOUT = { width: 620, margin: 36, controlWidth: 194, arrowGap: 75 };
LAYOUT.labelX = 500 - LAYOUT.width / 2 + LAYOUT.margin;
LAYOUT.controlX = 500 + LAYOUT.width / 2 - LAYOUT.margin - LAYOUT.controlWidth / 2;

export const TOUCH_LAYOUTS = ['DPAD', 'THUMBSTICK'];
const SCREEN_SHAKE = { DEFAULT: 1, REDUCED: 0.4, NONE: 0 };
const SCREEN_SHAKE_OPTIONS = Object.keys(SCREEN_SHAKE);
const ATTACK_TRIGGERS = ['BOTH', 'CHARGE ATKS', 'LIGHT ATKS'];

const DEFAULTS = { masterVolume: 1, gameVolume: 1, touchControls: null, screenShake: 'DEFAULT', hitParticles: true, attackTrigger: 'BOTH' };

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
        return { ...DEFAULTS, ...saved };
    } catch {
        return { ...DEFAULTS };
    }
}

let settings = loadSettings();

function saveSettings() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
    }
}

export function getTouchLayout() {
    if (TOUCH_LAYOUTS.includes(settings.touchControls)) {
        return settings.touchControls;
    }
    if (isPhoneScreen()) {
        return 'THUMBSTICK';
    }
    return 'DPAD';
}

function getScreenShakeOption() {
    if (SCREEN_SHAKE_OPTIONS.includes(settings.screenShake)) {
        return settings.screenShake;
    }
    return 'DEFAULT';
}

export function getScreenShakeScale() {
    return SCREEN_SHAKE[getScreenShakeOption()];
}

export function hitParticlesEnabled() {
    return settings.hitParticles !== false;
}
export function getAttackTrigger() {
    if (ATTACK_TRIGGERS.includes(settings.attackTrigger)) {
        return settings.attackTrigger;
    }
    return 'BOTH';
}

export function usesThumbstick() {
    return getTouchLayout() === 'THUMBSTICK';
}

function matchRunning(game) {
    return MATCH_SCENES.some(key => game.scene.isActive(key));
}

export function applyVolume(game, inMatch = matchRunning(game)) {
    if (!game?.sound) return;
    let volumePart;
    if (inMatch) {
        volumePart = settings.gameVolume;
    } else {
        volumePart = 1;
    }
    game.sound.volume = settings.masterVolume * volumePart;
}

export function useMatchVolume(scene) {
    applyVolume(scene.game, true);
    scene.events.once('shutdown', () => applyVolume(scene.game, false));
}

function stepVolume(value, direction) {
    return Phaser.Math.Clamp(Math.round((value + direction * VOLUME_STEP) * 10) / 10, 0, 1);
}

const percent = value => `${Math.round(value * 100)}%`;

function setEnabled({ box, text }, enabled) {
    box.setFillStyle(HEX.button).setStrokeStyle(4, HEX.border);
    let color;
    if (enabled) {
        color = COLORS.text;
    } else {
        color = COLORS.cpu;
    }
    text.setColor(color);
    if (enabled) box.setInteractive({ useHandCursor: true });
    else box.disableInteractive();
}

export function addSettingsButton(scene, {
    x = 968,
    y = 32,
    scale = 0.12,
    depth = 3000,
    container = null,
    onPress,
    texture = 'settingsBtn',
    pressedTexture = 'pressedSettingsBtn',
    tint = null
} = {}) {
    const button = scene.add.image(x, y, texture)
        .setScale(scale)
        .setScrollFactor(0)
        .setDepth(depth)
        .setInteractive({ useHandCursor: true });
    if (tint !== null) button.setTint(tint);
    button.skin = { texture, pressedTexture };
    container?.add(button);
    const lift = () => button.setTexture(button.skin.texture);
    button.on('pointerdown', () => {
        button.setTexture(button.skin.pressedTexture);
        (onPress ?? (() => openSettings(scene, { container })))();
    });
    scene.input.on('pointerup', lift);
    button.on('pointerout', lift);
    if (!onPress && !MATCH_SCENES.includes(scene.sys.settings.key) && !matchRunning(scene.game)) {
        button.achievementsButton = addAchievementsButton(scene, { x, depth, container });
        setAchievementsButtonTint(scene, button.achievementsButton, tint);
    }
    return button;
}

export function setSettingsButtonTint(scene, button, tint) {
    const grey = tint !== null && scene.textures.exists('settingsBtnGrey') && scene.textures.exists('pressedSettingsBtnGrey');
    if (grey) {
        button.skin = { texture: 'settingsBtnGrey', pressedTexture: 'pressedSettingsBtnGrey' };
    } else {
        button.skin = { texture: 'settingsBtn', pressedTexture: 'pressedSettingsBtn' };
    }
    button.setTexture(button.skin.texture);
    if (grey) button.setTint(tint);
    else button.clearTint();
    if (button.achievementsButton) setAchievementsButtonTint(scene, button.achievementsButton, tint);
    return button;
}

export function openSettings(scene, { container = null, onClose } = {}) {
    if (scene.settingsPanel) return scene.settingsPanel;
    const parts = [];
    const add = (...objects) => {
        for (const object of objects) {
            object.setScrollFactor?.(0);
            object.setDepth?.(6000 + parts.length);
            container?.add(object);
            parts.push(object);
        }
    };
    const touch = scene.sys.game.device.input.touch;
    const showInfo = !MATCH_SCENES.includes(scene.sys.settings.key) || Boolean(scene.openCharacterInfo);
    const showAchievements = matchRunning(scene.game);
    const showAccount = !showAchievements && Boolean(scene.scene.manager.keys.AccountScene);
    const touchRow = 5;
    let infoRow;
    if (touch) {
        infoRow = 6;
    } else {
        infoRow = 5;
    }
    let achievementsRowPart;
    if (showInfo) {
        achievementsRowPart = 1;
    } else {
        achievementsRowPart = 0;
    }
    const achievementsRow = infoRow + achievementsRowPart;
    let rowsPart;
    if (showAchievements || showAccount) {
        rowsPart = 1;
    } else {
        rowsPart = 0;
    }
    const rows = achievementsRow + rowsPart;
    let rowGap;
    if (rows > 7) {
        rowGap = 52;
    } else if (rows > 5) {
        rowGap = 58;
    } else {
        rowGap = 70;
    }
    const height = 170 + rows * rowGap;
    const top = 300 - height / 2;

    add(scene.add.rectangle(500, 300, 1000, 600, 0x000000, 0.6).setInteractive());
    add(makePanel(scene, 500, 300, LAYOUT.width, height));
    add(scene.add.text(500, top + 45, 'SETTINGS', textStyle('title')).setOrigin(0.5));

    const rowY = index => top + 115 + index * rowGap;
    const label = (index, text) => add(scene.add.text(LAYOUT.labelX, rowY(index), text, textStyle('body', { fontSize: '22px' })).setOrigin(0, 0.5));

    const volumeRow = (index, title, key) => {
        label(index, title);
        const value = scene.add.text(LAYOUT.controlX, rowY(index), percent(settings[key]), textStyle('body', { fontSize: '22px', fill: COLORS.accent }))
            .setOrigin(0.5);
        const less = makeButton(scene, LAYOUT.controlX - LAYOUT.arrowGap, rowY(index), 44, 40, '<', () => change(-1), 22);
        const more = makeButton(scene, LAYOUT.controlX + LAYOUT.arrowGap, rowY(index), 44, 40, '>', () => change(1), 22);
        const refresh = () => {
            value.setText(percent(settings[key]));
            setEnabled(less, settings[key] > 0);
            setEnabled(more, settings[key] < 1);
        };
        const change = direction => {
            settings[key] = stepVolume(settings[key], direction);
            saveSettings();
            applyVolume(scene.game);
            refresh();
        };
        add(less.box, less.text, more.box, more.text, value);
        refresh();
    };

    volumeRow(0, 'MASTER VOLUME', 'masterVolume');
    volumeRow(1, 'IN GAME VOLUME', 'gameVolume');

    label(2, 'SCREEN SHAKE');
    const shake = makeButton(scene, LAYOUT.controlX, rowY(2), LAYOUT.controlWidth, 40, getScreenShakeOption(), () => {
        const next = SCREEN_SHAKE_OPTIONS[(SCREEN_SHAKE_OPTIONS.indexOf(getScreenShakeOption()) + 1) % SCREEN_SHAKE_OPTIONS.length];
        settings.screenShake = next;
        saveSettings();
        shake.text.setText(next);
    }, 20);
    add(shake.box, shake.text);

    label(3, 'HIT PARTICLES');
    let makeButtonArg2;
    if (hitParticlesEnabled()) {
        makeButtonArg2 = 'ON';
    } else {
        makeButtonArg2 = 'OFF';
    }
    const particles = makeButton(scene, LAYOUT.controlX, rowY(3), LAYOUT.controlWidth, 40, makeButtonArg2, () => {
        settings.hitParticles = !hitParticlesEnabled();
        saveSettings();
        let textValue;
        if (hitParticlesEnabled()) {
            textValue = 'ON';
        } else {
            textValue = 'OFF';
        }
        particles.text.setText(textValue);
    }, 20);
    add(particles.box, particles.text);

    label(4, 'ATTACK TRIGGERS');
    const trigger = makeButton(scene, LAYOUT.controlX, rowY(4), LAYOUT.controlWidth, 40, getAttackTrigger(), () => {
        const next = ATTACK_TRIGGERS[(ATTACK_TRIGGERS.indexOf(getAttackTrigger()) + 1) % ATTACK_TRIGGERS.length];
        settings.attackTrigger = next;
        saveSettings();
        trigger.text.setText(next);
    }, 20);
    add(trigger.box, trigger.text);

    if (touch) {
        label(touchRow, 'TOUCH CONTROLS');
        const toggle = makeButton(scene, LAYOUT.controlX, rowY(touchRow), LAYOUT.controlWidth, 40, getTouchLayout(), () => {
            const next = TOUCH_LAYOUTS[(TOUCH_LAYOUTS.indexOf(getTouchLayout()) + 1) % TOUCH_LAYOUTS.length];
            settings.touchControls = next;
            saveSettings();
            toggle.text.setText(next);
        }, 20);
        add(toggle.box, toggle.text);
        if (matchRunning(scene.game)) {
            add(scene.add.text(LAYOUT.controlX, rowY(touchRow) + 30, 'STARTS NEXT MATCH', textStyle('body', { fontSize: '13px', fill: COLORS.muted }))
                .setOrigin(0.5));
        }
    }

    const dismiss = () => {
        parts.forEach(object => object.destroy());
        scene.settingsPanel = null;
        scene.input.keyboard?.off('keydown-ESC', close);
    };
    const close = () => {
        dismiss();
        onClose?.();
    };

    if (showInfo) {
        label(infoRow, 'FIGHTER INFO');
        const view = makeButton(scene, LAYOUT.controlX, rowY(infoRow), LAYOUT.controlWidth, 40, 'VIEW', () => {
            dismiss();
            const reopen = () => openSettings(scene, { container, onClose });
            if (scene.openCharacterInfo) scene.openCharacterInfo(reopen);
            else openAdvancedInfo(scene, { container, onClose: reopen });
        }, 20);
        add(view.box, view.text);
    }
    if (showAchievements) {
        label(achievementsRow, 'ACHIEVEMENTS');
        const icon = scene.add.image(LAYOUT.controlX, rowY(achievementsRow), 'achievementsButton')
            .setDisplaySize(rowGap - 16, rowGap - 16)
            .setInteractive({ useHandCursor: true });
        icon.on('pointerdown', () => {
            dismiss();
            openAchievements(scene, { onClose: () => openSettings(scene, { container, onClose }) });
        });
        add(icon);
    }
    if (showAccount) {
        label(achievementsRow, 'ACCOUNT');
        const name = readAccount()?.name;
        let makeButtonArg;
        if (name && name.length > 10) {
            makeButtonArg = 15;
        } else {
            makeButtonArg = 20;
        }
        const account = makeButton(scene, LAYOUT.controlX, rowY(achievementsRow), LAYOUT.controlWidth, 40, name ?? 'SIGN IN', () => {
            dismiss();
            openOverlayScene(scene, 'AccountScene', { onClose: () => openSettings(scene, { container, onClose }) });
        }, makeButtonArg);
        if (name) account.text.setColor(COLORS.accent);
        add(account.box, account.text);
    }
    const back = makeButton(scene, 500, top + height - 45, 200, 44, 'BACK', close);
    add(back.box, back.text);
    scene.input.keyboard?.once('keydown-ESC', close);
    scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown-ESC', close));

    scene.settingsPanel = { close };
    return scene.settingsPanel;
}
