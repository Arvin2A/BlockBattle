// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { CHARACTER_ROSTER } from './characterRoster.js';
import { getCharacterTexture } from './characterTextures.js';

const STORAGE_KEY = 'blockBattleAchievements';
const QUALIFYING_CPU = ['NORMAL', 'HARD', 'VERY HARD'];
const ONLINE_MIN_DAMAGE = 30;
const BOT_MASTER_LEVELS = [
    { id: 'BOT_MASTER_I', numeral: 'I', difficulty: 'EASY', reward: 'NONE' },
    { id: 'BOT_MASTER_II', numeral: 'II', difficulty: 'NORMAL', reward: 'NONE' },
    { id: 'BOT_MASTER_III', numeral: 'III', difficulty: 'HARD', reward: 'NONE' },
    { id: 'BOT_MASTER_IV', numeral: 'IV', difficulty: 'VERY HARD', reward: 'NONE' }
];

const BOT_TARGETS = CHARACTER_ROSTER.flatMap(character =>
    character.variants.map(variant => `${character.key}:${variant.name}`));

const MASTERIES = [
    { character: 'swordman', name: 'SWORDMASTER', icon: 'swordmaster' },
    { character: 'axeman', name: 'AXEMASTER', icon: 'axemaster' },
    { character: 'fisherman', name: 'REELMASTER', icon: 'reelmaster' },
    { character: 'scytheman', name: 'SCYTHEMASTER', icon: 'scythemaster' },
    { character: 'hammerman', name: 'HAMMERMASTER', icon: 'hammermaster' },
    { character: 'rockman', name: 'ROCKMASTER', icon: 'rockmaster' },
    { character: 'crowbarman', name: 'CROWBARMASTER', icon: 'crowbarmaster' },
    { character: 'gunman', name: 'GUNMASTER', icon: 'gunmaster' }
];
const MASTERY_DIFFICULTIES = ['HARD', 'VERY HARD'];
const MASTERY_TARGETS = BOT_TARGETS;
const MASTERY_MIN_LIVES = 2;

export function botTargetKey(characterKey, variantName) {
    return `${characterKey}:${variantName}`;
}

const RENAMED_BOT_TARGETS = {
    slateman: 'rockman:SLATE',
    'slateman:METAMORPHIC': 'rockman:SLATE',
    'slateman:SLATE': 'rockman:SLATE',
    'gunman:GRUNT': 'gunman:CHARGER',
    'gunman:CRAZER': 'gunman:CHARGER'
};

const FUTURE_TARGET = /^[a-z]{1,32}:[A-Z][A-Z ]{0,31}$/;

function cleanBotTarget(raw) {
    if (typeof raw !== 'string') return null;
    const entry = RENAMED_BOT_TARGETS[raw] ?? raw;
    if (BOT_TARGETS.includes(entry)) return entry;
    const character = CHARACTER_ROSTER.find(each => each.key === entry);
    if (character) {
        return botTargetKey(character.key, character.variants[0].name);
    }
    if (FUTURE_TARGET.test(entry)) return entry;
    return null;
}

function countKnownTargets(wins, targets) {
    return (wins ?? []).filter(target => targets.includes(target)).length;
}

const fighterName = (characterKey, variantName) => {
    const character = CHARACTER_ROSTER.find(entry => entry.key === characterKey);
    return `${variantName} ${character?.name ?? characterKey.toUpperCase()}`;
};

const QUALIFY_NOTE = 'Online or vs a NORMAL CPU or HARDER, no modifiers.';

const playingAs = (result, characterKey, variantName) =>
    result.character === characterKey && result.variant === variantName;

