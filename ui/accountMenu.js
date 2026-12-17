// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { changePassword, getAccountName, getLastSyncAt, logIn, logOut, needsNewPassword, signUp, syncAccount } from '../mp/account.js';
import { cleanAccountName, isAccountPasswordValid, ACCOUNT } from '../mp/protocol.js';
import { getHomeServerName } from '../mp/serverConfig.js';
import { COLORS, FONTS, makeButton, makePanel, textStyle } from './theme.js';
import { getConnectedControllers, getMenuGamepadInput } from '../navigation.js';

const PANEL = { x: 500, y: 300, width: 540, height: 470 };
const TOP = PANEL.y - PANEL.height / 2;
const FIELD = { width: 300, height: 44, labelGap: 30 };
const STACK = { width: 280, height: 44, gap: 56 };
const ERRORS = {
    offline: 'CAN\'T REACH THE SERVER',
    too_many: 'TOO MANY TRIES, WAIT A FEW MINUTES',
    bad_name: `NAMES ARE ${ACCOUNT.nameMin}-${ACCOUNT.nameMax} LETTERS, NUMBERS OR _`,
    bad_password: `PASSWORDS ARE ${ACCOUNT.passwordMin}-${ACCOUNT.passwordMax} CHARACTERS`,
    blocked_name: 'PICK A DIFFERENT NAME',
    taken: 'THAT NAME IS TAKEN',
    wrong_login: 'WRONG NAME OR PASSWORD',
    wrong_password: 'YOUR OLD PASSWORD IS WRONG',
    signed_out: 'YOU WERE SIGNED OUT, LOG IN AGAIN',
    full: 'THE SERVER IS FULL, TRY AGAIN LATER',
    failed: 'SOMETHING WENT WRONG, TRY AGAIN'
};

function syncLabel() {
    const at = getLastSyncAt();
    if (!at) return 'NOT SYNCED YET THIS SESSION';
    const minutes = Math.floor((Date.now() - at) / 60000);
    if (minutes < 1) return 'SYNCED JUST NOW';
    return `SYNCED ${minutes} MIN AGO`;
}

export class AccountScene extends Phaser.Scene {
    constructor() {
        super('AccountScene');
    }

    init(data = {}) {
        this.onDone = data.onClose ?? null;
        this.finished = false;
        this.busy = false;
        this.parts = [];
        this.fields = [];
        this.previousPad = {};
    }

