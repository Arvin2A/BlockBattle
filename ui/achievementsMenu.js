// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import {
    ACHIEVEMENTS,
    ACHIEVEMENT_CATEGORIES,
    viewingSave,
    UPCOMING_ACHIEVEMENTS,
    getAchievementProgress,
    getAchievementTargets,
    getMasteryProgress,
    getSaveData,
    getRequiredAchievement,
    isAchievementDone,
    isAchievementLocked,
    mergeSaveData
} from '../achievements.js';
import { createTransferCode, redeemTransferCode } from '../mp/saveTransfer.js';
import { preloadAchievementIcons } from '../scenes/GameScene/preload.js';
import { clipScrollablePanel } from './clipScroll.js';
import { getCharacterTexture } from '../characterTextures.js';
import { COLORS, FONTS, HEX, darken, makeButton, makePanel, textStyle } from './theme.js';
import { getConnectedControllers, getMenuGamepadInput } from '../navigation.js';

const PANEL = { x: 576, y: 300, width: 780, height: 564 };
const TOP = PANEL.y - PANEL.height / 2;
const PROFILE_PANEL_X = 500;
const PROFILE_TITLE_WIDTH = PANEL.width - 150;
const TABS = { x: 104, top: TOP + 22, width: 140, height: 44, gap: 10, fontSize: 18 };
const LIST = { x: 576, y: 311, width: 740, height: 394, cardWidth: 690, cardHeight: 96 };
const ICON_SIZE = 72;
const EMPTY_CATEGORY_TEXT = { SECRETS: 'SECRET ACHIEVEMENTS ARE UNDERWAY' };
const EMPTY_TEXT_PADDING = 150;
const LOCKED_ALPHA = 0.25;
const DESCRIPTION_WIDTH = 360;
const REWARD_WIDTH = 170;
const TARGET_ICON = { size: 22, gap: 3, unbeatenTint: 0x808080, unbeatenAlpha: 0.3 };
const TIP = { padX: 8, height: 24, offsetY: 24, depth: 50 };
const SAVE_BUTTON = { y: TOP + PANEL.height - 34, width: 230, height: 38, offset: 230 };
const SCROLL_STEP = 0.12;
const CODE_ENTRY = { width: 420, height: 230, inputY: 288, inputWidth: 240, inputHeight: 52 };
const TRANSFER_ERRORS = {
    offline: 'CAN\'T REACH THE ONLINE SERVER',
    too_many: 'TOO MANY TRIES, WAIT A FEW MINUTES',
    not_found: 'THAT CODE IS WRONG, USED OR EXPIRED',
    bad_code: 'CODES LOOK LIKE K7F-2QX',
    bad_save: 'THAT SAVE COULDN\'T BE LOADED',
    full: 'THE SERVER IS BUSY, TRY AGAIN SOON',
    failed: 'SOMETHING WENT WRONG, TRY AGAIN'
};
const TOAST = {
    width: 310, height: 74, margin: 14, gap: 8, maxShown: 4, staggerMs: 250,
    slideMs: 320, holdMs: 3200, barWidth: 150, barHeight: 8, barMs: 700,
    flashMs: 650, flashScale: { x: 1.18, y: 1.6 }
};

function fitIcon(image, size) {
    return image.setScale(Math.min(size / image.width, size / image.height));
}

function progressLabel(achievement) {
    if (achievement.upcoming) return 'IN PROGRESS';
    if (isAchievementDone(achievement)) return 'COMPLETE';
    const required = getRequiredAchievement(achievement);
    if (required) return `${required.name} REQUIRED`;
    if (achievement.masteryOf) return masteryLabel(achievement);
    if (achievement.goal <= 1) return 'NOT YET';
    return `${getAchievementProgress(achievement)} / ${achievement.goal}`;
}

function achievementsIn(category) {
    const all = [...ACHIEVEMENTS, ...UPCOMING_ACHIEVEMENTS];
    if (category === 'ALL') {
        const secrets = all.filter(achievement => achievement.category === 'SECRETS');
        const others = all.filter(achievement => achievement.category !== 'SECRETS');
        return [...others, ...secrets];
    }
    return all.filter(achievement => achievement.category === category);
}