function variantUnlock({ id, name, as, unlocks, description, goal = 1, counts }) {
    return {
        id,
        name,
        icon: getCharacterTexture(unlocks[0], unlocks[1]),
        description: `As ${fighterName(...as)}, ${description} ${QUALIFY_NOTE}`,
        reward: `UNLOCKS ${fighterName(...unlocks)}`,
        unlocks: { character: unlocks[0], variant: unlocks[1] },
        category: 'UNLOCKS',
        goal,
        counts: result => {
            if (result.qualifies && playingAs(result, ...as)) {
                return counts(result);
            }
            return 0;
        }
    };
}

export const ACHIEVEMENTS = [
    variantUnlock({
        id: 'UNLOCK_CHAINSAW',
        name: 'NOT A SCRATCH',
        as: ['axeman', 'LUMBERER'],
        unlocks: ['axeman', 'CHAINSAW'],
        description: 'win a match without getting KO\'d once.',
        counts: result => {
            if (result.won && result.timesKOd === 0) {
                return 1;
            }
            return 0;
        }
    }),
    variantUnlock({
        id: 'UNLOCK_LAWNMOWER',
        name: 'FRESH CUT',
        as: ['scytheman', 'LANDSCAPER'],
        unlocks: ['scytheman', 'LAWNMOWER'],
        description: 'win a match after cutting 100 grass in it.',
        counts: result => {
            if (result.won && result.grassCut >= 100) {
                return 1;
            }
            return 0;
        }
    }),
    variantUnlock({
        id: 'UNLOCK_TRAPPER',
        name: 'MASTER-BAITER',
        as: ['fisherman', 'ANGLER'],
        unlocks: ['fisherman', 'TRAPPER'],
        description: 'KO someone while you\'re still at 0% KB.',
        counts: result => {
            if (result.untouchedKO) {
                return 1;
            }
            return 0;
        }
    }),
    variantUnlock({
        id: 'UNLOCK_DAGGER',
        name: 'EN GARDE',
        as: ['swordman', 'LONGSWORD'],
        unlocks: ['swordman', 'DAGGER'],
        description: 'win a match with 5 SWORD GUARD counters.',
        counts: result => {
            if (result.won && result.counters >= 5) {
                return 1;
            }
            return 0;
        }
    }),
    variantUnlock({
        id: 'UNLOCK_SLEDGEHAMMER',
        name: 'BARELY BRUISED',
        as: ['hammerman', 'MALLET'],
        unlocks: ['hammerman', 'SLEDGEHAMMER'],
        description: 'win a match while you\'re below 0% KB.',
        counts: result => {
            if (result.won && result.finalKB < 1) {
                return 1;
            }
            return 0;
        }
    }),
    variantUnlock({
        id: 'UNLOCK_DEMOLITIONIST',
        name: 'SPECIAL DELIVERY',
        as: ['crowbarman', 'HOOKER'],
        unlocks: ['crowbarman', 'DEMOLITIONIST'],
        description: 'win a match where you KO someone with a GRAB fling.',
        counts: result => {
            if (result.won && result.flingKO) {
                return 1;
            }
            return 0;
        }
    }),
    variantUnlock({
        id: 'UNLOCK_SAND',
        name: 'WEATHERED',
        as: ['rockman', 'SLATE'],
        unlocks: ['rockman', 'SAND'],
        description: 'win a match while you\'re at 100% KB or more.',
        counts: result => {
            if (result.won && result.finalKB >= 2) {
                return 1;
            }
            return 0;
        }
    }),
    {
        id: 'BLOCK_HEAD',
        name: 'WHAT A DAMN BLOCKHEAD!',
        icon: 'achievement_BlockHead',
        description: `Block 500 hits in total. ${QUALIFY_NOTE}`,
        reward: 'NONE',
        category: 'EXTRA',
        goal: 500,
        counts: result => {
            if (result.qualifies) {
                return result.blocks;
            }
            return 0;
        }
    },
    {
        id: 'PARRY_HARD',
        name: 'PARRY HARD',
        icon: 'achievement_parryhard',
        iconPath: 'assets/achievements/achievements_parryhard.png',
        description: 'Parry something much greater than you think you can, and send it hurling at anyone.',
        reward: 'NONE',
        category: 'SECRETS',
        goal: 1,
        counts: result => {
            if (result.qualifies && result.platformParryHit) {
                return 1;
            }
            return 0;
        }
    },
    {
        id: 'SPEEDDEMON',
        name: 'SPEEDDEMON',
        icon: 'achievement_speeddemon',
        iconPath: 'assets/achievements/achievements_speeddemon.png',
        description: 'Vehicular MANslaughter, JOYRIDE EM TILL THE END!',
        reward: 'NONE',
        category: 'SECRETS',
        goal: 3,
        counts: result => {
            if (result.qualifies) {
                return result.joyrideKOs ?? 0;
            }
            return 0;
        }
    },
    {
        id: 'TOXICITY',
        name: 'TOXICITY',
        icon: 'achievement_toxicity',
        iconPath: 'assets/achievements/achievements_toxicity.png',
        description: 'Don\'t get too cocky.',
        reward: 'NONE',
        category: 'SECRETS',
        goal: 1,
        counts: result => {
            if (!result.won && result.banter >= 3) {
                return 1;
            }
            return 0;
        }
    },
    {
        id: 'ALPHA_TESTER',
        name: 'ALPHA TESTER',
        icon: 'achievement_alphatester',
        iconPath: 'assets/achievements/achievements_alphatester.png',
        description: 'Made a BLOCK BATTLE!! account before PRE-BETA. You can\'t earn this one in a match.',
        reward: 'NONE',
        category: 'EXTRA',
        goal: 1,
        grantOnly: true,
        uncounted: true,
        counts: () => 0
    },
    ...BOT_MASTER_LEVELS.map(level => ({
        id: level.id,
        name: `BOT MASTER ${level.numeral}`,
        icon: `achievement_BotMaster${level.numeral}`,
        description: `Beat every fighter and every variant as a ${level.difficulty} CPU, one by one. Any fighter of yours works. No modifiers.`,
        reward: level.reward,
        category: 'BOT MASTER',
        goal: BOT_TARGETS.length,
        botDifficulty: level.difficulty
    })),
    ...MASTERIES.map(mastery => {
        const character = CHARACTER_ROSTER.find(entry => entry.key === mastery.character);
        return {
            id: `MASTERY_${mastery.character.toUpperCase()}`,
            name: mastery.name,
            icon: `achievement_${mastery.icon}`,
            description: `As ${character.name} (any variant), beat all ${MASTERY_TARGETS.length} fighter variants as a HARD or VERY HARD CPU with at least ${MASTERY_MIN_LIVES} lives left. No modifiers.`,
            reward: `UNLOCKS GOLD ${character.name}`,
            goldReward: true,
            masteryOf: mastery.character,
            category: 'MASTERY',
            goal: MASTERY_TARGETS.length
        };
    })
];

