// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export const LOBBY_CHAT_TABS = [
    {
        name: 'GENERAL',
        phrases: [
            { id: 'hi', label: 'HI', text: 'Hi everyone' },
            { id: 'anyone', label: 'ANYONE UP?', text: 'Anyone up for a match?' },
            { id: 'gg', label: 'GG', text: 'GG' },
            { id: 'niceCombo', label: 'NICE COMBO', text: 'Nice combo' },
            { id: 'sec', label: 'GIVE ME A SEC', text: 'Give me a sec' },
            { id: 'brb', label: 'BRB', text: 'Be right back' },
            { id: 'thanks', label: 'THANKS', text: 'Thanks' },
            { id: 'bye', label: 'BYE', text: 'Bye, see you later' }
        ]
    },
    {
        name: 'LOBBY',
        phrases: [
            { id: 'join', label: 'JOIN [LOBBY]', text: 'Join {lobby}' },
            { id: 'oneMore', label: '[LOBBY] NEEDS 1', text: '{lobby} needs one more player' },
            { id: 'whichMap', label: 'WHICH MAP?', text: 'Which map?' },
            { id: 'ready', label: 'READY', text: 'Ready when you are' },
            { id: 'rematch', label: 'REMATCH?', text: 'Rematch?' },
            { id: 'starting', label: 'STARTING SOON', text: 'Starting soon' },
            { id: 'full', label: 'LOBBY FULL', text: 'Our lobby is full, sorry' },
            { id: 'joining', label: 'JOINING [LOBBY]', text: "I'm joining {lobby}" }
        ]
    },
    {
        name: 'QUEUE',
        phrases: [
            { id: 'queueing', label: 'IN QUICK 1V1', text: "I'm in quick 1v1 queue" },
            { id: 'queueUp', label: 'QUEUE UP?', text: 'Anyone want to queue quick 1v1?' },
            { id: 'want1v1', label: 'LOOKING 1V1', text: 'Looking for a 1v1 lobby' },
            { id: 'want2v2', label: 'LOOKING 2V2', text: 'Looking for a 2v2 team' },
            { id: 'wantFfa', label: 'LOOKING FFA', text: 'Looking for a free for all' },
            { id: 'practice', label: 'PRACTICE?', text: 'Anyone want a practice match?' },
            { id: 'longQueue', label: 'LONG QUEUE', text: 'Queue is taking a while' },
            { id: 'found', label: 'FOUND ONE', text: 'Found a match, good luck' }
        ]
    },
    {
        name: 'INVITE',
        phrases: [
            { id: 'canJoin', label: 'CAN YOU JOIN?', text: '{player}, can you join my lobby?' },
            { id: 'willInvite', label: "I'LL INVITE", text: "I'm going to invite {player}" },
            { id: 'checkInvites', label: 'CHECK INVITES', text: '{player}, check your invites' },
            { id: 'wantMatch', label: '1V1 ME?', text: '{player}, want a 1v1?' },
            { id: 'joinLobbyAsk', label: 'JOIN [LOBBY]?', text: '{player}, want to join {lobby}?' },
            { id: 'ggPlayer', label: 'GG [PLAYER]', text: 'GG {player}' },
            { id: 'thanksPlayer', label: 'THANKS [PLAYER]', text: 'Thanks {player}' },
            { id: 'rematchPlayer', label: 'REMATCH [PLAYER]?', text: 'Rematch, {player}?' }
        ]
    },
    {
        name: 'REPLY',
        skipsMentionGap: true,
        phrases: [
            { id: 'agree', label: 'AGREE', text: 'I agree' },
            { id: 'disagree', label: 'DISAGREE', text: "I don't agree" },
            { id: 'yes', label: 'YES', text: 'Yes' },
            { id: 'no', label: 'NO', text: 'No' },
            { id: 'agreePlayer', label: 'AGREE [PLAYER]', text: 'I agree with {player}' },
            { id: 'disagreePlayer', label: 'DISAGREE [PLAYER]', text: "I don't agree with {player}" },
            { id: 'yesPlayer', label: 'YES [PLAYER]', text: 'Yes, {player}' },
            { id: 'noPlayer', label: 'NO [PLAYER]', text: 'No, {player}' }
        ]
    }
];

export const LOBBY_CHAT_PHRASES = new Map(LOBBY_CHAT_TABS.flatMap(tab => tab.phrases.map(phrase => [phrase.id, phrase])));

const MENTION_GAP_FREE = new Set(LOBBY_CHAT_TABS.filter(tab => tab.skipsMentionGap).flatMap(tab => tab.phrases.map(phrase => phrase.id)));

export function usesMentionGap(phrase) {
    return !MENTION_GAP_FREE.has(phrase.id);
}

export const LOBBY_CHAT = {
    gapMs: 2000,
    burstLimit: 4,
    burstWindowMs: 15000,
    mentionGapMs: 7000,
    sameTargetGapMs: 7000,
    pingPerSenderMs: 20000,
    historySize: 50,
    pingSoundGapMs: 5000
};

export function phraseNeeds(phrase) {
    return { lobby: phrase.text.includes('{lobby}'), player: phrase.text.includes('{player}') };
}

export function splitPhrase(phrase) {
    return phrase.text.split(/(\{lobby\}|\{player\})/).filter(Boolean);
}

export class LobbyChatLimiter {
    constructor(slackMs = 0) {
        this.slackMs = slackMs;
        this.sent = [];
        this.lastMention = -Infinity;
        this.targets = new Map();
    }

    waitFor(now, targetKey = null) {
        const window = LOBBY_CHAT.burstWindowMs - this.slackMs;
        this.sent = this.sent.filter(time => now - time < window);
        let wait = 0;
        if (this.sent.length) {
            wait = this.sent[this.sent.length - 1] + LOBBY_CHAT.gapMs - this.slackMs - now;
        }
        if (this.sent.length >= LOBBY_CHAT.burstLimit) {
            wait = Math.max(wait, this.sent[0] + window - now);
        }
        if (targetKey !== null) {
            wait = Math.max(wait, this.lastMention + LOBBY_CHAT.mentionGapMs - this.slackMs - now);
            const lastTarget = this.targets.get(targetKey) ?? -Infinity;
            wait = Math.max(wait, lastTarget + LOBBY_CHAT.sameTargetGapMs - this.slackMs - now);
        }
        return Math.max(0, wait);
    }

    tryUse(now, targetKey = null) {
        if (this.waitFor(now, targetKey) > 0) return false;
        this.sent.push(now);
        if (targetKey !== null) {
            this.lastMention = now;
            this.targets.set(targetKey, now);
            for (const [key, time] of this.targets) {
                if (now - time >= LOBBY_CHAT.sameTargetGapMs) this.targets.delete(key);
            }
        }
        return true;
    }
}