function categoryCountLabel(category) {
    const counted = achievementsIn(category).filter(achievement => !achievement.upcoming && !achievement.uncounted);
    const done = counted.filter(isAchievementDone).length;
    if (category === 'ALL') return `${done} / ${counted.length} COMPLETE`;
    if (!counted.length) return `${category}: ???`;
    return `${category}: ${done} / ${counted.length} COMPLETE`;
}

function masteryToastLabel(achievement) {
    const { wins, targets } = getMasteryProgress(achievement);
    return `${wins}/${targets}`;
}

function masteryLabel(achievement) {
    const { wins, targets } = getMasteryProgress(achievement);
    return `${wins} / ${targets} WINS`;
}

export class AchievementsScene extends Phaser.Scene {
    constructor() {
        super('AchievementsScene');
    }

    init(data = {}) {
        this.onDone = data.onClose ?? null;
        this.finished = false;
        this.codeEntry = null;
        this.transferBusy = false;
        this.startStatus = data.status ?? '';
        this.previousPad = {};
        this.profile = data.profile ?? null;
        this.tabs = null;
        this.panel = null;
        if (!this.profile && ACHIEVEMENT_CATEGORIES.includes(data.category)) {
            this.category = data.category;
        } else {
            this.category = 'ALL';
        }
        if (this.profile) {
            this.panelX = PROFILE_PANEL_X;
        } else {
            this.panelX = PANEL.x;
        }
    }

    preload() {
        preloadAchievementIcons.call(this);
    }

    create() {
        this.add.rectangle(500, 300, 1000, 600, 0x000000, 0.72).setInteractive();
        makePanel(this, this.panelX, PANEL.y, PANEL.width, PANEL.height);

        let textArg;
        if (this.profile) {
            textArg = `${this.profile.name}'s ACHIEVEMENTS`;
        } else {
            textArg = 'ACHIEVEMENTS';
        }
        const title = this.add.text(this.panelX, TOP + 36, textArg, textStyle('title')).setOrigin(0.5);
        for (let size = 30; title.width > PROFILE_TITLE_WIDTH && size > 16; size -= 2) title.setFontSize(size);
        this.countText = this.add.text(this.panelX, TOP + 72, '',
            textStyle('body', { fontSize: '18px', fill: COLORS.accent })).setOrigin(0.5);

        const closeX = this.panelX + PANEL.width / 2 - 34;
        const closeBox = this.add.rectangle(closeX, TOP + 34, 48, 40, 0x771c1c).setStrokeStyle(2, HEX.border)
            .setInteractive({ useHandCursor: true });
        this.add.text(closeX, TOP + 34, 'X', textStyle('body', { fontSize: '26px' })).setOrigin(0.5);
        closeBox.on('pointerover', () => closeBox.setFillStyle(0xc0392b));
        closeBox.on('pointerout', () => closeBox.setFillStyle(0x771c1c));
        closeBox.on('pointerdown', () => this.finish());

        this.buildTip();
        if (this.profile) {
            viewingSave(this.profile.save, () => this.showCategory('ALL'));
        } else {
            this.buildTabs();
            this.showCategory(this.category);
            this.buildSaveButtons();
        }

        const keyboard = this.input.keyboard;
        keyboard?.on('keydown-ESC', () => this.finish());
        if (!this.profile) {
            keyboard?.on('keydown-Q', () => this.cycleCategory(-1));
            keyboard?.on('keydown-E', () => this.cycleCategory(1));
        }
        ['UP', 'W'].forEach(key => keyboard?.on(`keydown-${key}`, () => this.scrollBy(-SCROLL_STEP)));
        ['DOWN', 'S'].forEach(key => keyboard?.on(`keydown-${key}`, () => this.scrollBy(SCROLL_STEP)));
    }

    buildTabs() {
        this.tabs = ACHIEVEMENT_CATEGORIES.map((category, index) => {
            const y = TABS.top + TABS.height / 2 + index * (TABS.height + TABS.gap);
            const tab = makeButton(this, TABS.x, y, TABS.width, TABS.height, category, () => this.showCategory(category), TABS.fontSize);
            tab.box.on('pointerout', () => this.styleTabs());
            return { category, ...tab };
        });
    }