export const ACHIEVEMENT_CATEGORIES = ['ALL', 'UNLOCKS', 'BOT MASTER', 'MASTERY', 'EXTRA', 'SECRETS', 'UPCOMING'];

export const UPCOMING_ACHIEVEMENTS = [
    {
        id: 'DEFEAT_PRIME_SCYTHEMAN',
        name: 'DEFEAT PRIME SCYTHEMAN',
        icon: 'achievement_primescytheman',
        iconPath: 'assets/achievements/achievements_primescytheman.png',
        description: 'This achievement isn\'t in the game yet.',
        reward: '???',
        category: 'UPCOMING',
        upcoming: true,
        goal: 1
    }
];

export const ACHIEVEMENT_ICONS = [
    'achievement_BlockHead',
    ...BOT_MASTER_LEVELS.map(level => `achievement_BotMaster${level.numeral}`)
];

export const MASTERY_ICON_FILES = MASTERIES.map(mastery => ({
    key: `achievement_${mastery.icon}`,
    path: `assets/achievements/achievements_${mastery.icon}.png`
}));

function emptySave() {
    return { done: {}, progress: {}, botWins: {}, masteryWins: {} };
}

function cleanSave(raw, reached = []) {
    const save = emptySave();
    if (!raw || typeof raw !== 'object') return save;
    for (const achievement of ACHIEVEMENTS) {
        if (raw.done?.[achievement.id] === true) save.done[achievement.id] = true;
        const progress = Number(raw.progress?.[achievement.id]);
        if (Number.isFinite(progress) && progress > 0) save.progress[achievement.id] = Math.min(achievement.goal, Math.floor(progress));
        if (achievement.masteryOf) delete save.progress[achievement.id];
        if (!achievement.botDifficulty && !achievement.masteryOf && save.progress[achievement.id] >= achievement.goal) {
            save.done[achievement.id] = true;
            delete save.progress[achievement.id];
            reached.push(achievement);
        }
    }
    for (const level of BOT_MASTER_LEVELS) {
        const wins = raw.botWins?.[level.difficulty];
        if (!Array.isArray(wins)) continue;
        save.botWins[level.difficulty] = [...new Set(wins.map(cleanBotTarget).filter(Boolean))];
    }
    for (const mastery of MASTERIES) {
        let winsPart;
        if (Array.isArray(raw.masteryWins?.[mastery.character])) {
            winsPart = raw.masteryWins[mastery.character];
        } else {
            winsPart = [];
        }
        let winsPart2;
        if (Array.isArray(raw.masteryFlawlessWins?.[mastery.character])) {
            winsPart2 = raw.masteryFlawlessWins[mastery.character];
        } else {
            winsPart2 = [];
        }
        const wins = [
            ...winsPart,
            ...winsPart2
        ];
        const cleaned = [...new Set(wins.map(cleanBotTarget).filter(Boolean))];
        if (cleaned.length) save.masteryWins[mastery.character] = cleaned;
    }
    return save;
}

