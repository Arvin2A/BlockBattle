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
const ACTION_KEYBINDS = {
    EQR: { attack: 'E', special: 'Q', block: 'R' },
    JKL: { attack: 'J', special: 'K', block: 'L' }
};
export const ACTION_KEYBIND_OPTIONS = Object.keys(ACTION_KEYBINDS);
const SCROLL = { visibleRows: 4, rowGap: 72 };

const DEFAULTS = { masterVolume: 1, gameVolume: 1, touchControls: null, screenShake: 'DEFAULT', hitParticles: true, attackTrigger: 'BOTH', actionKeybinds: 'EQR', liveAchievements: true };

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

export function liveAchievementsEnabled() {
    return settings.liveAchievements !== false;
}

function liveAchievementsLabel() {
    if (liveAchievementsEnabled()) {
        return 'ON';
    }
    return 'OFF';
}

export function getAttackTrigger() {
    if (ATTACK_TRIGGERS.includes(settings.attackTrigger)) {
        return settings.attackTrigger;
    }
    return 'BOTH';
}

export function getActionKeybinds() {
    if (ACTION_KEYBIND_OPTIONS.includes(settings.actionKeybinds)) {
        return settings.actionKeybinds;
    }
    return 'EQR';
}

export function getActionKeys(option = getActionKeybinds()) {
    return ACTION_KEYBINDS[option];
}

export function actionKeyInMatch(game, code) {
    if (!matchRunning(game)) return false;
    return Object.values(getActionKeys()).some(key => `Key${key}` === code);
}

function actionKeybindHint(option) {
    const keys = getActionKeys(option);
    return `ATK ${keys.attack}  SPEC ${keys.special}  BLOCK ${keys.block}`;
}