    styleTabs() {
        this.tabs?.forEach(({ category, box, text }) => {
            const selected = category === this.category;
            let strokeStyle;
            if (selected) {
                strokeStyle = darken(HEX.accent);
            } else {
                strokeStyle = HEX.border;
            }
            box.setStrokeStyle(4, strokeStyle);
            let colorValue;
            if (selected) {
                colorValue = COLORS.accent;
            } else {
                colorValue = COLORS.text;
            }
            text.setColor(colorValue);
        });
    }

    cycleCategory(step) {
        if (this.codeEntry || this.profile) return;
        const count = ACHIEVEMENT_CATEGORIES.length;
        const index = ACHIEVEMENT_CATEGORIES.indexOf(this.category);
        this.sound.play('hover2');
        this.showCategory(ACHIEVEMENT_CATEGORIES[(index + step + count) % count]);
    }

    showCategory(category) {
        this.category = category;
        this.hideTip();
        this.panel?.destroy();
        this.countText.setText(categoryCountLabel(category));
        this.styleTabs();
        this.buildList(achievementsIn(category), EMPTY_CATEGORY_TEXT[category]);
    }

    buildList(achievements, emptyText = null) {
        const content = this.rexUI.add.sizer({ orientation: 'y', width: LIST.cardWidth, space: { item: 10 } });
        this.panel = this.rexUI.add.scrollablePanel({
            x: this.panelX,
            y: LIST.y,
            width: LIST.width,
            height: LIST.height,
            scrollMode: 0,
            background: this.add.rectangle(0, 0, LIST.width, LIST.height, HEX.panel).setStrokeStyle(3, HEX.border),
            panel: { child: content, mask: false },
            sliderY: {
                track: this.add.rectangle(0, 0, 12, 0, 0x555555),
                thumb: this.add.rectangle(0, 0, 12, 50, 0xaaaaaa)
            },
            scroller: { rectBoundsInteractive: true, threshold: 5, slidingDeceleration: 5000, backDeceleration: 2000 },
            space: { left: 10, right: 10, top: 10, bottom: 10, panel: 10 },
            mouseWheelScroller: { focus: 2, speed: 0.1 }
        });
        achievements.forEach(achievement => content.add(this.buildCard(achievement), { expand: true }));
        if (!achievements.length && emptyText) {
            const message = this.add.text(0, 0, emptyText, textStyle('title', { fontSize: '22px', fill: COLORS.accent }));
            content.add(message, { align: 'center', padding: { top: EMPTY_TEXT_PADDING } });
        }
        this.panel.layout();
        this.panel.on('scroll', () => this.hideTip());
        clipScrollablePanel(this, this.panel, { inset: 6 });
    }