let reachedOnLoad = [];

function loadSave() {
    try {
        return cleanSave(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'), reachedOnLoad);
    } catch {
        return emptySave();
    }
}

let save = loadSave();
if (reachedOnLoad.length) writeSave();

const saveListeners = new Set();

function writeSave() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
    }
    saveListeners.forEach(listener => listener());
}

export function onSaveChanged(listener) {
    saveListeners.add(listener);
    return () => saveListeners.delete(listener);
}

export function getMasteryProgress(achievement) {
    return {
        wins: countKnownTargets(save.masteryWins[achievement.masteryOf], MASTERY_TARGETS),
        targets: MASTERY_TARGETS.length
    };
}

export function getMasteryWins(characterKey) {
    return [...(save.masteryWins[characterKey] ?? [])];
}

export function getMasteryAchievement(characterKey) {
    return ACHIEVEMENTS.find(achievement => achievement.masteryOf === characterKey) ?? null;
}

export function isMasteryDifficulty(difficulty) {
    return MASTERY_DIFFICULTIES.includes(difficulty);
}

export function getAchievementTargets(achievement) {
    if (!achievement.masteryOf && !achievement.botDifficulty) return [];
    let SetArg;
    if (achievement.masteryOf) {
        SetArg = save.masteryWins[achievement.masteryOf] ?? [];
    } else {
        SetArg = save.botWins[achievement.botDifficulty] ?? [];
    }
    const wins = new Set(SetArg);
    return BOT_TARGETS.map(key => {
        const [character, variant] = key.split(':');
        return { key, character, variant, label: fighterName(character, variant), beaten: wins.has(key) };
    });
}

export function getAchievementProgress(achievement) {
    if (achievement.botDifficulty) return countKnownTargets(save.botWins[achievement.botDifficulty], BOT_TARGETS);
    if (achievement.masteryOf) return getMasteryProgress(achievement).wins;
    if (save.done[achievement.id]) {
        return achievement.goal;
    }
    return save.progress[achievement.id] ?? 0;
}