function hitParticlesLabel() {
    if (hitParticlesEnabled()) {
        return 'ON';
    }
    return 'OFF';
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
    const rowGap = SCROLL.rowGap;
    const height = 180 + SCROLL.visibleRows * rowGap;
    const top = 300 - height / 2;
    const viewTop = top + 115;
    const viewBounds = { top: viewTop - rowGap / 2, bottom: viewTop + (SCROLL.visibleRows - 0.5) * rowGap };

    add(scene.add.rectangle(500, 300, 1000, 600, 0x000000, 0.6).setInteractive());
    add(makePanel(scene, 500, 300, LAYOUT.width, height));
    add(scene.add.text(500, top + 45, 'SETTINGS', textStyle('title')).setOrigin(0.5));

    const rows = [];
    const addRow = (title, build) => {
        const y = viewTop + rows.length * rowGap;
        const objects = [];
        const place = (...items) => {
            add(...items);
            objects.push(...items);
        };
        place(scene.add.text(LAYOUT.labelX, y, title, textStyle('body', { fontSize: '22px' })).setOrigin(0, 0.5));
        build(y, place);
        for (const object of objects) object.baseY = object.y;
        rows.push(objects);
    };

    const volumeRow = (title, key) => addRow(title, (y, place) => {
        const value = scene.add.text(LAYOUT.controlX, y, percent(settings[key]), textStyle('body', { fontSize: '22px', fill: COLORS.accent }))
            .setOrigin(0.5);
        const less = makeButton(scene, LAYOUT.controlX - LAYOUT.arrowGap, y, 44, 40, '<', () => change(-1), 22);
        const more = makeButton(scene, LAYOUT.controlX + LAYOUT.arrowGap, y, 44, 40, '>', () => change(1), 22);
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
        place(less.box, less.text, more.box, more.text, value);
        refresh();
    });

    const cycleRow = (title, options, current, pick, hint = null) => addRow(title, (y, place) => {
        let hintText = null;
        const button = makeButton(scene, LAYOUT.controlX, y, LAYOUT.controlWidth, 40, current(), () => {
            const next = options[(options.indexOf(current()) + 1) % options.length];
            pick(next);
            saveSettings();
            button.text.setText(next);
            hintText?.setText(hint(next));
        }, 20);
        place(button.box, button.text);
        if (hint) {
            hintText = scene.add.text(LAYOUT.controlX, y + 32, hint(current()), textStyle('body', { fontSize: '15px', fill: COLORS.muted, stroke: COLORS.stroke, strokeThickness: 3 }))
                .setOrigin(0.5);
            place(hintText);
        }
    });

    volumeRow('MASTER VOLUME', 'masterVolume');
    volumeRow('IN GAME VOLUME', 'gameVolume');
    cycleRow('SCREEN SHAKE', SCREEN_SHAKE_OPTIONS, getScreenShakeOption, next => {
        settings.screenShake = next;
    });
    cycleRow('HIT PARTICLES', ['ON', 'OFF'], hitParticlesLabel, next => {
        settings.hitParticles = next === 'ON';
    });
    cycleRow('LIVE ACHIEVEMENTS', ['ON', 'OFF'], liveAchievementsLabel, next => {
        settings.liveAchievements = next === 'ON';
    }, () => 'UNLOCK MID-MATCH');
    cycleRow('ATTACK TRIGGERS', ATTACK_TRIGGERS, getAttackTrigger, next => {
        settings.attackTrigger = next;
    });
    cycleRow('ACTION KEYBINDS', ACTION_KEYBIND_OPTIONS, getActionKeybinds, next => {
        settings.actionKeybinds = next;
    }, actionKeybindHint);
    if (touch) {
        let touchHint = null;
        if (matchRunning(scene.game)) touchHint = () => 'STARTS NEXT MATCH';
        cycleRow('TOUCH CONTROLS', TOUCH_LAYOUTS, getTouchLayout, next => {
            settings.touchControls = next;
        }, touchHint);
    }

    let scroll = 0;
    let drag = null;
    const onWheel = (_pointer, _objects, _deltaX, deltaY) => {
        if (deltaY !== 0) scrollTo(scroll + Math.sign(deltaY));
    };
    const onPointerDown = pointer => {
        if (pointer.y >= viewBounds.top && pointer.y <= viewBounds.bottom) drag = { y: pointer.y, scroll };
    };
    const onPointerMove = pointer => {
        if (!drag || !pointer.isDown) return;
        scrollTo(drag.scroll - Math.round((pointer.y - drag.y) / rowGap));
    };
    const onPointerUp = () => {
        drag = null;
    };
    const stopListening = () => {
        scene.input.keyboard?.off('keydown-ESC', close);
        scene.input.off('wheel', onWheel);
        scene.input.off('pointerdown', onPointerDown);
        scene.input.off('pointermove', onPointerMove);
        scene.input.off('pointerup', onPointerUp);
    };
    const dismiss = () => {
        parts.forEach(object => object.destroy());
        scene.settingsPanel = null;
        stopListening();
    };
    const close = () => {
        dismiss();
        onClose?.();
    };

    if (showInfo) {
        addRow('FIGHTER INFO', (y, place) => {
            const view = makeButton(scene, LAYOUT.controlX, y, LAYOUT.controlWidth, 40, 'VIEW', () => {
                dismiss();
                const reopen = () => openSettings(scene, { container, onClose });
                if (scene.openCharacterInfo) scene.openCharacterInfo(reopen);
                else openAdvancedInfo(scene, { container, onClose: reopen });
            }, 20);
            place(view.box, view.text);
        });
    }
    if (showAchievements) {
        addRow('ACHIEVEMENTS', (y, place) => {
            const icon = scene.add.image(LAYOUT.controlX, y, 'achievementsButton')
                .setDisplaySize(rowGap - 16, rowGap - 16)
                .setInteractive({ useHandCursor: true });
            icon.on('pointerdown', () => {
                dismiss();
                openAchievements(scene, { onClose: () => openSettings(scene, { container, onClose }) });
            });
            place(icon);
        });
    }
    if (showAccount) {
        addRow('ACCOUNT', (y, place) => {
            const name = readAccount()?.name;
            let fontSize;
            if (name && name.length > 10) {
                fontSize = 15;
            } else {
                fontSize = 20;
            }
            const account = makeButton(scene, LAYOUT.controlX, y, LAYOUT.controlWidth, 40, name ?? 'SIGN IN', () => {
                dismiss();
                openOverlayScene(scene, 'AccountScene', { onClose: () => openSettings(scene, { container, onClose }) });
            }, fontSize);
            if (name) account.text.setColor(COLORS.accent);
            place(account.box, account.text);
        });
    }

    const maxScroll = Math.max(0, rows.length - SCROLL.visibleRows);
    let thumb = null;
    let thumbTravel = 0;
    let thumbTop = 0;
    if (maxScroll > 0) {
        const trackX = 500 + LAYOUT.width / 2 - 14;
        const trackHeight = viewBounds.bottom - viewBounds.top - 12;
        const thumbHeight = trackHeight * SCROLL.visibleRows / rows.length;
        thumbTop = viewBounds.top + 6 + thumbHeight / 2;
        thumbTravel = trackHeight - thumbHeight;
        add(scene.add.rectangle(trackX, viewBounds.top + 6 + trackHeight / 2, 6, trackHeight, HEX.cpu, 0.5));
        thumb = scene.add.rectangle(trackX, thumbTop, 6, thumbHeight, HEX.borderHover);
        add(thumb);
    }
    const layoutRows = () => {
        rows.forEach((objects, index) => {
            const shown = index >= scroll && index < scroll + SCROLL.visibleRows;
            for (const object of objects) {
                object.setY(object.baseY - scroll * rowGap);
                object.setVisible(shown);
            }
        });
        thumb?.setY(thumbTop + thumbTravel * scroll / maxScroll);
    };
    const scrollTo = value => {
        const next = Phaser.Math.Clamp(value, 0, maxScroll);
        if (next === scroll) return;
        scroll = next;
        layoutRows();
    };
    layoutRows();
    if (maxScroll > 0) {
        scene.input.on('wheel', onWheel);
        scene.input.on('pointerdown', onPointerDown);
        scene.input.on('pointermove', onPointerMove);
        scene.input.on('pointerup', onPointerUp);
    }

    const back = makeButton(scene, 500, top + height - 45, 200, 44, 'BACK', close);
    add(back.box, back.text);
    scene.input.keyboard?.once('keydown-ESC', close);
    scene.events.once('shutdown', stopListening);

    scene.settingsPanel = { close };
    return scene.settingsPanel;
}