    buildCard(achievement) {
        const done = isAchievementDone(achievement);
        const locked = isAchievementLocked(achievement);
        const card = this.rexUI.add.sizer({
            orientation: 'x',
            width: LIST.cardWidth,
            height: LIST.cardHeight,
            space: { left: 12, right: 12, top: 10, bottom: 10, item: 14 }
        });
        let rectangleArg;
        if (done) {
            rectangleArg = 0.12;
        } else {
            rectangleArg = 0;
        }
        let strokeStyleValue;
        if (done) {
            strokeStyleValue = 3;
        } else {
            strokeStyleValue = 2;
        }
        let strokeStyleValue2;
        if (done) {
            strokeStyleValue2 = darken(HEX.accent);
        } else {
            strokeStyleValue2 = HEX.border;
        }
        card.addBackground(this.add.rectangle(0, 0, LIST.cardWidth, LIST.cardHeight, HEX.accent, rectangleArg)
            .setStrokeStyle(strokeStyleValue, strokeStyleValue2));

        let alphaValue;
        if (done) {
            alphaValue = 1;
        } else if (locked) {
            alphaValue = LOCKED_ALPHA;
        } else {
            alphaValue = 0.45;
        }
        const icon = fitIcon(this.add.image(0, 0, achievement.icon), ICON_SIZE).setAlpha(alphaValue);
        if (locked) icon.setTint(HEX.cpu);
        card.add(icon, { proportion: 0, align: 'center' });

        const details = this.rexUI.add.sizer({ orientation: 'y', space: { item: 4 } });
        let fillValue;
        if (done) {
            fillValue = COLORS.accent;
        } else if (locked) {
            fillValue = COLORS.cpu;
        } else {
            fillValue = COLORS.text;
        }
        details.add(this.add.text(0, 0, achievement.name, textStyle('body', {
            fontSize: '22px', fill: fillValue
        })), { align: 'left' });
        let fillValue2;
        if (locked) {
            fillValue2 = COLORS.cpu;
        } else {
            fillValue2 = COLORS.muted;
        }
        details.add(this.add.text(0, 0, achievement.description, textStyle('body', {
            fontSize: '14px', fill: fillValue2, wordWrap: { width: DESCRIPTION_WIDTH }, lineSpacing: 2
        })), { align: 'left' });
        const targets = getAchievementTargets(achievement);
        if (targets.length) details.add(this.buildTargetStrip(targets, locked), { align: 'left' });
        card.add(details, { proportion: 1, align: 'center' });

        const reward = this.rexUI.add.sizer({ orientation: 'y', width: REWARD_WIDTH, space: { item: 3 } });
        reward.add(this.add.text(0, 0, 'REWARD', textStyle('body', { fontSize: '12px', fill: COLORS.muted })), { align: 'center' });
        let fillValue3;
        if (locked) {
            fillValue3 = COLORS.cpu;
        } else if (achievement.unlocks || achievement.goldReward) {
            fillValue3 = COLORS.accent;
        } else {
            fillValue3 = COLORS.text;
        }
        reward.add(this.add.text(0, 0, achievement.reward, textStyle('body', {
            fontSize: '15px', fill: fillValue3,
            align: 'center', wordWrap: { width: REWARD_WIDTH }
        })), { align: 'center' });
        let fillValue4;
        if (done) {
            fillValue4 = COLORS.accent;
        } else if (locked) {
            fillValue4 = COLORS.cpu;
        } else {
            fillValue4 = COLORS.muted;
        }
        reward.add(this.add.text(0, 0, progressLabel(achievement), textStyle('body', {
            fontSize: '13px', fill: fillValue4, align: 'center'
        })), { align: 'center' });
        card.add(reward, { proportion: 0, align: 'center' });
        return card;
    }

    buildTargetStrip(targets, locked) {
        const strip = this.rexUI.add.sizer({ orientation: 'x', space: { item: TARGET_ICON.gap } });
        targets.forEach(target => {
            const icon = fitIcon(this.add.image(0, 0, getCharacterTexture(target.character, target.variant)), TARGET_ICON.size);
            if (!target.beaten) icon.setTint(TARGET_ICON.unbeatenTint).setAlpha(TARGET_ICON.unbeatenAlpha);
            else if (locked) icon.setAlpha(LOCKED_ALPHA);
            icon.setInteractive();
            icon.on('pointerover', pointer => this.showTip(icon, target, pointer));
            icon.on('pointerout', () => this.hideTip());
            strip.add(icon, { align: 'center' });
        });
        return strip;
    }

    buildTip() {
        const box = this.add.rectangle(0, 0, 10, TIP.height, HEX.button).setStrokeStyle(2, HEX.border);
        const label = this.add.text(0, 0, '', textStyle('body', { fontSize: '13px' })).setOrigin(0.5);
        this.tip = { box, label, container: this.add.container(0, 0, [box, label]).setDepth(TIP.depth).setVisible(false) };
    }

    showTip(icon, target, pointer) {
        if (Math.abs(pointer.y - LIST.y) > LIST.height / 2 - 6) return;
        const { box, label, container } = this.tip;
        let textValue;
        if (target.beaten) {
            textValue = target.label;
        } else {
            textValue = `${target.label} - NOT YET`;
        }
        let colorValue2;
        if (target.beaten) {
            colorValue2 = COLORS.text;
        } else {
            colorValue2 = COLORS.muted;
        }
        label.setText(textValue)
            .setColor(colorValue2);
        box.setSize(label.width + TIP.padX * 2, TIP.height);
        const half = box.width / 2;
        const x = Phaser.Math.Clamp(icon.x, this.panelX - PANEL.width / 2 + half, this.panelX + PANEL.width / 2 - half);
        container.setPosition(x, icon.y - TIP.offsetY).setVisible(true);
    }