    create() {
        this.add.rectangle(500, 300, 1000, 600, 0x000000, 0.72).setInteractive();
        makePanel(this, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
        this.add.text(PANEL.x, TOP + 40, 'ACCOUNT', textStyle('title')).setOrigin(0.5);
        makeButton(this, PANEL.x, TOP + PANEL.height - 40, 200, 44, 'BACK', () => this.finish());
        this.status = this.add.text(PANEL.x, TOP + PANEL.height - 88, '', textStyle('body', {
            fontSize: '14px', fill: COLORS.accent, align: 'center', wordWrap: { width: PANEL.width - 60 }
        })).setOrigin(0.5);

        this.placeFields = () => this.fields.forEach(field => this.placeField(field));
        window.addEventListener('resize', this.placeFields);
        this.events.once('shutdown', () => {
            window.removeEventListener('resize', this.placeFields);
            this.clearView();
        });
        this.input.keyboard?.on('keydown-ESC', () => this.finish());

        this.showMain();
        if (getAccountName()) syncAccount().then(result => {
            if (!this.sys.isActive()) return;
            if (result.error === 'signed_out' || needsNewPassword()) this.showMain();
            else this.refreshSync();
        });
    }

    clearView() {
        this.parts.forEach(part => part.destroy());
        this.parts = [];
        this.fields.forEach(({ element }) => element.remove());
        if (this.fields.length) this.input.keyboard?.enableGlobalCapture();
        this.fields = [];
        this.syncText = null;
    }

    keep(...objects) {
        this.parts.push(...objects);
        return objects[0];
    }

    text(y, content, size, fill = COLORS.text) {
        return this.keep(this.add.text(PANEL.x, y, content, textStyle('body', {
            fontSize: `${size}px`, fill, align: 'center', wordWrap: { width: PANEL.width - 70 }, lineSpacing: 3
        })).setOrigin(0.5));
    }

    button(x, y, width, label, onClick, fontSize = 18) {
        const button = makeButton(this, x, y, width, STACK.height, label, onClick, fontSize);
        this.keep(button.box, button.text);
        return button;
    }

    field(y, label, { type = 'text', maxLength, onEnter }) {
        this.keep(this.add.text(PANEL.x - FIELD.width / 2, y - FIELD.labelGap, label, textStyle('body', {
            fontSize: '14px', fill: COLORS.muted
        })).setOrigin(0, 0.5));
        this.keep(this.add.rectangle(PANEL.x, y, FIELD.width, FIELD.height, 0x0d0d0d).setStrokeStyle(2, 0x808080));
        const element = document.createElement('input');
        element.type = type;
        element.maxLength = maxLength;
        if (type === 'password') {
            element.autocomplete = 'current-password';
        } else {
            element.autocomplete = 'username';
        }
        element.spellcheck = false;
        Object.assign(element.style, {
            position: 'fixed',
            fontFamily: FONTS.body,
            textAlign: 'center',
            color: COLORS.accent,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            zIndex: 1000
        });
        element.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.key === 'Enter') onEnter?.();
            if (event.key === 'Escape') this.finish();
        });
        document.body.appendChild(element);
        if (!this.fields.length) this.input.keyboard?.disableGlobalCapture();
        const field = { element, y };
        this.fields.push(field);
        this.placeField(field);
        return element;
    }

    placeField({ element, y }) {
        const rect = this.game.canvas.getBoundingClientRect();
        const scale = rect.width / 1000;
        Object.assign(element.style, {
            left: `${rect.left + (PANEL.x - FIELD.width / 2 + 4) * scale}px`,
            top: `${rect.top + (y - FIELD.height / 2 + 4) * scale}px`,
            width: `${(FIELD.width - 8) * scale}px`,
            height: `${(FIELD.height - 8) * scale}px`,
            fontSize: `${20 * scale}px`
        });
    }

    say(message, error = false) {
        let colorValue;
        if (error) {
            colorValue = COLORS.error;
        } else {
            colorValue = COLORS.accent;
        }
        this.status.setText(message).setColor(colorValue);
    }

    run(promise, onSuccess) {
        if (this.busy) return;
        this.busy = true;
        this.say('ONE SEC...');
        promise.then(result => {
            this.busy = false;
            if (!this.sys.isActive()) return;
            if (result.error) {
                this.say(ERRORS[result.error] ?? ERRORS.failed, true);
                if (result.error === 'signed_out') this.showMain();
                return;
            }
            onSuccess(result);
        });
    }

    refreshSync() {
        this.syncText?.setText(syncLabel());
    }

    showMain() {
        this.clearView();
        if (getAccountName() && needsNewPassword()) this.showChangePassword();
        else if (getAccountName()) this.showSignedIn();
        else this.showSignedOut();
    }

    showSignedOut() {
        this.text(TOP + 92, `Sign in to keep a copy of your progress on the ${getHomeServerName()} server, so you can load it on any BLOCK BATTLE site. It still saves on this device too.`, 14, COLORS.muted);
        const name = this.field(TOP + 172, 'USERNAME', { maxLength: ACCOUNT.nameMax, onEnter: () => password.focus() });
        const password = this.field(TOP + 252, 'PASSWORD', { type: 'password', maxLength: ACCOUNT.passwordMax, onEnter: () => submit(logIn) });
        this.text(TOP + 292, 'Forgot it? Ask the game\'s owner for a temporary password.', 13, COLORS.muted);
        const submit = action => {
            const cleanName = cleanAccountName(name.value);
            if (!cleanName) return this.say(ERRORS.bad_name, true);
            if (!isAccountPasswordValid(password.value)) return this.say(ERRORS.bad_password, true);
            const signingUp = action === signUp;
            const typedPassword = password.value;
            this.run(action(cleanName, typedPassword), result => {
                if (result.mustChange) {
                    this.showChangePassword(typedPassword);
                    return;
                }
                this.showMain();
                let sayArg;
                if (signingUp) {
                    sayArg = 'ACCOUNT MADE. YOUR PROGRESS IS ON IT NOW.';
                } else {
                    sayArg = 'SIGNED IN. PROGRESS FROM BOTH SAVES WAS COMBINED.';
                }
                this.say(sayArg);
            });
        };
        this.button(PANEL.x - 80, TOP + 338, 150, 'LOG IN', () => submit(logIn));
        this.button(PANEL.x + 80, TOP + 338, 150, 'SIGN UP', () => submit(signUp));
        setTimeout(() => name.focus(), 0);
    }

    showSignedIn() {
        this.text(TOP + 88, 'SIGNED IN AS', 14, COLORS.muted);
        this.text(TOP + 116, getAccountName(), 28, COLORS.accent);
        this.syncText = this.text(TOP + 150, syncLabel(), 13, COLORS.muted);
        const top = TOP + 200;
        this.button(PANEL.x, top, STACK.width, 'SYNC NOW', () => {
            this.run(syncAccount(), () => {
                this.refreshSync();
                this.say('PROGRESS SYNCED');
            });
        });
        this.button(PANEL.x, top + STACK.gap, STACK.width, 'CHANGE PASSWORD', () => this.showChangePassword());
        let confirming = false;
        const logOutButton = this.button(PANEL.x, top + STACK.gap * 2, STACK.width, 'LOG OUT', () => {
            if (!confirming) {
                confirming = true;
                logOutButton.text.setText('PRESS AGAIN TO LOG OUT');
                this.say('Your progress gets saved to your account, then cleared from this device.');
                return;
            }
            this.run(logOut(), () => {
                this.showMain();
                this.say('LOGGED OUT');
            });
        }, 16);
    }

    showChangePassword(tempPassword = null) {
        this.clearView();
        const resetByOwner = tempPassword === null && needsNewPassword();
        const forced = tempPassword !== null || resetByOwner;
        let oldPassword = null;
        let newPassword;
        const submit = () => {
            if (!isAccountPasswordValid(newPassword.value)) return this.say(ERRORS.bad_password, true);
            let oldValue = tempPassword;
            if (!forced) oldValue = oldPassword.value;
            this.run(changePassword(oldValue, newPassword.value), () => {
                this.showMain();
                this.say('PASSWORD CHANGED');
            });
        };
        if (resetByOwner) {
            this.say('THE OWNER RESET YOUR PASSWORD');
            this.text(TOP + 120, 'Pick a new password. You stay signed in, and the temporary password stops working once you do.', 14, COLORS.muted);
        } else if (forced) {
            this.say('YOU LOGGED IN WITH A TEMPORARY PASSWORD');
            this.text(TOP + 120, 'Pick a new password to finish. The temporary one keeps working until you do.', 14, COLORS.muted);
        } else {
            this.say('');
            oldPassword = this.field(TOP + 132, 'OLD PASSWORD', { type: 'password', maxLength: 200, onEnter: () => newPassword.focus() });
        }
        newPassword = this.field(TOP + 212, 'NEW PASSWORD', { type: 'password', maxLength: ACCOUNT.passwordMax, onEnter: () => submit() });
        newPassword.autocomplete = 'new-password';
        this.text(TOP + 254, 'Other devices signed in to this account get signed out.', 13, COLORS.muted);
        this.button(PANEL.x - 80, TOP + 310, 150, 'SAVE', submit);
        let cancelLabel = 'CANCEL';
        if (forced) cancelLabel = 'LATER';
        this.button(PANEL.x + 80, TOP + 310, 150, cancelLabel, () => {
            this.clearView();
            this.showSignedIn();
            this.say('');
        });
        let firstField = newPassword;
        if (oldPassword) firstField = oldPassword;
        setTimeout(() => firstField.focus(), 0);
    }

    finish() {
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
        if (input.b && !this.previousPad.b) this.finish();
        this.previousPad = { ...input };
    }
}