export function takeUnlocksReachedOnLoad() {
    const updates = reachedOnLoad.map(achievement => ({ achievement, before: achievement.goal, after: achievement.goal, completed: true }));
    reachedOnLoad = [];
    return updates;
}

export function getBotWins(difficulty) {
    return [...(save.botWins[difficulty] ?? [])];
}

export function getBotMasterAchievement(difficulty) {
    return ACHIEVEMENTS.find(achievement => achievement.botDifficulty === difficulty) ?? null;
}

export function isAchievementDone(achievement) {
    return Boolean(save.done[achievement.id]);
}

export function getRequiredAchievement(achievement) {
    if (isAchievementDone(achievement)) return null;
    if (achievement.masteryOf) {
        const unlock = ACHIEVEMENTS.find(each => each.unlocks?.character === achievement.masteryOf);
        if (unlock && !isAchievementDone(unlock)) {
            return unlock;
        }
        return null;
    }
    return null;
}

export function isAchievementLocked(achievement) {
    return Boolean(getRequiredAchievement(achievement));
}

export function countDoneAchievements() {
    return ACHIEVEMENTS.filter(achievement => !achievement.uncounted && isAchievementDone(achievement)).length;
}

export function isVariantUnlocked(characterKey, variantName) {
    const character = CHARACTER_ROSTER.find(entry => entry.key === characterKey);
    if (!character || character.variants[0]?.name === variantName) return true;
    const unlock = ACHIEVEMENTS.find(achievement =>
        achievement.unlocks?.character === characterKey && achievement.unlocks.variant === variantName);
    return !unlock || isAchievementDone(unlock);
}

export function getVariantUnlockAchievement(characterKey, variantName) {
    return ACHIEVEMENTS.find(achievement =>
        achievement.unlocks?.character === characterKey && achievement.unlocks.variant === variantName) ?? null;
}

function finishIfReached(achievement, finished) {
    if (save.done[achievement.id] || getAchievementProgress(achievement) < achievement.goal) return;
    save.done[achievement.id] = true;
    delete save.progress[achievement.id];
    finished.push(achievement);
}

export function recordMatchResult(result) {
    if (!result) return [];
    const finished = [];
    const updates = [];
    for (const achievement of ACHIEVEMENTS) {
        if (save.done[achievement.id]) continue;
        const before = getAchievementProgress(achievement);
        if (achievement.masteryOf) {
            if (isAchievementLocked(achievement)) continue;
            const character = achievement.masteryOf;
            let target;
            if (result.cpuCharacter && result.cpuVariant) {
                target = botTargetKey(result.cpuCharacter, result.cpuVariant);
            } else {
                target = null;
            }
            if (result.won && result.noModifiers && result.character === character && result.livesLeft >= MASTERY_MIN_LIVES
                && MASTERY_DIFFICULTIES.includes(result.cpuDifficulty) && MASTERY_TARGETS.includes(target)) {
                const wins = save.masteryWins[character] ??= [];
                if (!wins.includes(target)) wins.push(target);
            }
        } else if (achievement.botDifficulty) {
            if (isAchievementLocked(achievement)) continue;
            if (result.won && result.cpuDifficulty === achievement.botDifficulty && result.noModifiers) {
                const wins = save.botWins[achievement.botDifficulty] ??= [];
                let target;
                if (result.cpuCharacter && result.cpuVariant) {
                    target = botTargetKey(result.cpuCharacter, result.cpuVariant);
                } else {
                    target = null;
                }
                if (target && BOT_TARGETS.includes(target) && !wins.includes(target)) wins.push(target);
            }
        } else {
            const gained = achievement.counts(result);
            if (!(gained > 0)) continue;
            save.progress[achievement.id] = Math.min(achievement.goal, (save.progress[achievement.id] ?? 0) + gained);
        }
        finishIfReached(achievement, finished);
        const after = getAchievementProgress(achievement);
        const completed = Boolean(save.done[achievement.id]);
        if (after > before || completed) updates.push({ achievement, before, after, completed });
    }
    writeSave();
    return updates;
}