    hideTip() {
        this.tip?.container.setVisible(false);
    }

    buildSaveButtons() {
        const codeText = this.add.text(this.panelX, SAVE_BUTTON.y - 9, '', textStyle('title', {
            fontSize: '22px', fill: COLORS.accent, strokeThickness: 3
        })).setOrigin(0.5);
        const status = this.add.text(this.panelX, SAVE_BUTTON.y, this.startStatus, textStyle('body', {
            fontSize: '12px', fill: COLORS.accent, align: 'center', wordWrap: { width: 200 }
        })).setOrigin(0.5);
        this.showStatus = (text, code = '') => {
            codeText.setText(code);
            let yValue;
            if (code) {
                yValue = SAVE_BUTTON.y + 14;
            } else {
                yValue = SAVE_BUTTON.y;
            }
            let colorValue3;
            if (code) {
                colorValue3 = COLORS.muted;
            } else {
                colorValue3 = COLORS.accent;
            }
            status.setText(text).setY(yValue).setColor(colorValue3);
        };
        makeButton(this, this.panelX - SAVE_BUTTON.offset, SAVE_BUTTON.y, SAVE_BUTTON.width, SAVE_BUTTON.height,
            'GET TRANSFER CODE', () => this.getTransferCode(), 16);
        makeButton(this, this.panelX + SAVE_BUTTON.offset, SAVE_BUTTON.y, SAVE_BUTTON.width, SAVE_BUTTON.height,
            'ENTER TRANSFER CODE', () => this.openCodeEntry(), 16);
    }

    transferError(error) {
        return TRANSFER_ERRORS[error] ?? TRANSFER_ERRORS.failed;
    }

    getTransferCode() {
        if (this.transferBusy) return;
        this.transferBusy = true;
        this.showStatus('MAKING A CODE...');
        createTransferCode(getSaveData()).then(result => {
            this.transferBusy = false;
            if (!this.sys.isActive()) return;
            if (!result.code) return this.showStatus(this.transferError(result.error));
            navigator.clipboard?.writeText(result.code).catch(() => {});
            this.showStatus('ONE USE, 10 MINUTES', result.code);
        });
    }

