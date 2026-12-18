// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { net } from '../mp/client.js';
import { getAccountName } from '../mp/account.js';
import { LOBBY_CHAT, LOBBY_CHAT_PHRASES, LOBBY_CHAT_TABS, LobbyChatLimiter, phraseNeeds, splitPhrase, usesMentionGap } from '../mp/lobbyChat.js';
import { COLORS, FONTS, HEX, makeButton, textStyle } from '../ui/theme.js';

const MUTES_KEY = 'blockBattleChatMutes';
const FEED = { top: 207, height: 132, lineGap: 21, lines: 6, join: { width: 56, height: 18 } };
const SCROLLBAR = { offset: 13, top: 30, bottom: 28, width: 4, minThumb: 10 };
const TABS = { y: 356, width: 112, height: 24, gap: 124 };
const PHRASES = { ys: [388, 418], width: 154, height: 26, gap: 160, perRow: 4 };
const PICKER = { y: 455, nameLength: 13 };
const NOTIFIER = { x: 12, y: 12, height: 36, iconScale: 1.3, width: 330, popScale: 1.15, popMs: 120 };
const FAIL_TEXT = { y: 482, showMs: 2500 };
const CHAT_BUTTON = { width: 120, height: 30, iconOffset: 34, iconScale: 1.1 };
const MENTION_FILL = 0x3d300a;
const LINE_PAD = 10;

const memory = { pinged: new Set(), pingFrom: new Map() };

function loadMutes() {
    try {
        const list = JSON.parse(localStorage.getItem(MUTES_KEY));
        if (Array.isArray(list)) return new Set(list.filter(item => typeof item === 'string'));
    } catch {
    }
    return new Set();
}

function saveMutes(mutes) {
    try {
        localStorage.setItem(MUTES_KEY, JSON.stringify([...mutes]));
    } catch {
    }
}

function muteKey(person) {
    if (person.account) return `a:${String(person.account).toLowerCase()}`;
    return `n:${String(person.name).toLowerCase()}`;
}

function chatName(person) {
    if (person.account) return String(person.account);
    if (person.tag) return `${person.name} #${person.tag}`;
    return String(person.name);
}

function shorten(value, length) {
    const textValue = String(value);
    if (textValue.length <= length) return textValue;
    return `${textValue.slice(0, length - 1)}.`;
}

export class LobbyChat {
    constructor(scene, { panel, panelLeft, rowLeft, rowRight, rowWidth, screenName = 'chat' }) {
        this.scene = scene;
        this.panel = panel;
        this.panelLeft = panelLeft;
        this.rowLeft = rowLeft;
        this.rowRight = rowRight;
        this.rowWidth = rowWidth;
        this.screenName = screenName;
        this.feed = [];
        this.scroll = 0;
        this.tab = 0;
        this.pings = [];
        this.lastPingSound = -Infinity;
        this.limiter = new LobbyChatLimiter();
        this.mutes = loadMutes();
        this.playerPick = null;
        this.lobbyPick = null;
        this.returnTo = 'home';
        this.buildScreen();
        this.buildNotifier();
    }

    add(...objects) {
        return this.scene.addToScreen(this.screenName, ...objects);
    }

    label(x, y, value, style = {}) {
        return this.scene.add.text(x, y, value, textStyle('body', { fontSize: '13px', ...style }));
    }

    makeArrow(x, y, value, onClick) {
        const arrow = this.label(x, y, value, { fontFamily: FONTS.title, fontSize: '20px', stroke: COLORS.stroke, strokeThickness: 4 })
            .setOrigin(0.5).setInteractive({ useHandCursor: true });
        arrow.on('pointerover', () => arrow.setColor(COLORS.accent));
        arrow.on('pointerout', () => arrow.setColor(COLORS.text));
        arrow.on('pointerdown', () => {
            this.scene.sound.play('hover2');
            onClick();
        });
        return arrow;
    }

    makeChatButton(x, y) {
        const button = makeButton(this.scene, x, y, CHAT_BUTTON.width, CHAT_BUTTON.height, 'CHAT', () => this.open(), 17);
        button.text.setX(x + 12);
        const icon = this.scene.add.image(x - CHAT_BUTTON.iconOffset, y, 'chatSymbol').setScale(CHAT_BUTTON.iconScale);
        button.box.on('pointerover', () => icon.setTint(HEX.border));
        button.box.on('pointerout', () => icon.clearTint());
        button.icon = icon;
        return button;
    }