export function recordLiveResult(result) {
    if (!result) return [];
    const updates = [];
    for (const achievement of ACHIEVEMENTS) {
        if (save.done[achievement.id] || achievement.masteryOf || achievement.botDifficulty || achievement.grantOnly) continue;
        const before = getAchievementProgress(achievement);
        const gained = Math.min(achievement.counts({ ...result, won: true }), achievement.counts({ ...result, won: false }));
        if (!(before + gained >= achievement.goal)) continue;
        save.progress[achievement.id] = achievement.goal;
        finishIfReached(achievement, []);
        updates.push({ achievement, before, after: achievement.goal, completed: true });
    }
    if (updates.length) writeSave();
    return updates;
}

export function qualifiesForAchievements({ online, noModifiers, cpuDifficulty, damageDealt = 0 }) {
    if (!noModifiers) return false;
    if (online) return damageDealt >= ONLINE_MIN_DAMAGE;
    return QUALIFYING_CPU.includes(cpuDifficulty);
}

export function getSaveData() {
    return JSON.stringify(save);
}

function combineSaves(first, second) {
    const merged = emptySave();
    for (const achievement of ACHIEVEMENTS) {
        if (first.done[achievement.id] || second.done[achievement.id]) merged.done[achievement.id] = true;
        else {
            const progress = Math.max(first.progress[achievement.id] ?? 0, second.progress[achievement.id] ?? 0);
            if (progress > 0) merged.progress[achievement.id] = progress;
        }
    }
    for (const level of BOT_MASTER_LEVELS) {
        const wins = new Set([...(first.botWins[level.difficulty] ?? []), ...(second.botWins[level.difficulty] ?? [])]);
        if (wins.size) merged.botWins[level.difficulty] = [...wins];
    }
    for (const mastery of MASTERIES) {
        const character = mastery.character;
        const wins = new Set([...(first.masteryWins[character] ?? []), ...(second.masteryWins[character] ?? [])]);
        if (wins.size) merged.masteryWins[character] = [...wins];
    }
    return merged;
}

function parseSave(text) {
    try {
        return cleanSave(JSON.parse(text));
    } catch {
        return null;
    }
}

export function mergeSaveTexts(storedText, incomingText) {
    const incoming = parseSave(incomingText);
    if (!incoming) return null;
    for (const achievement of ACHIEVEMENTS) {
        if (achievement.grantOnly) delete incoming.done[achievement.id];
    }
    return JSON.stringify(combineSaves(parseSave(storedText) ?? emptySave(), incoming));
}

export const SAVE_ITEM_SHORTCUTS = [
    'ACHIEVEMENT_ID',
    'unlock:<fighter>:<VARIANT>',
    'mastery:<fighter>',
    'botmaster:<DIFFICULTY>',
    'botWin:<DIFFICULTY>:<fighter>:<VARIANT>',
    'masteryWin:<fighter>:<fighter>:<VARIANT>'
];

export function parseSaveItem(key) {
    if (typeof key !== 'string') return null;
    const parts = key.split(':');
    if (parts[0] === 'achievement' && parts.length === 2) {
        const achievement = ACHIEVEMENTS.find(each => each.id === parts[1]);
        if (!achievement) return null;
        return { kind: 'achievement', key, achievement };
    }
    if (parts.length !== 4) return null;
    const target = `${parts[2]}:${parts[3]}`;
    if (parts[0] === 'botWin') {
        if (!BOT_MASTER_LEVELS.some(level => level.difficulty === parts[1]) || !BOT_TARGETS.includes(target)) return null;
        return { kind: 'botWin', key, group: 'botWins', owner: parts[1], target };
    }
    if (parts[0] === 'masteryWin') {
        if (!MASTERIES.some(mastery => mastery.character === parts[1]) || !MASTERY_TARGETS.includes(target)) return null;
        return { kind: 'masteryWin', key, group: 'masteryWins', owner: parts[1], target };
    }
    return null;
}