    openCodeEntry() {
        if (this.codeEntry || this.transferBusy) return;
        const parts = [
            this.add.rectangle(500, 300, 1000, 600, 0x000000, 0.6).setInteractive(),
            makePanel(this, 500, 300, CODE_ENTRY.width, CODE_ENTRY.height),
            this.add.text(500, 300 - CODE_ENTRY.height / 2 + 30, 'ENTER TRANSFER CODE', textStyle('title', { fontSize: '24px' })).setOrigin(0.5),
            this.add.rectangle(500, CODE_ENTRY.inputY, CODE_ENTRY.inputWidth, CODE_ENTRY.inputHeight, 0x0d0d0d).setStrokeStyle(2, HEX.border)
        ];
        const message = this.add.text(500, CODE_ENTRY.inputY + 38, '', textStyle('body', { fontSize: '13px', fill: COLORS.error })).setOrigin(0.5);
        const load = makeButton(this, 420, 300 + CODE_ENTRY.height / 2 - 34, 140, 40, 'LOAD', () => submit(), 18);
        const cancel = makeButton(this, 580, 300 + CODE_ENTRY.height / 2 - 34, 140, 40, 'CANCEL', () => close(), 18);
        parts.push(message, load.box, load.text, cancel.box, cancel.text);
        parts.forEach(part => part.setDepth(100));

        const rect = this.game.canvas.getBoundingClientRect();
        const scale = rect.width / 1000;
        const field = document.createElement('input');
        field.type = 'text';
        field.maxLength = 7;
        field.placeholder = 'K7F-2QX';
        field.autocomplete = 'off';
        field.spellcheck = false;
        Object.assign(field.style, {
            position: 'fixed',
            left: `${rect.left + (500 - CODE_ENTRY.inputWidth / 2 + 4) * scale}px`,
            top: `${rect.top + (CODE_ENTRY.inputY - CODE_ENTRY.inputHeight / 2 + 4) * scale}px`,
            width: `${(CODE_ENTRY.inputWidth - 8) * scale}px`,
            height: `${(CODE_ENTRY.inputHeight - 8) * scale}px`,
            fontSize: `${26 * scale}px`,
            fontFamily: FONTS.body,
            textAlign: 'center',
            textTransform: 'uppercase',
            letterSpacing: `${3 * scale}px`,
            color: COLORS.accent,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            zIndex: 1000
        });
        document.body.appendChild(field);
        const keyboard = this.input.keyboard;
        keyboard?.disableGlobalCapture();
        setTimeout(() => field.focus(), 0);

        let busy = false;
        const close = () => {
            if (!this.codeEntry) return;
            this.codeEntry = null;
            field.remove();
            keyboard?.enableGlobalCapture();
            parts.forEach(part => part.destroy());
        };
        const submit = () => {
            if (busy) return;
            busy = true;
            message.setColor(COLORS.muted).setText('LOADING...');
            redeemTransferCode(field.value).then(result => {
                busy = false;
                if (!this.codeEntry) return;
                if (!result.save || !mergeSaveData(result.save)) {
                    message.setColor(COLORS.error).setText(this.transferError(result.error ?? 'bad_save'));
                    field.focus();
                    return;
                }
                close();
                this.scene.restart({ onClose: this.onDone, status: 'SAVE LOADED!', category: this.category });
            });
        };
        field.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.key === 'Enter') submit();
            if (event.key === 'Escape') close();
        });
        this.codeEntry = { close };
        this.events.once('shutdown', close);
    }

    scrollBy(amount) {
        if (!this.panel) return;
        this.panel.t = Phaser.Math.Clamp(this.panel.t + amount, 0, 1);
    }

    finish() {
        if (this.codeEntry) {
            this.codeEntry.close();
            return;
        }
        if (this.finished) return;
        this.finished = true;
        this.sound.play('hover2');
        const onDone = this.onDone;
        this.scene.stop();
        onDone?.();
    }

    update() {
        const pad = getConnectedControllers(this)[0];
        if (!pad) return;
        const input = getMenuGamepadInput(pad);
        const pressed = key => input[key] && !this.previousPad[key];
        if (pressed('up')) this.scrollBy(-SCROLL_STEP);
        if (pressed('down')) this.scrollBy(SCROLL_STEP);
        if (pressed('lb')) this.cycleCategory(-1);
        if (pressed('rb')) this.cycleCategory(1);
        if (pressed('b')) this.finish();
        this.previousPad = { ...input };
    }
}

export class AchievementToastScene extends Phaser.Scene {
    constructor() {
        super('AchievementToastScene');
    }

    init(data = {}) {
        this.queue = [...(data.updates ?? [])];
        this.startDelay = data.delay ?? 0;
        this.showing = 0;
    }

    preload() {
        preloadAchievementIcons.call(this);
        this.load.audio('achievementSlideIn', 'audio/achivementSlideIn.wav');
        this.load.audio('achievementComplete', 'audio/achivementComplete.wav');
    }

    create() {
        this.time.delayedCall(this.startDelay, () => this.showBatch());
    }

    enqueue(updates) {
        this.queue.push(...updates);
        if (!this.showing) this.showBatch();
    }

    showBatch() {
        const batch = this.queue.splice(0, TOAST.maxShown);
        if (!batch.length) {
            this.scene.stop();
            return;
        }
        this.showing = batch.length;
        batch.forEach((update, slot) => {
            this.time.delayedCall(slot * TOAST.staggerMs, () => this.showToast(update, slot));
        });
    }