    buildScreen() {
        const { scene, panel } = this;
        this.scene.screenTitle(this.screenName, 'LOBBY CHAT');
        const feedY = FEED.top + FEED.height / 2;
        const feedBox = scene.add.rectangle(panel.x, feedY, this.rowWidth, FEED.height, HEX.panel).setStrokeStyle(2, HEX.border)
            .setInteractive();
        feedBox.on('wheel', (pointer, dx, dy) => this.scrollFeed(-Math.sign(dy)));
        this.add(feedBox);
        this.lines = [];
        for (let i = 0; i < FEED.lines; i++) {
            const y = FEED.top + 14 + i * FEED.lineGap;
            const line = { entry: null };
            line.shade = scene.add.rectangle(panel.x, y, this.rowWidth - 6, FEED.lineGap - 2, MENTION_FILL);
            line.name = this.label(this.rowLeft + LINE_PAD, y, '', { fill: COLORS.accent }).setOrigin(0, 0.5);
            line.body = this.label(this.rowLeft + LINE_PAD, y, '').setOrigin(0, 0.5);
            line.join = makeButton(scene, this.rowRight - 40, y, FEED.join.width, FEED.join.height, 'JOIN', () => this.joinFrom(line.entry), 12);
            line.join.text.setColor(COLORS.accent);
            this.add(line.shade, line.name, line.body, line.join);
            this.lines.push(line);
        }
        this.emptyText = this.add(this.label(panel.x, feedY, 'No messages yet. Say hi.', { fill: COLORS.muted }).setOrigin(0.5));
        const barX = this.rowRight + SCROLLBAR.offset;
        this.scrollArrows = [
            this.makeArrow(barX, FEED.top + 12, '^', () => this.scrollFeed(1)),
            this.makeArrow(barX, FEED.top + FEED.height - 10, 'v', () => this.scrollFeed(-1))
        ];
        this.trackTop = FEED.top + SCROLLBAR.top;
        this.trackHeight = FEED.height - SCROLLBAR.top - SCROLLBAR.bottom;
        this.scrollTrack = scene.add.rectangle(barX, this.trackTop, SCROLLBAR.width, this.trackHeight, HEX.border).setOrigin(0.5, 0);
        this.scrollThumb = scene.add.rectangle(barX, this.trackTop, SCROLLBAR.width, this.trackHeight, HEX.accent).setOrigin(0.5, 0);
        this.add(...this.scrollArrows, this.scrollTrack, this.scrollThumb);

        this.tabButtons = LOBBY_CHAT_TABS.map((tab, index) => {
            const x = panel.x + (index - (LOBBY_CHAT_TABS.length - 1) / 2) * TABS.gap;
            const button = makeButton(scene, x, TABS.y, TABS.width, TABS.height, tab.name, () => this.pickTab(index), 15);
            this.add(button);
            return button;
        });

        this.phraseButtons = [];
        PHRASES.ys.forEach(y => {
            for (let col = 0; col < PHRASES.perRow; col++) {
                const x = panel.x + (col - (PHRASES.perRow - 1) / 2) * PHRASES.gap;
                const slot = { phrase: null };
                slot.button = makeButton(scene, x, y, PHRASES.width, PHRASES.height, '', () => this.send(slot.phrase), 13);
                this.add(slot.button);
                this.phraseButtons.push(slot);
            }
        });

        const left = this.rowLeft;
        this.add(this.label(left, PICKER.y, 'PLAYER', { fill: COLORS.muted, fontSize: '12px' }).setOrigin(0, 0.5));
        this.playerText = this.add(this.label(left + 140, PICKER.y, '', { fontSize: '14px' }).setOrigin(0.5));
        this.add(
            this.makeArrow(left + 62, PICKER.y, '<', () => this.cyclePlayer(-1)),
            this.makeArrow(left + 218, PICKER.y, '>', () => this.cyclePlayer(1))
        );
        this.muteButton = makeButton(scene, left + 278, PICKER.y, 76, 24, 'MUTE', () => this.toggleMute(), 13);
        this.add(this.muteButton);
        this.failText = this.add(this.label(panel.x, FAIL_TEXT.y, '', { fontSize: '12px', fill: COLORS.error }).setOrigin(0.5));
        const lobbyLeft = left + 340;
        this.add(this.label(lobbyLeft, PICKER.y, 'LOBBY', { fill: COLORS.muted, fontSize: '12px' }).setOrigin(0, 0.5));
        this.lobbyText = this.add(this.label(lobbyLeft + 140, PICKER.y, '', { fontSize: '14px' }).setOrigin(0.5));
        this.add(
            this.makeArrow(lobbyLeft + 62, PICKER.y, '<', () => this.cycleLobby(-1)),
            this.makeArrow(lobbyLeft + 218, PICKER.y, '>', () => this.cycleLobby(1))
        );
    }