export function expandSaveItem(spec) {
    if (typeof spec !== 'string' || !spec) return null;
    const parts = spec.split(':');
    if (parts.length === 1) return expandSaveItem(`achievement:${spec}`);
    if (parts[0] === 'unlock' && parts.length === 3) {
        const unlock = getVariantUnlockAchievement(parts[1], parts[2]);
        if (!unlock) return null;
        return [`achievement:${unlock.id}`];
    }
    if (parts[0] === 'mastery' && parts.length === 2) {
        const mastery = getMasteryAchievement(parts[1]);
        if (!mastery) return null;
        return [`achievement:${mastery.id}`, ...MASTERY_TARGETS.map(target => `masteryWin:${parts[1]}:${target}`)];
    }
    if (parts[0] === 'botmaster' && parts.length === 2) {
        const level = getBotMasterAchievement(parts[1]);
        if (!level) return null;
        return [`achievement:${level.id}`, ...BOT_TARGETS.map(target => `botWin:${parts[1]}:${target}`)];
    }
    if (!parseSaveItem(spec)) return null;
    return [spec];
}

export function listSaveItems() {
    return [
        ...ACHIEVEMENTS.map(achievement => `achievement:${achievement.id}`),
        ...BOT_MASTER_LEVELS.flatMap(level => BOT_TARGETS.map(target => `botWin:${level.difficulty}:${target}`)),
        ...MASTERIES.flatMap(mastery => MASTERY_TARGETS.map(target => `masteryWin:${mastery.character}:${target}`))
    ];
}

function changeItem(edited, item, granting) {
    if (item.kind === 'achievement') {
        const id = item.achievement.id;
        delete edited.progress[id];
        if (granting) {
            edited.done[id] = true;
        } else {
            delete edited.done[id];
        }
        return;
    }
    const group = edited[item.group];
    const wins = (group[item.owner] ?? []).filter(target => target !== item.target);
    if (granting) wins.push(item.target);
    if (wins.length) {
        group[item.owner] = wins;
    } else {
        delete group[item.owner];
    }
}

export function editSaveText(text, keys, granting) {
    const edited = parseSave(text) ?? emptySave();
    for (const key of keys) {
        const item = parseSaveItem(key);
        if (item) changeItem(edited, item, granting);
    }
    return JSON.stringify(edited);
}

export function saveHasItem(text, key) {
    const item = parseSaveItem(key);
    const parsed = parseSave(text);
    if (!item || !parsed) return false;
    if (item.kind === 'achievement') return Boolean(parsed.done[item.achievement.id]);
    return (parsed[item.group][item.owner] ?? []).includes(item.target);
}

export function describeSave(text) {
    return parseSave(text) ?? emptySave();
}

export function viewingSave(text, build) {
    const own = save;
    save = parseSave(text) ?? emptySave();
    try {
        return build();
    } finally {
        save = own;
    }
}

export function resetSaveData() {
    save = emptySave();
    writeSave();
}

export function replaceSaveData(text) {
    const incoming = parseSave(text);
    if (!incoming) return [];
    const before = save;
    save = incoming;
    writeSave();
    return ACHIEVEMENTS
        .filter(achievement => save.done[achievement.id] && !before.done[achievement.id])
        .map(achievement => ({ achievement, before: 0, after: achievement.goal, completed: true }));
}

export function mergeSaveData(text) {
    const incoming = parseSave(text);
    if (!incoming) return false;
    save = combineSaves(save, incoming);
    writeSave();
    return true;
}