    showToast({ achievement, before, after, completed }, slot) {
        const left = -TOAST.width / 2;
        const textX = left + 76;
        const restX = 1000 - TOAST.margin - TOAST.width / 2;
        const y = 600 - TOAST.margin - TOAST.height / 2 - slot * (TOAST.height + TOAST.gap);
        const flash = this.add.rectangle(0, 0, TOAST.width, TOAST.height, HEX.accent, 0.9).setVisible(false);
        let textArg2;
        if (completed) {
            textArg2 = 'ACHIEVEMENT UNLOCKED!';
        } else {
            textArg2 = 'ACHIEVEMENT PROGRESS';
        }
        let fillValue5;
        if (completed) {
            fillValue5 = COLORS.accent;
        } else {
            fillValue5 = COLORS.muted;
        }
        let strokeStyleValue3;
        if (completed) {
            strokeStyleValue3 = darken(HEX.accent);
        } else {
            strokeStyleValue3 = HEX.border;
        }
        const parts = [
            flash,
            makePanel(this, 0, 0, TOAST.width, TOAST.height).setStrokeStyle(3, strokeStyleValue3),
            fitIcon(this.add.image(left + 40, 0, achievement.icon), 52),
            this.add.text(textX, -27, textArg2, textStyle('body', {
                fontSize: '12px', fill: fillValue5
            })),
            this.add.text(textX, -12, achievement.name, textStyle('body', { fontSize: '18px' }))
        ];
        let bar = null;
        if (completed) {
            let textArg3;
            if (achievement.reward === 'NONE') {
                textArg3 = 'COMPLETE';
            } else {
                textArg3 = achievement.reward;
            }
            parts.push(this.add.text(textX, 12, textArg3, textStyle('body', {
                fontSize: '12px', fill: COLORS.muted, wordWrap: { width: TOAST.width - 90 }
            })));
        } else {
            const barX = textX;
            const barY = 20;
            let textArg4;
            if (achievement.masteryOf) {
                textArg4 = masteryToastLabel(achievement);
            } else {
                textArg4 = `${after} / ${achievement.goal}`;
            }
            const label = this.add.text(barX + TOAST.barWidth + 8, barY, textArg4, textStyle('body', {
                fontSize: '12px', fill: COLORS.text
            })).setOrigin(0, 0.5);
            const track = this.add.rectangle(barX, barY, TOAST.barWidth, TOAST.barHeight, 0x333333).setOrigin(0, 0.5);
            bar = this.add.rectangle(barX, barY, TOAST.barWidth, TOAST.barHeight, HEX.accent).setOrigin(0, 0.5)
                .setScale(before / achievement.goal, 1);
            parts.push(track, bar, label);
        }
        const toast = this.add.container(1000 + TOAST.width / 2 + 10, y, parts).setDepth(9000);
        this.sound.play('achievementSlideIn');
        this.tweens.add({
            targets: toast,
            x: restX,
            duration: TOAST.slideMs,
            ease: 'Cubic.easeOut',
            onComplete: () => {
                if (bar) {
                    this.tweens.add({
                        targets: bar,
                        scaleX: Math.min(1, after / achievement.goal),
                        duration: TOAST.barMs,
                        ease: 'Cubic.easeOut'
                    });
                }
                if (completed) this.playFlash(flash);
            }
        });
        this.tweens.add({
            targets: toast,
            x: 1000 + TOAST.width / 2 + 10,
            delay: TOAST.slideMs + TOAST.holdMs,
            duration: TOAST.slideMs,
            ease: 'Cubic.easeIn',
            onComplete: () => {
                toast.destroy();
                this.showing -= 1;
                if (!this.showing) this.showBatch();
            }
        });
    }

    playFlash(flash) {
        this.sound.play('achievementComplete');
        flash.setVisible(true).setAlpha(0.9).setScale(1);
        this.tweens.add({
            targets: flash,
            scaleX: TOAST.flashScale.x,
            scaleY: TOAST.flashScale.y,
            alpha: 0,
            duration: TOAST.flashMs,
            ease: 'Quad.easeOut'
        });
    }
}

export function showAchievementToasts(scene, updates, { delay = 0 } = {}) {
    if (!updates?.length) return;
    const scenes = scene.scene;
    if (scenes.isActive('AchievementToastScene')) {
        scenes.get('AchievementToastScene').enqueue(updates);
        return;
    }
    scenes.launch('AchievementToastScene', { updates, delay });
    scenes.bringToTop('AchievementToastScene');
}