    buildNotifier() {
        const { scene } = this;
        const centerY = NOTIFIER.y + NOTIFIER.height / 2;
        this.notifier = scene.add.container(0, 0).setDepth(2900).setVisible(false);
        const box = scene.add.rectangle(NOTIFIER.x, NOTIFIER.y, NOTIFIER.width, NOTIFIER.height, HEX.panel, 0.95)
            .setOrigin(0).setStrokeStyle(3, HEX.border).setInteractive({ useHandCursor: true });
        box.on('pointerover', () => box.setStrokeStyle(3, HEX.borderHover));
        box.on('pointerout', () => box.setStrokeStyle(3, HEX.border));
        box.on('pointerdown', () => {
            scene.sound.play('hover2');
            this.open();
        });
        this.bell = scene.add.image(NOTIFIER.x + 20, centerY, 'notificationSymbol').setScale(NOTIFIER.iconScale);
        this.badge = this.label(NOTIFIER.x + 34, centerY - 9, '', {
            fontFamily: FONTS.title, fontSize: '11px', fill: COLORS.accent, stroke: COLORS.stroke, strokeThickness: 3
        }).setOrigin(0.5);
        this.notifierText = this.label(NOTIFIER.x + 46, centerY, '', { fontSize: '14px' }).setOrigin(0, 0.5);
        this.notifier.add([box, this.bell, this.badge, this.notifierText]);
    }

    get isShown() {
        return this.scene.screen === this.screenName;
    }

    open() {
        if (this.scene.modalOpen) return;
        if (!this.isShown) {
            const current = this.scene.screen;
            if (current === 'home' || current === 'quick' || current === 'lobby') this.returnTo = current;
            this.scene.showScreen(this.screenName);
        }
    }

    shown() {
        net.send({ t: 'menuChatHistory' });
        this.scroll = 0;
        this.clearPings();
        this.refresh();
    }

    clearPings() {
        this.pings = [];
        this.feed.forEach(entry => memory.pinged.add(entry.id));
        this.refreshNotifier();
    }

    isMuted(person) {
        return this.mutes.has(muteKey(person));
    }

    isMine(entry) {
        if (Boolean(net.tag) && entry.from?.tag === net.tag) return true;
        const account = getAccountName();
        if (!account || !entry.from?.account) return false;
        return String(entry.from.account).toLowerCase() === account.toLowerCase();
    }

    mentionsMe(entry) {
        return Boolean(net.tag) && entry.player?.tag === net.tag;
    }

    describe(entry) {
        const phrase = LOBBY_CHAT_PHRASES.get(entry.p);
        if (!phrase) return '';
        return splitPhrase(phrase).map(part => {
            if (part === '{lobby}') return entry.lobby?.name ?? 'a lobby';
            if (part === '{player}') {
                if (!entry.player) return 'someone';
                return chatName(entry.player);
            }
            return part;
        }).join('');
    }

    received(entry) {
        if (!entry || typeof entry.id !== 'string' || this.feed.some(old => old.id === entry.id)) return;
        this.feed.push(entry);
        if (this.feed.length > LOBBY_CHAT.historySize) this.feed.shift();
        if (this.isMine(entry)) this.scroll = 0;
        else if (this.scroll > 0 && !this.isMuted(entry.from)) this.scroll++;
        this.notice(entry);
        this.refresh();
    }

    history(messages) {
        if (!Array.isArray(messages)) return;
        this.feed = messages.filter(entry => entry && typeof entry.id === 'string').slice(-LOBBY_CHAT.historySize);
        this.feed.forEach(entry => this.notice(entry));
        this.refresh();
    }

    notice(entry) {
        if (memory.pinged.has(entry.id)) return;
        memory.pinged.add(entry.id);
        if (!this.mentionsMe(entry) || this.isMuted(entry.from)) return;
        const sender = muteKey(entry.from);
        const now = Date.now();
        if (now - (memory.pingFrom.get(sender) ?? -Infinity) < LOBBY_CHAT.pingPerSenderMs) return;
        memory.pingFrom.set(sender, now);
        this.playPing();
        if (this.isShown) return;
        this.pings.push(entry);
        this.refreshNotifier();
        this.scene.tweens.add({ targets: this.bell, scale: NOTIFIER.iconScale * NOTIFIER.popScale, duration: NOTIFIER.popMs, yoyo: true });
    }

    playPing() {
        const now = this.scene.time.now;
        if (now - this.lastPingSound < LOBBY_CHAT.pingSoundGapMs) return;
        this.lastPingSound = now;
        this.scene.sound.play('revolveselect');
    }

    refreshNotifier() {
        const count = this.pings.length;
        this.notifier.setVisible(count > 0);
        if (!count) return;
        const latest = this.pings[count - 1];
        let badgeText = String(count);
        if (count > 9) badgeText = '9+';
        this.badge.setText(badgeText);
        this.notifierText.setText(shorten(`${chatName(latest.from)} mentioned you`, 32));
    }

    visibleFeed() {
        return this.feed.filter(entry => !this.isMuted(entry.from));
    }

    maxScroll() {
        return Math.max(0, this.visibleFeed().length - FEED.lines);
    }

    scrollFeed(direction) {
        const next = Math.min(this.maxScroll(), Math.max(0, this.scroll + direction));
        if (next === this.scroll) return;
        this.scroll = next;
        this.refresh();
    }

    pickTab(index) {
        this.tab = index;
        this.refresh();
    }

    playerChoices() {
        return this.scene.waitingPlayers ?? [];
    }

    lobbyChoices() {
        return (this.scene.rooms ?? []).filter(room => !room.tournament);
    }

    currentPlayer() {
        const players = this.playerChoices();
        return players.find(player => player.tag === this.playerPick) ?? players[0] ?? null;
    }

    currentLobby() {
        const rooms = this.lobbyChoices();
        return rooms.find(room => room.id === this.lobbyPick) ?? rooms[0] ?? null;
    }

    cyclePlayer(direction) {
        const players = this.playerChoices();
        if (!players.length) return;
        const index = Math.max(0, players.indexOf(this.currentPlayer()));
        this.playerPick = players[(index + direction + players.length) % players.length].tag;
        this.refresh();
    }

    cycleLobby(direction) {
        const rooms = this.lobbyChoices();
        if (!rooms.length) return;
        const index = Math.max(0, rooms.indexOf(this.currentLobby()));
        this.lobbyPick = rooms[(index + direction + rooms.length) % rooms.length].id;
        this.refresh();
    }

    toggleMute() {
        const player = this.currentPlayer();
        if (!player) return;
        const key = muteKey(player);
        if (this.mutes.has(key)) this.mutes.delete(key);
        else this.mutes.add(key);
        saveMutes(this.mutes);
        this.pings = this.pings.filter(entry => !this.isMuted(entry.from));
        this.refreshNotifier();
        this.refresh();
    }

    canSend(phrase) {
        const needs = phraseNeeds(phrase);
        if (needs.player && !this.currentPlayer()) return false;
        if (needs.lobby && !this.currentLobby()) return false;
        return true;
    }

    send(phrase) {
        if (!phrase) return;
        const needs = phraseNeeds(phrase);
        if (needs.player && !this.currentPlayer()) {
            this.fail('Nobody else is in the online menu to mention.');
            return;
        }
        if (needs.lobby && !this.currentLobby()) {
            this.fail('There are no open lobbies to name.');
            return;
        }
        const message = { t: 'menuChat', p: phrase.id };
        let targetKey = null;
        if (needs.player) {
            message.player = this.currentPlayer().tag;
            if (usesMentionGap(phrase)) targetKey = message.player;
        }
        if (needs.lobby) message.lobby = this.currentLobby().id;
        const now = Date.now();
        const wait = this.limiter.waitFor(now, targetKey);
        if (wait > 0) {
            this.fail(`Wait ${Math.ceil(wait / 1000)}s before sending that.`);
            return;
        }
        this.limiter.tryUse(now, targetKey);
        net.send(message);
    }

    fail(message) {
        this.scene.sound.play('deny');
        if (!this.isShown) {
            this.scene.setStatus(message, COLORS.error);
            return;
        }
        this.failText.setText(message);
        this.failTimer?.remove();
        this.failTimer = this.scene.time.delayedCall(FAIL_TEXT.showMs, () => this.failText.setText(''));
    }

    joinFrom(entry) {
        const room = this.lobbyChoices().find(candidate => candidate.id === entry?.lobby?.id);
        if (!room) {
            this.fail('That lobby is not open anymore.');
            return;
        }
        if (this.scene.lobby || this.scene.queueState !== 'idle') {
            this.fail('Leave your lobby or queue first.');
            return;
        }
        this.scene.joinRoom(room);
    }

    refresh() {
        if (!this.lines) return;
        const visible = this.isShown;
        const entries = this.visibleFeed();
        this.scroll = Math.min(this.scroll, this.maxScroll());
        const end = entries.length - this.scroll;
        const shown = entries.slice(Math.max(0, end - FEED.lines), end);
        const openRooms = new Set(this.lobbyChoices().map(room => room.id));
        const canJoin = !this.scene.lobby && this.scene.queueState === 'idle';
        this.lines.forEach((line, index) => {
            const entry = shown[index] ?? null;
            line.entry = entry;
            const used = visible && Boolean(entry);
            const joinable = used && Boolean(entry.lobby) && openRooms.has(entry.lobby.id) && canJoin;
            line.shade.setVisible(used && this.mentionsMe(entry));
            line.name.setVisible(used);
            line.body.setVisible(used);
            line.join.box.setVisible(joinable);
            line.join.text.setVisible(joinable);
            if (!entry) return;
            const mine = this.isMine(entry);
            let bodyLength = 52;
            if (joinable) bodyLength = 44;
            line.body.setText(shorten(this.describe(entry), bodyLength));
            if (mine) {
                line.name.setText(':YOU').setOrigin(1, 0.5).setX(this.rowRight - LINE_PAD);
                line.body.setOrigin(1, 0.5).setX(line.name.x - line.name.width - 8);
                line.join.box.setX(this.rowLeft + 40);
                line.join.text.setX(this.rowLeft + 40);
            } else {
                line.name.setText(`${shorten(chatName(entry.from), 18)}:`).setOrigin(0, 0.5).setX(this.rowLeft + LINE_PAD);
                line.body.setOrigin(0, 0.5).setX(line.name.x + line.name.width + 8);
                line.join.box.setX(this.rowRight - 40);
                line.join.text.setX(this.rowRight - 40);
            }
            let bodyColor = COLORS.text;
            if (this.mentionsMe(entry)) bodyColor = COLORS.accent;
            line.body.setColor(bodyColor);
        });
        this.emptyText.setVisible(visible && entries.length === 0);
        const maxScroll = this.maxScroll();
        const scrollable = visible && maxScroll > 0;
        this.scrollArrows[0].setVisible(scrollable).setAlpha(1);
        this.scrollArrows[1].setVisible(scrollable).setAlpha(1);
        if (this.scroll >= maxScroll) this.scrollArrows[0].setAlpha(0.3);
        if (this.scroll <= 0) this.scrollArrows[1].setAlpha(0.3);
        this.scrollTrack.setVisible(scrollable);
        this.scrollThumb.setVisible(scrollable);
        if (scrollable) {
            const thumbHeight = Math.max(SCROLLBAR.minThumb, this.trackHeight * FEED.lines / entries.length);
            const travel = this.trackHeight - thumbHeight;
            const fromTop = travel * (maxScroll - this.scroll) / maxScroll;
            this.scrollThumb.setSize(SCROLLBAR.width, thumbHeight).setY(this.trackTop + fromTop);
        }

        this.tabButtons.forEach((button, index) => {
            let color = COLORS.text;
            if (index === this.tab) color = COLORS.accent;
            button.text.setColor(color);
        });
        const phrases = LOBBY_CHAT_TABS[this.tab].phrases;
        this.phraseButtons.forEach((slot, index) => {
            const phrase = phrases[index] ?? null;
            slot.phrase = phrase;
            slot.button.box.setVisible(visible && Boolean(phrase));
            slot.button.text.setVisible(visible && Boolean(phrase));
            if (!phrase) return;
            slot.button.text.setText(phrase.label);
            let alpha = 1;
            if (!this.canSend(phrase)) alpha = 0.4;
            slot.button.box.setAlpha(alpha);
            slot.button.text.setAlpha(alpha);
        });

        const player = this.currentPlayer();
        let playerLabel = 'NOBODY ONLINE';
        let playerColor = COLORS.muted;
        if (player) {
            playerLabel = shorten(chatName(player), PICKER.nameLength);
            playerColor = COLORS.text;
            if (this.isMuted(player)) playerColor = COLORS.error;
        }
        this.playerText.setText(playerLabel).setColor(playerColor);
        let muteLabel = 'MUTE';
        if (player && this.isMuted(player)) muteLabel = 'UNMUTE';
        this.muteButton.text.setText(muteLabel);
        this.muteButton.box.setVisible(visible && Boolean(player));
        this.muteButton.text.setVisible(visible && Boolean(player));
        const room = this.currentLobby();
        let lobbyLabel = 'NONE OPEN';
        let lobbyColor = COLORS.muted;
        if (room) {
            lobbyLabel = shorten(room.name, PICKER.nameLength);
            lobbyColor = COLORS.text;
        }
        this.lobbyText.setText(lobbyLabel).setColor(lobbyColor);
    }
}
