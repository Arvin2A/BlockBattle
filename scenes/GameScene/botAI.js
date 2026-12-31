// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { Commands } from "../../commands.js";
import { executeStateCommand } from "../../commands.js";
import { handleAttack, handleMisc, tryExtraJump, canExtraJump, handleUpLightAttack, SPIKE, UPPERCUT } from "../../attacks.js";
import { handleDirAbility, hasDownAbility } from "../../attacks.js";
import { handleDirAbilityAttack } from "../../attacks.js";
import { toggleChainsawMode } from "../../attacks.js";
import { isInvincible, attackIsElligible } from "../../attacks.js";
import { handleNeutralAbility, tryQuickslamJump } from "../../attacks.js";
import { isBlockedByWall } from "../../combat/planks.js";
import { botDifficulty } from "../../gameSettings.js";
import { isUniversalBusy, tryLedgeGrab, ledgeClimb, smackDown, canSmackDown, smackInRange } from "../../combat/universalMoves.js";
import { blockStyle, deflectables } from "../../combat/block.js";
import { isTeammate } from "../../combat/targets.js";
import { isTapeBusy, slamLandsWithin, TAPE_REACH, superPryState } from "../../playerAttackScripts/demolitionist.js";
import { pryCornersAt } from "../../playerAttackScripts/superPry.js";
import { getCharacterStat } from "../../combat/characterStats.js";
import { harpoonsLeft } from "../../playerAttackScripts/fisherman.js";

// How each difficulty holds back. VERY HARD is the bot at full strength.
//  thinkMs:       time between decisions; movement is held in between.
//  attackDelayMs: extra wait on top of the attack cooldown after each swing.
//  hesitate:      chance to pass on an open attack or ability, and for how long.
//  edgeguard / dodgeAbilities / downslam / smack / ledge: whether it does these at all.
const DIFFICULTY = {
    EASY: {
        thinkMs: 320, attackDelayMs: 450, hesitateChance: 0.65, hesitateMs: 500,
        edgeguard: false, dodgeAbilities: false, downslam: false, edgeFling: false,
        smack: false, ledge: false, blockChance: 0, dodgeMinigun: false,
        deflectChance: 0, hookReactChance: 0, netReactChance: 0, respectCounter: false, blockReactMs: 0, counterNoticeMs: 0,
        superPry: { chance: 0.2, delayMs: 900, missChance: 0.6 },
        recovery: { forgetChance: 0.5, misjudgeChance: 0.5, misjudgePx: 140, delayChance: 0.6, delayMs: 450 },
        rangeBuffer: 60, abilityMisinput: 0.35,
        gunCounter: null, powerShotMissPx: 110
    },
    NORMAL: {
        thinkMs: 220, attackDelayMs: 300, hesitateChance: 0.5, hesitateMs: 400,
        edgeguard: false, dodgeAbilities: false, downslam: true, edgeFling: false,
        smack: false, ledge: false, blockChance: 0.2, dodgeMinigun: true,
        deflectChance: 0.2, hookReactChance: 0, netReactChance: 0, respectCounter: false, blockReactMs: 300, counterNoticeMs: 0,
        superPry: { chance: 0.45, delayMs: 600, missChance: 0.4 },
        recovery: { forgetChance: 0.3, misjudgeChance: 0.35, misjudgePx: 100, delayChance: 0.4, delayMs: 300 },
        rangeBuffer: 35, abilityMisinput: 0.22,
        gunCounter: { chance: 0.35, reactMs: 280, followUpMs: 350 }, powerShotMissPx: 70
    },
    HARD: {
        thinkMs: 0, attackDelayMs: 0, hesitateChance: 0.1, hesitateMs: 150,
        edgeguard: true, dodgeAbilities: true, downslam: true, edgeFling: true,
        smack: false, ledge: true, blockChance: 0.4, dodgeMinigun: true, predictBlock: false, pathfind: true,
        uppercutCombo: true,
        deflectChance: 0.5, hookReactChance: 0, netReactChance: 0.5, respectCounter: true, blockReactMs: 90, counterNoticeMs: 450,
        extraAbilities: { chance: 0.5, gapMs: 1200, spreadMs: 1200 },
        superPry: { chance: 0.75, delayMs: 250, missChance: 0.2 },
        recovery: { forgetChance: 0.15, misjudgeChance: 0.2, misjudgePx: 60, delayChance: 0.2, delayMs: 150 },
        rangeBuffer: 15, abilityMisinput: 0.15,
        gunCounter: { chance: 0.7, reactMs: 120, followUpMs: 250 }, powerShotMissPx: 35
    },
    'VERY HARD': {
        thinkMs: 0, attackDelayMs: 0, hesitateChance: 0, hesitateMs: 0,
        edgeguard: true, dodgeAbilities: true, downslam: true, edgeFling: true,
        smack: true, ledge: true, blockChance: 0.9, dodgeMinigun: true, predictBlock: true, pathfind: true,
        sledgeFleeMargin: 150, comboFirst: true, offstageHunt: true, uppercutCombo: true,
        deflectChance: 0.85, hookReactChance: 0.85, netReactChance: 0.85, respectCounter: true, blockReactMs: 0, counterNoticeMs: 0,
        edgeCombo: true, extraAbilities: { chance: 0.8, gapMs: 700, spreadMs: 800, neutrals: true },
        superPry: { chance: 1, delayMs: 0, missChance: 0 },
        recovery: { forgetChance: 0, misjudgeChance: 0, misjudgePx: 0, delayChance: 0, delayMs: 0 },
        rangeBuffer: 0, abilityMisinput: 0,
        gunCounter: { chance: 1, reactMs: 0, followUpMs: 180 }, powerShotMissPx: 10
    }
};

const ABILITY_REACH = {
    LONGSWORD: 330,
    DAGGER: 200,
    LUMBERER: 170,
    SLATE: 150,
    LANDSCAPER: 170,
    MALLET: 110,
    SLEDGEHAMMER: 260,
    HOOKER: 220
};
const ABILITY_BLOCK_MS = 600;
const SLAM_BLOCK_LEAD_MS = 250;
const ABILITY_WATCH_RANGE = 450;
const GUARD_ROLL_MS = 500;
const GUARD_CHANCE = 0.3;
const GUARD_MS = 350;
const GUARD_MIN_SHIELD = 0.6;
const FINISHER_GUARD_RANGE = 130;
const FINISHER_GUARD_MS = 300;
const AFTER_SMACK_BLOCK_MS = 600;
const ABILITY_DODGE_MS = 450;
const GRAB_DODGE_RANGE = 260;

const RECOIL_BOT = { laneHalf: 90, maxRange: 700, verticalReachX: 200, verticalMinY: 80, verticalMaxY: 650 };
const GUN_SMACK_BOT = { range: 100, laneHalf: 50, blockWindowMs: 400, followUpWindowMs: 1500 };
const POWER_SHOT_AIM = { lead: 1.15, overshootPx: 12, jumpGap: 45, deadzone: 6 };

const GUN_BAIT = { airMs: 900, keepAwayPx: 260, abovePx: 40, baitMs: 2000 };

function landAndBait(scene, bot, target, surfaces, grounded, now) {
    const side = Math.sign(target.x - bot.x) || 1;
    if (!grounded) {
        if (bot.airTime < GUN_BAIT.airMs) return false;
        bot.botBaitUntil = now + GUN_BAIT.baitMs;
        if (!walk(scene, bot, -side, surfaces)) walk(scene, bot, side, surfaces);
        return true;
    }
    if (now >= (bot.botBaitUntil ?? 0)) return false;
    if (isGrounded(target) || target.y > bot.y - GUN_BAIT.abovePx) return false;
    const tooClose = Math.abs(target.x - bot.x) < GUN_BAIT.keepAwayPx;
    if (!tooClose || !walk(scene, bot, -side, surfaces)) send(scene, bot, Commands.NONE);
    bot.lastDir = { x: side, y: 0 };
    return true;
}

function recoilBlastDirection(dx, dy) {
    const ady = Math.abs(dy);
    if (Math.abs(dx) <= RECOIL_BOT.verticalReachX && ady >= RECOIL_BOT.verticalMinY && ady <= RECOIL_BOT.verticalMaxY) {
        if (dy < 0) return 'up';
        return 'down';
    }
    if (ady > RECOIL_BOT.laneHalf || Math.abs(dx) > RECOIL_BOT.maxRange || Math.abs(dx) < 50) return null;
    if (dx < 0) {
        return 'left';
    }
    return 'right';
}

function startBotPowerShot(scene, bot, target, direction, difficulty, now) {
    const missPx = (Math.random() * 2 - 1) * (difficulty.powerShotMissPx ?? 0);
    let kind = 'side';
    if (direction === 'up' || direction === 'down') kind = 'vertical';
    bot.botPowerShot = { kind, missPx };
    handleDirAbility(scene, bot, direction, now, target);
    if (!bot.gunmanAbilityActive) bot.botPowerShot = null;
}

function aimPowerShot(scene, bot, target, surfaces, grounded, now) {
    const shot = bot.botPowerShot;
    const secondsLeft = Math.max(0, (bot.recoilFiresAt ?? now) - now) / 1000;
    const velocity = target.body?.velocity ?? { x: 0, y: 0 };
    const leadX = velocity.x * secondsLeft * POWER_SHOT_AIM.lead + Math.sign(velocity.x) * POWER_SHOT_AIM.overshootPx;
    const leadY = velocity.y * secondsLeft * POWER_SHOT_AIM.lead + Math.sign(velocity.y) * POWER_SHOT_AIM.overshootPx;
    if (shot.kind === 'vertical') {
        walkTo(scene, bot, target.x + leadX + shot.missPx, surfaces, POWER_SHOT_AIM.deadzone);
        return;
    }
    const gap = target.y + leadY + shot.missPx - bot.y;
    if (gap < -POWER_SHOT_AIM.jumpGap && grounded) {
        send(scene, bot, Commands.UP);
        return;
    }
    send(scene, bot, Commands.NONE);
}

function gunSmackOpening(bot, target, now) {
    if (now - (bot.lastBlockedHitAt ?? -Infinity) <= GUN_SMACK_BOT.blockWindowMs) return 'block' + bot.lastBlockedHitAt;
    if (target.whiffRecovery) return 'whiff';
    if (target.isAttacking && !target.hitstun) return 'swing' + (target.attackSequence ?? 0);
    return null;
}

function wantsGunSmackCounter(bot, target, difficulty, now) {
    const counter = difficulty.gunCounter;
    if (!counter) return false;
    const opening = gunSmackOpening(bot, target, now);
    if (!opening) {
        bot.botGunOpening = null;
        return false;
    }
    if (bot.botGunOpening?.key !== opening) {
        bot.botGunOpening = { key: opening, seenAt: now, take: Math.random() < counter.chance };
    }
    return bot.botGunOpening.take && now - bot.botGunOpening.seenAt >= counter.reactMs;
}

const MINI_LANE_HALF = 45;
const MINI_ESCAPE_MS = 900;
const MINI_LEVEL_GAP = 60;
const MINI_MAX_CLIMB = 300;

const QUICKSLAM_FOLLOW_DELAY = 400;
const QUICKSLAM_JUMP_WINDOW = 1000;
const MALLET_HEAL_KB = 1.35;
const MALLET_SAFE_HEAL_RANGE = 260;
const WALL_RANGE = { min: 110, max: 320 };
const WALL_BREAK_HEALTH = 0.15;
const OWN_WALL_HOLD_RANGE = 300;
const WALL_JUMP_GAP = 90;
const HAMMER_SWINGS = {
    MALLET: { range: 110, windupMs: 150 },
    SLEDGEHAMMER: { range: 150, windupMs: 800 }
};
const HAMMER_SPACING_MARGIN = 15;
const SLEDGE_TOO_CLOSE = 95;
const QUICKSLAM_REACH = 140;
const QUICKSLAM_MAX_DY = 60;

const HARPOON_THROW = { minDx: 220, maxDx: 750, maxDy: 60, reserve: 2 };
const VAULT_TRIGGER = { minRise: 200, maxDx: 250 };

const COUNTER_BLOCK_CHANCE_SCALE = 1.5;
const DEFLECT_LOOKAHEAD_MS = 180;
const DEFLECT_MISS_RADIUS = 70;
const DEFLECT_BLOCK_MS = 220;
const GUN_DEFLECT_BLOCK_MS = 250;
const GUN_RELOAD_IGNORE_MS = 300;
const COUNTER_KEEP_AWAY = 220;
const HOOK_LOOKAHEAD_MS = 220;
const HOOK_MISS_RADIUS = 75;
const THROWN_BLOCK_MS = 250;
const NET_LOOKAHEAD_MS = 450;
const NET_MISS_RADIUS = 130;

const BOT_BLOCK_MS = 350;
const BOT_BLOCK_RANGE = 160;
const BOT_BLOCK_MIN_SHIELD = 0.35;

function dodgesInsteadOfBlocking(target) {
    return target.name === 'FISHERMAN' || (target.name === 'GUNMAN' && target.gunmanAbilityActive) ||
        target.grabWindingUp;
}

function grabComingAt(bot, target, distance) {
    return target.grabWindingUp && distance < GRAB_DODGE_RANGE &&
        Math.sign(bot.x - target.x) === Math.sign(target.lastDir.x);
}

const SLEDGE_SWING_FLEE = { margin: 45, maxDy: 110 };

function sledgeSwingComing(bot, target, distance, now, margin = SLEDGE_SWING_FLEE.margin) {
    if (now >= (target.sledgeSwingLandsAt ?? 0)) return false;
    const inFront = Math.sign(bot.x - target.x) === Math.sign(target.lastDir?.x ?? 0);
    return inFront && distance < (target.sledgeSwingRange ?? 0) + margin &&
        Math.abs(bot.y - target.y) < SLEDGE_SWING_FLEE.maxDy;
}

function abilityJustStarted(bot, target) {
    const cooldownEnd = target.nextSideAbilityTime ?? 0;
    const started = bot.botSeenAbilityEnd !== undefined && cooldownEnd > bot.botSeenAbilityEnd;
    bot.botSeenAbilityEnd = cooldownEnd;
    return started;
}

function blockFor(bot, now, ms) {
    bot.botBlockUntil = Math.max(bot.botBlockUntil ?? 0, now + ms);
}

function predictBlocks(bot, target, distance, now, abilityStarted) {
    if (bot.smackedBy || bot.smackArc || bot.flatSquash) bot.botBlockAfterSmack = true;
    if (bot.botBlockAfterSmack && !bot.hitstun && !bot.smackedBy) {
        bot.botBlockAfterSmack = false;
        blockFor(bot, now, AFTER_SMACK_BLOCK_MS);
    }
    if (dodgesInsteadOfBlocking(target)) return;

    if (abilityStarted && distance < ABILITY_WATCH_RANGE) blockFor(bot, now, ABILITY_BLOCK_MS);
    if (slamLandsWithin(target, now, SLAM_BLOCK_LEAD_MS) && distance < ABILITY_WATCH_RANGE) {
        blockFor(bot, now, SLAM_BLOCK_LEAD_MS * 2);
    }

    const reach = ABILITY_REACH[target.variant];
    const facingBot = Math.sign(bot.x - target.x) === Math.sign(target.lastDir?.x ?? 0);
    const abilityReady = now >= (target.nextSideAbilityTime ?? 0);
    if (reach && abilityReady && facingBot && distance <= reach && Math.abs(bot.y - target.y) < 80 &&
        (bot.shield ?? 1) > GUARD_MIN_SHIELD && now >= (bot.botNextGuardRoll ?? 0)) {
        bot.botNextGuardRoll = now + GUARD_ROLL_MS;
        if (Math.random() < GUARD_CHANCE) blockFor(bot, now, GUARD_MS);
    }

    const finisherNext = (target.combo ?? 0) >= 2 && distance < FINISHER_GUARD_RANGE;
    if (finisherNext && !bot.botFinisherGuarded && now >= (target.nextAttackTime ?? 0) - 100) {
        bot.botFinisherGuarded = true;
        blockFor(bot, now, FINISHER_GUARD_MS);
    } else if (!finisherNext) {
        bot.botFinisherGuarded = false;
    }
}

function headingAt(bot, object, velocity, lookaheadMs, missRadius) {
    if (!velocity) return false;
    const { x: vx, y: vy } = velocity;
    const speedSq = vx * vx + vy * vy;
    if (speedSq < 1) return false;
    const dx = bot.x - object.x;
    const dy = bot.y - object.y;
    const seconds = (dx * vx + dy * vy) / speedSq;
    if (seconds < 0 || seconds * 1000 > lookaheadMs) return false;
    return Math.hypot(dx - vx * seconds, dy - vy * seconds) <= missRadius;
}

function incomingProjectile(scene, bot) {
    for (const projectile of deflectables(scene)) {
        const owner = projectile.deflectOwner;
        if (!projectile.active || (projectile.body && !projectile.body.enable)) continue;
        if (owner === bot || (owner && isTeammate(owner, bot))) continue;
        const velocity = projectile.body?.velocity ?? projectile.deflectVelocity;
        if (headingAt(bot, projectile, velocity, DEFLECT_LOOKAHEAD_MS, DEFLECT_MISS_RADIUS)) return projectile;
    }
    return null;
}

const THROWN_THREATS = [
    { field: 'activeHook', chance: 'hookReactChance', lookaheadMs: HOOK_LOOKAHEAD_MS, missRadius: HOOK_MISS_RADIUS },
    { field: 'activeNet', chance: 'netReactChance', lookaheadMs: NET_LOOKAHEAD_MS, missRadius: NET_MISS_RADIUS }
];

function incomingThrown(scene, bot, threat) {
    for (const foe of scene.gameState.players) {
        const thrown = foe[threat.field];
        if (foe === bot || isTeammate(foe, bot) || !thrown?.active || !thrown.body?.enable) continue;
        if (headingAt(bot, thrown, thrown.body.velocity, threat.lookaheadMs, threat.missRadius)) return thrown;
    }
    return null;
}

function updateThrownReact(scene, bot, difficulty, now) {
    for (const threat of THROWN_THREATS) {
        if (difficulty[threat.chance]) reactToThrown(scene, bot, threat, difficulty[threat.chance], now);
    }
}

function reactToThrown(scene, bot, threat, chance, now) {
    const thrown = incomingThrown(scene, bot, threat);
    if (!thrown) return;
    bot.botThrownRolls ??= new WeakMap();
    if (!bot.botThrownRolls.has(thrown)) bot.botThrownRolls.set(thrown, Math.random() < chance);
    if (!bot.botThrownRolls.get(thrown)) return;
    bot.botDodgeUntil = 0;
    if (isGrounded(bot)) blockFor(bot, now, THROWN_BLOCK_MS);
    else if (!bot.airDodgeUsed) bot.botThrownAirDodge = true;
}

function gunAimedAt(bot, target, now) {
    if (target.name !== 'GUNMAN' || target.gunmanAbilityActive || !target.active) return false;
    const side = Math.sign(bot.x - target.x);
    const lined = target.lastDir?.y === 0 && target.lastDir.x === side &&
        Math.abs(bot.y - target.y) <= bot.body.height / 2;
    return lined && (target.nextAttackTime ?? 0) - now < GUN_RELOAD_IGNORE_MS;
}

function updateDeflects(scene, bot, target, difficulty, now) {
    if (!blockStyle(bot, 'deflects') || !difficulty.deflectChance) return;
    bot.botDeflectRolls ??= new WeakMap();
    const projectile = incomingProjectile(scene, bot);
    if (projectile) {
        if (!bot.botDeflectRolls.has(projectile)) {
            bot.botDeflectRolls.set(projectile, Math.random() < difficulty.deflectChance);
        }
        if (bot.botDeflectRolls.get(projectile)) blockFor(bot, now, DEFLECT_BLOCK_MS);
    }
    const aimed = gunAimedAt(bot, target, now);
    if (aimed && !bot.botGunAimSeen) bot.botGunDeflecting = Math.random() < difficulty.deflectChance;
    if (aimed && bot.botGunDeflecting) blockFor(bot, now, GUN_DEFLECT_BLOCK_MS);
    bot.botGunAimSeen = aimed;
}

function counterLanded(bot, target) {
    return blockStyle(bot, 'counter') && target.hitstun && target.smackArc && !target.smackedBy;
}

function counterBlockUp(bot, target) {
    return target.blocking && blockStyle(target, 'counter') && !isTeammate(bot, target);
}

function noticesCounterBlock(bot, target, difficulty, now) {
    if (!difficulty.respectCounter || !counterBlockUp(bot, target)) {
        bot.botCounterSeenAt = null;
        return false;
    }
    bot.botCounterSeenAt ??= now;
    return now - bot.botCounterSeenAt >= difficulty.counterNoticeMs;
}

function keepAwayFromCounter(scene, bot, target, side, distance, surfaces) {
    if (distance < COUNTER_KEEP_AWAY && walk(scene, bot, -side, surfaces)) return;
    send(scene, bot, Commands.NONE);
}

function updateBotBlock(scene, bot, target, distance, difficulty, now) {
    const abilityStarted = abilityJustStarted(bot, target);
    if (abilityStarted && difficulty.dodgeAbilities && target.name === 'FISHERMAN' &&
        distance < ABILITY_WATCH_RANGE) {
        bot.botDodgeUntil = now + ABILITY_DODGE_MS;
    }
    if (difficulty.predictBlock) predictBlocks(bot, target, distance, now, abilityStarted);

    const threat = (target.isAttacking || target.isUsingSideAbility) && distance < BOT_BLOCK_RANGE &&
        !dodgesInsteadOfBlocking(target);
    let blockChancePart;
    if (blockStyle(bot, 'counter')) {
        blockChancePart = COUNTER_BLOCK_CHANCE_SCALE;
    } else {
        blockChancePart = 1;
    }
    const blockChance = difficulty.blockChance * blockChancePart;
    if (threat && !bot.botThreatSeen) {
        bot.botThreatSeen = true;
        if (Math.random() < blockChance) bot.botBlockReactAt = now + difficulty.blockReactMs;
    } else if (!threat) {
        bot.botThreatSeen = false;
        bot.botBlockReactAt = null;
    }
    if (bot.botBlockReactAt != null && now >= bot.botBlockReactAt) {
        bot.botBlockReactAt = null;
        blockFor(bot, now, BOT_BLOCK_MS);
    }
    updateDeflects(scene, bot, target, difficulty, now);
    updateThrownReact(scene, bot, difficulty, now);
    if (counterLanded(bot, target)) bot.botBlockUntil = 0;
    if (difficulty.dodgeAbilities && sledgeSwingComing(bot, target, distance, now)) {
        bot.botBlockUntil = 0;
        bot.botBlockReactAt = null;
    }
    bot.botWantsBlock = now < (bot.botBlockUntil ?? 0) && (bot.shield ?? 1) > BOT_BLOCK_MIN_SHIELD;
    if (bot.botThrownAirDodge) {
        bot.botThrownAirDodge = false;
        bot.botWantsBlock = true;
    }
}

function getDifficulty(bot) {
    return DIFFICULTY[botDifficulty[bot.id]] ?? DIFFICULTY['VERY HARD'];
}

const RANGE_GUESS_MS = { min: 900, max: 1800 };
const OPPOSITE_DIRECTION = { left: 'right', right: 'left', up: 'down', down: 'up' };

function rollRangeError(bot, difficulty, now) {
    if (now < (bot.botRangeGuessUntil ?? 0)) return;
    bot.botRangeGuessUntil = now + Phaser.Math.Between(RANGE_GUESS_MS.min, RANGE_GUESS_MS.max);
    const buffer = difficulty.rangeBuffer ?? 0;
    bot.botRangeError = (Math.random() * 2 - 1) * buffer;
}

function judgedRange(bot, range) {
    return Math.max(0, range + (bot.botRangeError ?? 0));
}

function judgedDistance(bot, distance) {
    return Math.max(0, distance - (bot.botRangeError ?? 0));
}

function misinput(bot, direction) {
    if (Math.random() >= (getDifficulty(bot).abilityMisinput ?? 0)) return direction;
    return OPPOSITE_DIRECTION[direction] ?? direction;
}

// Rolls whether the bot passes on an opening; a pass blocks it for hesitateMs
// so it isn't rerolled every frame.
function hesitates(bot, difficulty, now) {
    if (now < (bot.botHesitateUntil ?? 0)) return true;
    if (Math.random() >= difficulty.hesitateChance) return false;
    bot.botHesitateUntil = now + difficulty.hesitateMs;
    return true;
}

const MAX_CHAINSAW_WOOD = 225;
const PLANK_WOOD_COST = 15;
// CHAINSAW keeps one plank's worth for a clutch under himself; walls only spend the rest.
const CLUTCH_WOOD_RESERVE = PLANK_WOOD_COST;
const WALL_WOOD_NEEDED = PLANK_WOOD_COST + CLUTCH_WOOD_RESERVE;
// CHAINSAW: the saw has the same reach as a basic attack.
const SAW_CONTACT_RANGE = 92;
const RAMPAGE_REACH_RANGE = { min: 100, max: 150, maxDy: 50 };
const SAW_ENGAGE_RANGE = 320;
const SAW_SPINUP_RANGE = 170;

// Basic attacks land within this distance (attackIsElligible); DAGGER's are shorter.
const LIGHT_RANGE = 100;
const DAGGER_RANGE = 85;
// Attacking while moving uses pushAttack, same reach as a jab.
const PUSH_RANGE = 100;
// Swing a little inside the real range so hits don't miss on its edge.
const RANGE_MARGIN = 8;
const CHASE_DEADZONE = 12;
const FLANK_OFFSET = 70;
// How far from a drop the bot will walk.
const LEDGE_MARGIN = 30;
// Rough horizontal reach of the dash abilities, used to avoid dashing off the stage.
const RECOVERY_MOVES = {
    LONGSWORD: [{ dir: 'side', rise: 0, reach: 380 }, { dir: 'up', rise: 120, reach: 150 }],
    DAGGER: [{ dir: 'side', rise: 0, reach: 240 }, { dir: 'up', rise: 210, reach: 40 }],
    LUMBERER: [{ dir: 'up', rise: 50, reach: 140 }, { dir: 'side', rise: -100, reach: 200 }],
    TRAPPER: [{ dir: 'up', rise: 120, reach: 340 }],
    LANDSCAPER: [{ dir: 'side', rise: 120, reach: 290 }],
    LAWNMOWER: [{ dir: 'up', rise: 360, reach: 400 }],
    MALLET: [{ dir: 'up', rise: 170, reach: 170 }],
    SLEDGEHAMMER: [{ dir: 'up', rise: 300, reach: 0 }],
    SLATE: [{ dir: 'up', rise: 50, reach: 180 }],
    SAND: [{ dir: 'up', rise: 70, reach: 0 }, { dir: 'side', rise: 60, reach: 90 }]
};
const RECOVERY_SLACK = { rise: 20, reach: 40, desperateRise: 40 };

const DASH_REACH = {
    LONGSWORD: 300,
    DAGGER: 180,
    LUMBERER: 150
};

function send(scene, bot, type) {
    // Walking is remembered so a slower bot keeps it up between decisions.
    if (type === Commands.LEFT || type === Commands.RIGHT || type === Commands.NONE) {
        bot.botHeldCommand = type;
    }
    executeStateCommand(scene, scene.gameState.players, {
        playerID: bot.id,
        type
    });
}

function isGrounded(player) {
    return player.body.blocked.down || player.body.touching.down || Boolean(player.onRamp);
}

// Every platform as a plain box. The main ground is solid from below too.
function getSurfaces(scene) {
    const { platforms, topPlatforms, ground } = scene.gameState.map;
    return [...platforms.getChildren(), ...topPlatforms.getChildren()]
        .filter(platform => platform.active && platform.body?.enable)
        .map(platform => ({
            left: platform.body.left,
            right: platform.body.right,
            top: platform.body.top,
            solid: platform === ground
        }));
}

// The highest surface under (x, feetY), or null if it's a drop to the blast zone.
function surfaceBelow(surfaces, x, feetY) {
    let best = null;
    for (const surface of surfaces) {
        if (x < surface.left || x > surface.right || surface.top < feetY - 4) continue;
        if (!best || surface.top < best.top) best = surface;
    }
    return best;
}

const PATH = { takeoffMaxSpeed: 40, maxRise: 270, maxGap: 140, edgeMargin: 25, sameLevel: 12, takeoffDeadzone: 14, hopCost: 60, climbMs: 1800, steerDeadzone: 8, doubleJumpRiseSpeed: -60, headroom: 10, wallJumpCost: 150, wallBreakCost: 300 };

function activePlanks(scene) {
    return (scene.planks?.getChildren() ?? []).filter(plank => plank.active && plank.body?.enable && !plank.plankParent);
}

function getPathSurfaces(scene, surfaces) {
    const plankSurfaces = activePlanks(scene)
        .filter(plank => plank.body.width > plank.body.height)
        .map(plank => ({ left: plank.body.left, right: plank.body.right, top: plank.body.top, solid: true, plank }));
    return [...surfaces, ...plankSurfaces];
}

function getWalls(scene) {
    return activePlanks(scene)
        .filter(plank => plank.body.height > plank.body.width)
        .map(plank => ({ left: plank.body.left, right: plank.body.right, top: plank.body.top, bottom: plank.body.bottom, plank }));
}

function canBreakWall(bot, wall) {
    if (wall.plank.owner === bot || wall.plank.unbreakable) return false;
    return bot.name === 'HAMMERMAN' || (wall.plank.health ?? Infinity) <= WALL_BREAK_HEALTH;
}

function walkCost(bot, walls, surface, fromX, toX) {
    const low = Math.min(fromX, toX);
    const high = Math.max(fromX, toX);
    let cost = Math.abs(toX - fromX);
    for (const wall of walls) {
        if (wall.right < low || wall.left > high) continue;
        if (wall.bottom < surface.top - bot.body.height || wall.top > surface.top) continue;
        if (canBreakWall(bot, wall)) {
            cost += PATH.wallBreakCost;
        } else if (surface.top - wall.top <= climbRise(bot)) {
            cost += PATH.wallJumpCost;
        } else {
            return Infinity;
        }
    }
    return cost;
}

function columnBlocked(bot, surfaces, x, from, to) {
    const half = bot.body.width / 2;
    return surfaces.some(surface => surface !== from && surface !== to && surface.solid &&
        surface.left < x + half && surface.right > x - half &&
        surface.top < from.top - PATH.headroom && surface.top > to.top - bot.body.height);
}

function pickTakeoff(bot, surfaces, from, to, candidates, fromX) {
    const valid = candidates
        .filter(x => x >= from.left + PATH.edgeMargin && x <= from.right - PATH.edgeMargin)
        .filter(x => !columnBlocked(bot, surfaces, x, from, to));
    valid.sort((a, b) => Math.abs(a - fromX) - Math.abs(b - fromX));
    return valid[0] ?? null;
}

function surfaceKey(surface) {
    return `${Math.round(surface.left)},${Math.round(surface.right)},${Math.round(surface.top)}`;
}

function climbRise(bot) {
    const jumpScale = bot.jumpScale ?? 1;
    return PATH.maxRise * jumpScale * jumpScale;
}

function clampX(x, min, max) {
    return Math.min(Math.max(x, min), max);
}

function pathStep(bot, surfaces, from, to, fromX) {
    const margin = PATH.edgeMargin;
    const rise = from.top - to.top;
    const gapRight = to.left - from.right;
    const gapLeft = from.left - to.right;
    const gap = Math.max(0, gapRight, gapLeft);
    let towardX;
    if (gapRight > 0) {
        towardX = 1;
    } else if (gapLeft > 0) {
        towardX = -1;
    } else {
        towardX = 0;
    }
    if (rise > PATH.sameLevel || (Math.abs(rise) <= PATH.sameLevel && gap > 0)) {
        if (rise > climbRise(bot) || gap > PATH.maxGap) return null;
        if (gap === 0 && to.solid) {
            const clear = bot.body.width / 2 + margin;
            const x = pickTakeoff(bot, surfaces, from, to, [to.left - clear, to.right + clear], fromX);
            if (x === null) return null;
            return { kind: 'up', x, landX: clampX(x, to.left + margin, to.right - margin), holdX: x };
        }
        if (gap === 0) {
            const low = Math.max(from.left, to.left) + margin;
            const high = Math.min(from.right, to.right) - margin;
            if (low > high) return null;
            const x = pickTakeoff(bot, surfaces, from, to, [clampX(fromX, low, high), low, high, (low + high) / 2], fromX);
            if (x === null) return null;
            return { kind: 'up', x, landX: x };
        }
        let edgeX;
        if (towardX > 0) {
            edgeX = from.right - margin;
        } else {
            edgeX = from.left + margin;
        }
        const x = pickTakeoff(bot, surfaces, from, to, [edgeX], fromX);
        if (x === null) return null;
        return { kind: 'up', x, landX: clampX(x, to.left + margin, to.right - margin) };
    }
    if (rise < -PATH.sameLevel) {
        const exits = [];
        if (to.right > from.right + margin * 2 && gapRight <= PATH.maxGap) {
            exits.push({ kind: 'down', x: from.right + margin, dir: 1, landX: clampX(from.right + margin * 2, to.left + margin, to.right - margin) });
        }
        if (to.left < from.left - margin * 2 && gapLeft <= PATH.maxGap) {
            exits.push({ kind: 'down', x: from.left - margin, dir: -1, landX: clampX(from.left - margin * 2, to.left + margin, to.right - margin) });
        }
        if (!exits.length) return null;
        exits.sort((a, b) => Math.abs(a.x - fromX) - Math.abs(b.x - fromX));
        return exits[0];
    }
    return null;
}

function findPath(bot, surfaces, walls, start, goal, goalX) {
    const goalKey = surfaceKey(goal);
    const best = new Map([[surfaceKey(start), { cost: 0, x: bot.x, surface: start, first: null }]]);
    const open = [best.get(surfaceKey(start))];
    while (open.length) {
        open.sort((a, b) => a.cost - b.cost);
        const node = open.shift();
        if (surfaceKey(node.surface) === goalKey) return node.first;
        for (const next of surfaces) {
            if (next === node.surface) continue;
            const step = pathStep(bot, surfaces, node.surface, next, node.x);
            if (!step) continue;
            let cost = node.cost + walkCost(bot, walls, node.surface, node.x, step.x) + PATH.hopCost;
            if (next === goal) cost += walkCost(bot, walls, next, step.landX, goalX);
            if (!Number.isFinite(cost)) continue;
            const key = surfaceKey(next);
            if (best.has(key) && best.get(key).cost <= cost) continue;
            const entry = { cost, x: step.landX, surface: next, first: node.first ?? { ...step, surface: next } };
            best.set(key, entry);
            open.push(entry);
        }
    }
    return null;
}

function openRange(surfaces, to) {
    let segments = [{ left: to.left, right: to.right }];
    for (const above of surfaces) {
        if (above === to || above.top >= to.top - PATH.sameLevel) continue;
        segments = segments.flatMap(segment => {
            if (above.right <= segment.left || above.left >= segment.right) return [segment];
            const parts = [];
            if (above.left > segment.left) parts.push({ left: segment.left, right: above.left });
            if (above.right < segment.right) parts.push({ left: above.right, right: segment.right });
            return parts;
        });
    }
    segments.sort((a, b) => (b.right - b.left) - (a.right - a.left));
    const widest = segments[0];
    if (!widest || widest.right - widest.left < PATH.edgeMargin * 3) return { left: to.left, right: to.right };
    return widest;
}

function steerTo(scene, bot, x) {
    const dx = x - bot.x;
    if (Math.abs(dx) <= PATH.steerDeadzone) {
        send(scene, bot, Commands.NONE);
        return;
    }
    const dirX = Math.sign(dx);
    bot.lastDir = { x: dirX, y: 0 };
    if (dirX < 0) {
        send(scene, bot, Commands.LEFT);
    } else {
        send(scene, bot, Commands.RIGHT);
    }
}

function followClimb(scene, bot, grounded, now) {
    const climb = bot.botClimb;
    if (!climb) return false;
    const missed = !climb.up && bot.body.bottom > climb.top + PATH.sameLevel;
    if (now > climb.until || missed || (grounded && now - climb.startedAt > 150)) {
        bot.botClimb = null;
        return false;
    }
    if (grounded) return false;
    if (climb.up && !bot.hasDoubleJumped && bot.body.velocity.y > PATH.doubleJumpRiseSpeed &&
        bot.body.bottom > climb.top - PATH.sameLevel) {
        tryDoubleJump(scene, bot);
        return true;
    }
    if (climb.holdX !== undefined && bot.body.bottom > climb.top) {
        steerTo(scene, bot, climb.holdX);
        return true;
    }
    steerTo(scene, bot, clampX(bot.x, climb.left + PATH.edgeMargin, climb.right - PATH.edgeMargin));
    return true;
}

function pathfindToTarget(scene, bot, target, mapSurfaces, grounded, now) {
    const surfaces = getPathSurfaces(scene, mapSurfaces);
    const from = surfaceBelow(surfaces, bot.x, bot.body.bottom);
    const to = surfaceBelow(surfaces, target.x, target.body.bottom);
    if (!from || !to || surfaceKey(from) === surfaceKey(to)) return false;
    const step = findPath(bot, surfaces, getWalls(scene), from, to, target.x);
    if (!step) return false;
    const next = step.surface;
    const landing = openRange(surfaces, next);
    if (handleWallInWay(scene, bot, target, mapSurfaces, grounded, now, step.x)) return true;
    if (step.kind === 'down') {
        bot.botClimb = { up: false, left: landing.left, right: landing.right, top: next.top, startedAt: now, until: now + PATH.climbMs };
        steerTo(scene, bot, step.x + step.dir * PATH.steerDeadzone * 2);
        return true;
    }
    if (Math.abs(step.x - bot.x) > PATH.takeoffDeadzone) {
        walkTo(scene, bot, step.x, surfaces, PATH.takeoffDeadzone);
        return true;
    }
    if (step.holdX !== undefined && Math.abs(bot.body.velocity.x) > PATH.takeoffMaxSpeed) {
        send(scene, bot, Commands.NONE);
        return true;
    }
    if (now - bot.lastJump > 300) {
        bot.lastJump = now;
        bot.botClimb = { up: true, left: landing.left, right: landing.right, top: next.top, holdX: step.holdX, startedAt: now, until: now + PATH.climbMs };
        send(scene, bot, Commands.UP);
    }
    return true;
}

function isOffStage(player, surfaces) {
    return !isGrounded(player) && !surfaceBelow(surfaces, player.x, player.body.bottom);
}

// The real attackIsElligible check aimed along dir, with no side effects.
// Invincibility is ignored so the bot still lines up hits on a respawning target.
function wouldHit(attacker, target, dir, range, hitbox = null) {
    if (target.x === attacker.x && target.y === attacker.y) return false;
    return attackIsElligible(attacker, target, range, {
        direction: dir,
        ignoreCanAttack: true,
        ignoreInvincibility: true,
        silent: true,
        hitbox
    });
}

// Which way to face for a basic attack that lands, or null if none would.
function chooseAttackDir(bot, target, range) {
    const side = Math.sign(target.x - bot.x) || bot.lastDir.x || 1;
    const horizontal = { x: side, y: 0 };
    const up = { x: 0, y: -1 };
    const down = { x: 0, y: 1 };
    const options = [horizontal, up, down];
    return options.find(dir => wouldHit(bot, target, dir, range)) ?? null;
}

const UPPERCUT_BOT = { skipVariants: ['SAND'] };

function uppercutLands(bot, target, range) {
    if (bot.uppercutLocked || UPPERCUT_BOT.skipVariants.includes(bot.variant) || (bot.combo ?? 0) < comboFinisherAt(bot)) return false;
    const side = Math.sign(target.x - bot.x) || bot.lastDir.x || 1;
    const radians = UPPERCUT.aimDegrees * Math.PI / 180;
    const aim = { x: side * Math.cos(radians), y: -Math.sin(radians) };
    return wouldHit(bot, target, aim, range, UPPERCUT.hitbox);
}

function comboRangeDir(bot, target, difficulty) {
    const isDagger = bot.name === 'SWORDMAN' && bot.variant === 'DAGGER';
    let lightRangePart;
    if (isDagger) {
        lightRangePart = DAGGER_RANGE;
    } else {
        lightRangePart = LIGHT_RANGE;
    }
    const range = judgedRange(bot, lightRangePart - RANGE_MARGIN);
    if (difficulty.uppercutCombo && uppercutLands(bot, target, range)) return { x: 0, y: -1 };
    return chooseAttackDir(bot, target, range);
}

function swingCombo(scene, bot, target, attackDir, difficulty, now) {
    if (attackDir.y < 0) bot.facingX = Math.sign(target.x - bot.x) || bot.facingX || 1;
    bot.lastDir = attackDir;
    bot.lastAttack = now;
    send(scene, bot, Commands.NONE);
    handleAttack(scene, bot, target);
    if (bot.combo > 0) {
        bot.botNextAttackAt = now;
        bot.botNextThinkAt = Math.min(bot.botNextThinkAt, bot.nextAttackTime ?? now);
    } else {
        bot.botNextAttackAt = now + difficulty.attackDelayMs;
    }
}

function holdCombo(scene, bot, target, surfaces, difficulty, now) {
    if ((bot.combo ?? 0) === 0 || !target.active || isInvincible(target)) return false;
    const attackDir = comboRangeDir(bot, target, difficulty);
    if (attackDir) {
        const turnsAerial = !isGrounded(bot) && attackDir.y >= 0;
        if (bot.canAttack && now >= bot.nextAttackTime && !turnsAerial) swingCombo(scene, bot, target, attackDir, difficulty, now);
        else send(scene, bot, Commands.NONE);
        return true;
    }
    const side = Math.sign(target.x - bot.x) || bot.lastDir.x || 1;
    if (isGrounded(bot) && Math.abs(target.y - bot.y) < 60) walk(scene, bot, side, surfaces);
    else send(scene, bot, Commands.NONE);
    return true;
}

// Walks toward dirX unless that step would leave nothing to land on.
function walk(scene, bot, dirX, surfaces) {
    const aheadX = bot.x + dirX * LEDGE_MARGIN;
    if (!surfaceBelow(surfaces, aheadX, bot.body.bottom)) {
        send(scene, bot, Commands.NONE);
        return false;
    }
    bot.lastDir = { x: dirX, y: 0 };
    let sendArg;
    if (dirX < 0) {
        sendArg = Commands.LEFT;
    } else {
        sendArg = Commands.RIGHT;
    }
    send(scene, bot, sendArg);
    return true;
}

function walkTo(scene, bot, x, surfaces, deadzone = CHASE_DEADZONE) {
    const dx = x - bot.x;
    if (Math.abs(dx) <= deadzone) {
        send(scene, bot, Commands.NONE);
        return true;
    }
    walk(scene, bot, Math.sign(dx), surfaces);
    return false;
}

function tryDoubleJump(scene, bot) {
    if (bot.hasDoubleJumped) return false;
    bot.lastDir = { x: 0, y: -1 };
    send(scene, bot, Commands.DOUBLE_UP);
    return true;
}

function useDirAbility(scene, bot, target, dirX, exact = false) {
    if (scene.time.now < bot.nextSideAbilityTime) return false;
    bot.lastDir = { x: dirX, y: 0 };
    bot.lastDirAbility = scene.time.now;
    let handleDirAbilityArg;
    if (dirX < 0) {
        handleDirAbilityArg = 'left';
    } else {
        handleDirAbilityArg = 'right';
    }
    let direction = handleDirAbilityArg;
    if (!exact) direction = misinput(bot, direction);
    handleDirAbility(scene, bot, direction, scene.time.now, target);
    return true;
}

// Off-stage: head for the nearest surface, keep the double jump until falling
// near its level, then fall back on a recovery ability.
function recover(scene, bot, target, surfaces) {
    const feet = bot.body.bottom;
    let goal = null;
    let goalScore = Infinity;
    for (const surface of surfaces) {
        let gap;
        if (bot.x < surface.left) {
            gap = surface.left - bot.x;
        } else if (bot.x > surface.right) {
            gap = bot.x - surface.right;
        } else {
            gap = 0;
        }
        const climb = Math.max(0, feet - surface.top);
        let scorePart;
        if (surface.solid) {
            scorePart = 40;
        } else {
            scorePart = 0;
        }
        const score = gap + climb * 1.5 - scorePart;
        if (score < goalScore) {
            goal = { ...surface, gap };
            goalScore = score;
        }
    }
    if (!goal) return;

    // Under a solid stage: get out from under it before jumping.
    let aimX;
    if (goal.gap === 0 && goal.solid) {
        if (bot.x - goal.left < goal.right - bot.x) {
            aimX = goal.left - 50;
        } else {
            aimX = goal.right + 50;
        }
    } else {
        aimX = Math.min(Math.max(bot.x, goal.left + 40), goal.right - 40);
    }
    const dirX = Math.sign(aimX - bot.x) || 1;
    bot.lastDir = { x: dirX, y: 0 };
    let sendArg2;
    if (dirX < 0) {
        sendArg2 = Commands.LEFT;
    } else {
        sendArg2 = Commands.RIGHT;
    }
    send(scene, bot, sendArg2);

    const underSolid = goal.gap === 0 && goal.solid;
    // On a plank off the stage: jump off it first, keeping the double jump.
    if (isGrounded(bot) && !underSolid && scene.time.now - bot.lastJump > 400) {
        bot.lastJump = scene.time.now;
        send(scene, bot, Commands.UP);
        return;
    }
    const falling = bot.body.velocity.y > -60;
    const nearLevel = feet > goal.top - 40;
    if (underSolid || !falling) return;

    if (!bot.hasDoubleJumped && (nearLevel || goal.gap > 250)) {
        tryDoubleJump(scene, bot);
        return;
    }
    const needsLift = feet > goal.top + 20 || goal.gap > 250;
    if (bot.hasDoubleJumped && needsLift && bot.body.velocity.y > 40 && canExtraJump(bot)) {
        tryExtraJump(scene, bot, target);
        return;
    }
    const moveLeft = bot.hasDoubleJumped && recoveryMoveLeft(scene, bot);
    if (moveLeft && tryRecoveryAbility(scene, bot, target, goal, feet - goal.top, dirX)) return;
    if (bot.hasDoubleJumped && needsLift && bot.body.velocity.y > 40 && !bot.airDodgeUsed && !moveLeft &&
        bot.body.velocity.x * dirX >= -10) {
        bot.botWantsBlock = true;
        return;
    }
    if (!nearLevel || goal.gap < 20) return;

    const recoveryTowardStage = Math.sign(aimX - bot.x);
    if (bot.variant === 'ANGLER' && goal.gap < 550 && feet - goal.top < 250) {
        useDirAbility(scene, bot, target, recoveryTowardStage, true);
    } else if (bot.hasDoubleJumped && DASH_REACH[bot.variant] && !RECOVERY_MOVES[bot.variant]) {
        useDirAbility(scene, bot, target, recoveryTowardStage, true);
    }
}

function recoveryPlan(scene, bot) {
    if (bot.botRecoveryPlan) return bot.botRecoveryPlan;
    const odds = getDifficulty(bot).recovery;
    let error = 0;
    if (Math.random() < odds.misjudgeChance) error = odds.misjudgePx * (0.5 + Math.random() * 0.5);
    let readyAt = scene.time.now;
    if (Math.random() < odds.delayChance) readyAt += odds.delayMs * (0.5 + Math.random() * 0.5);
    bot.botRecoveryPlan = { forgot: Math.random() < odds.forgetChance, error, readyAt, tried: [] };
    return bot.botRecoveryPlan;
}

function availableRecoveryMoves(scene, bot) {
    const moves = RECOVERY_MOVES[bot.variant];
    if (!moves || scene.time.now < bot.nextSideAbilityTime) return [];
    const plan = recoveryPlan(scene, bot);
    if (plan.forgot) return [];
    return moves.filter(move => !plan.tried.includes(move.dir));
}

function recoveryMoveLeft(scene, bot) {
    return availableRecoveryMoves(scene, bot).length > 0;
}

function tryRecoveryAbility(scene, bot, target, goal, below, dirX) {
    const now = scene.time.now;
    const plan = recoveryPlan(scene, bot);
    if (now < plan.readyAt || bot.body.velocity.y < 0) return true;
    const moves = availableRecoveryMoves(scene, bot);
    const judged = move => move.rise + plan.error;
    const fits = move => judged(move) + RECOVERY_SLACK.rise >= below && move.reach + RECOVERY_SLACK.reach >= goal.gap;
    let move = moves.find(fits);
    if (!move) {
        const best = moves.reduce((top, next) => {
            if (!top || judged(next) > judged(top)) return next;
            return top;
        }, null);
        if (!best || below < judged(best) - RECOVERY_SLACK.desperateRise) return false;
        move = best;
    }
    const cooldownBefore = bot.nextSideAbilityTime;
    plan.tried.push(move.dir);
    bot.facingX = dirX;
    if (move.dir === 'up') {
        bot.lastDir = { x: 0, y: -1 };
        bot.lastDirAbility = now;
        handleDirAbility(scene, bot, 'up', now, target, true);
    } else {
        useDirAbility(scene, bot, target, dirX, true);
    }
    return bot.nextSideAbilityTime !== cooldownBefore || bot.isUsingSideAbility;
}

const EDGE_FLING_MAX_MS = 2600;

function carryGrabTowardEdge(scene, bot, target, surfaces, stageCenter, now) {
    const grab = bot.activeGrab;
    if (grab.spin) {
        send(scene, bot, Commands.NONE);
        return;
    }
    if (bot.botGrab !== grab) {
        bot.botGrab = grab;
        bot.botGrabAt = now;
    }
    let outward;
    if (target.x < stageCenter) {
        outward = -1;
    } else {
        outward = 1;
    }
    const timeout = now - bot.botGrabAt > EDGE_FLING_MAX_MS;
    if (!timeout && walk(scene, bot, bot.activeGrab?.direction || outward, surfaces)) return;
    bot.lastDir = { x: outward, y: 0 };
    handleAttack(scene, bot, target);
    send(scene, bot, Commands.NONE);
}

function tryThrowHarpoon(scene, bot, target, dx, dy, side, targetOffStage, difficulty, now) {
    if (bot.variant !== 'TRAPPER' || bot.isAttacking || now < (bot.nextHarpoonThrowTime ?? 0)) return;
    const adx = Math.abs(dx);
    if (adx < HARPOON_THROW.minDx || adx > HARPOON_THROW.maxDx || Math.abs(dy) > HARPOON_THROW.maxDy) return;
    let reserve;
    if (targetOffStage) {
        reserve = 0;
    } else {
        reserve = HARPOON_THROW.reserve;
    }
    if (harpoonsLeft(bot) <= reserve || hesitates(bot, difficulty, now)) return;
    bot.lastDir = { x: side, y: 0 };
    handleNeutralAbility(scene, bot, target);
}

function tryVault(scene, bot, target, dx, dy, grounded, difficulty, now) {
    if (bot.variant !== 'HOOKER' || !grounded || bot.vault || bot.spike) return false;
    if (dy > -VAULT_TRIGGER.minRise || Math.abs(dx) > VAULT_TRIGGER.maxDx) return false;
    if (hesitates(bot, difficulty, now)) return false;
    bot.lastDir = { x: Math.sign(dx) || 1, y: 0 };
    send(scene, bot, Commands.NONE);
    handleNeutralAbility(scene, bot, target);
    return true;
}

// The target is off-stage: wait at the ledge nearest to them and hit them as they come back.
function edgeguard(scene, bot, target, surfaces, stageCenter) {
    let ledgeX = null;
    let best = Infinity;
    for (const surface of surfaces) {
        for (const edge of [surface.left + LEDGE_MARGIN + 5, surface.right - LEDGE_MARGIN - 5]) {
            const distance = Math.hypot(edge - target.x, surface.top - target.y);
            if (distance < best) {
                best = distance;
                ledgeX = edge;
            }
        }
    }
    if (ledgeX === null) return false;
    walkTo(scene, bot, ledgeX, surfaces, 15);
    if (Math.abs(target.x - bot.x) > 20) {
        bot.lastDir = { x: Math.sign(target.x - bot.x), y: 0 };
    }
    return true;
}

const EDGE_COMBO = {
    edgeRange: 200,
    lightAttackReach: { x: 135, up: 100, down: 20 },
    spikeReach: { x: 150, up: 40, down: 110 },
    jumpDelayMs: 60,
    maxMs: 1300,
    landedGraceMs: 200,
    spikeSettleMs: 450,
    retryMs: 2500,
    chance: 0.8,
    noComboVariants: ['SLEDGEHAMMER', 'DEMOLITIONIST', 'LAWNMOWER', 'CHAINSAW']
};

const HUNT = {
    reach: { x: 450, up: 150, down: 350 },
    maxMs: 1800,
    maxDepth: 160,
    retryMs: 2000,
    chance: 0.85,
    downAbilityReach: { x: 90, down: 300, minDown: 30 },
    skipVariants: ['CHAINSAW', 'LAWNMOWER']
};

function canHunt(bot) {
    return bot.name !== 'GUNMAN' && !HUNT.skipVariants.includes(bot.variant);
}

function tryStartHunt(bot, target, now) {
    if (now < (bot.nextHuntAt ?? 0) || bot.hasDoubleJumped || isInvincible(target) || target.eliminated) return false;
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    if (Math.abs(dx) > HUNT.reach.x || dy < -HUNT.reach.up || dy > HUNT.reach.down) return false;
    bot.nextHuntAt = now + HUNT.retryMs;
    if (Math.random() > HUNT.chance) return false;
    const side = Math.sign(dx) || 1;
    bot.edgeCombo = { target, side, startedAt: now, jumped: false, spikedAt: 0, hunt: true };
    return true;
}

function huntTooDeep(scene, bot) {
    const top = scene.gameState.map.ground?.body?.top;
    return Number.isFinite(top) && bot.y > top + HUNT.maxDepth;
}

function tryHuntDownAbility(scene, bot, target, dx, dy, now) {
    const reach = HUNT.downAbilityReach;
    if (!hasDownAbility(bot) || now < bot.nextSideAbilityTime || now - bot.lastDirAbility <= 500) return false;
    if (Math.abs(dx) > reach.x || dy < reach.minDown || dy > reach.down) return false;
    bot.facingX = Math.sign(dx) || bot.facingX || 1;
    bot.lastDirAbility = now;
    handleDirAbility(scene, bot, 'down', now, target, true);
    return true;
}

function canEdgeCombo(bot) {
    return bot.name !== 'GUNMAN' && !EDGE_COMBO.noComboVariants.includes(bot.variant);
}

function edgeComboSetup(bot, target, surfaces, side) {
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const reach = EDGE_COMBO.lightAttackReach;
    if (Math.abs(dx) > reach.x || dy < -reach.up || dy > reach.down) return false;
    const surface = surfaceBelow(surfaces, target.x, target.body.bottom);
    if (!surface) return false;
    let edgeX;
    if (side > 0) {
        edgeX = surface.right;
    } else {
        edgeX = surface.left;
    }
    const toEdge = (edgeX - target.x) * side;
    if (toEdge < 0 || toEdge > EDGE_COMBO.edgeRange) return false;
    return !surfaceBelow(surfaces, edgeX + side * 40, surface.top);
}

function tryStartEdgeCombo(scene, bot, target, surfaces, side, now) {
    if (now < (bot.nextEdgeComboAt ?? 0) || !edgeComboSetup(bot, target, surfaces, side)) return false;
    bot.nextEdgeComboAt = now + EDGE_COMBO.retryMs;
    if (Math.random() > EDGE_COMBO.chance) return false;
    bot.lastDir = { x: side, y: 0 };
    bot.facingX = side;
    send(scene, bot, Commands.NONE);
    handleUpLightAttack(scene, bot, target);
    if (target.lastHitAt !== now) return true;
    bot.edgeCombo = { target, side, startedAt: now, jumped: false, spikedAt: 0 };
    return true;
}

function runEdgeCombo(scene, bot, surfaces, now) {
    const combo = bot.edgeCombo;
    const target = combo.target;
    const elapsed = now - combo.startedAt;
    const stop = () => { bot.edgeCombo = null; return false; };
    let maxMs = EDGE_COMBO.maxMs;
    if (combo.hunt) maxMs = HUNT.maxMs;
    if (!target.active || target.eliminated || bot.hitstun || bot.freeze || elapsed > maxMs) return stop();
    if (combo.hunt && (huntTooDeep(scene, bot) || !isOffStage(target, surfaces))) return stop();
    if (combo.spikedAt) {
        if (now - combo.spikedAt > EDGE_COMBO.spikeSettleMs) return stop();
        send(scene, bot, Commands.NONE);
        return true;
    }
    if (elapsed > EDGE_COMBO.landedGraceMs && isGrounded(target)) return stop();
    if (isOffStage(bot, surfaces) && bot.hasDoubleJumped && bot.body.velocity.y > 0 && bot.y > target.y + 40) return stop();

    const aim = predictTarget(target, SPIKE.windupMs);
    const dx = aim.x - bot.x;
    const dy = aim.y - bot.y;
    if (Math.abs(dx) > 20) {
        let sendArg3;
        if (dx < 0) {
            sendArg3 = Commands.LEFT;
        } else {
            sendArg3 = Commands.RIGHT;
        }
        send(scene, bot, sendArg3);
    }
    else send(scene, bot, Commands.NONE);

    const grounded = isGrounded(bot);
    if (grounded && !combo.jumped && elapsed >= EDGE_COMBO.jumpDelayMs) {
        combo.jumped = true;
        bot.lastJump = now;
        send(scene, bot, Commands.UP);
        return true;
    }
    if (!grounded && bot.body.velocity.y > -60 && bot.y > target.y - 30) tryDoubleJump(scene, bot);

    if (combo.hunt && !grounded && tryHuntDownAbility(scene, bot, target, dx, dy, now)) {
        combo.spikedAt = now;
        return true;
    }
    const reach = EDGE_COMBO.spikeReach;
    const inReach = Math.abs(dx) <= reach.x && dy >= -reach.up && dy <= reach.down;
    if (!grounded && inReach && bot.canAttack && now >= bot.nextAttackTime && !isInvincible(target)) {
        bot.facingX = Math.sign(dx) || combo.side;
        bot.lastDir = { x: 0, y: 1 };
        handleAttack(scene, bot, target);
        combo.spikedAt = now;
    }
    return true;
}

export function runBotAI(scene, bot, target, fiveframecount) {
    //let the ai make the ai 🔥
    bot.horizontalMovementActive = false;
    const now = scene.time.now;
    const ground = scene.gameState.map.ground;
    let stageCenter;
    if (scene.gameState.map.infinite) {
        stageCenter = target.x;
    } else {
        stageCenter = ground.x;
    }
    const surfaces = getSurfaces(scene);
    const grounded = isGrounded(bot);
    if (grounded) bot.botRecoveryPlan = null;
    if (grounded) bot.hasDoubleJumped = false;

    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const distance = Math.hypot(dx, dy);
    const side = Math.sign(dx) || 1;
    const targetHittable = target.active && !isInvincible(target);
    const targetOffStage = isOffStage(target, surfaces);
    const difficulty = getDifficulty(bot);
    rollRangeError(bot, difficulty, now);
    // ======================
    // DISABLED STATES
    // ======================

    if (!bot.hitstun && !bot.freeze && !bot.hasHitSideAbility &&
        bot.isUsingSideAbility && fiveframecount === 5) {
        handleDirAbilityAttack(scene, bot, target);
    }

    // CROWBARMAN's grab: fling them toward the closer side of the stage right away.
    if (bot.activeGrab) {
        if (difficulty.edgeFling) {
            carryGrabTowardEdge(scene, bot, target, surfaces, stageCenter, now);
            return;
        }
        let xValue;
        if (target.x < stageCenter) {
            xValue = -1;
        } else {
            xValue = 1;
        }
        bot.lastDir = { x: xValue, y: 0 };
        handleAttack(scene, bot, target);
        send(scene, bot, Commands.NONE);
        return;
    }

    if (bot.bracing) {
        holdBrace(scene, bot, target, distance, now);
        return;
    }

    updateBotBlock(scene, bot, target, distance, difficulty, now);
    if (bot.hitstun && target.name === 'GUNMAN' && target.gunmanMiniActive) bot.botMiniHitAt = now;
    if (isUniversalBusy(bot)) {
        if (bot.ledge && !bot.ledge.climbing && now >= (bot.botLedgeClimbAt ?? 0)) ledgeClimb(scene, bot);
        return;
    }

    if (bot.hitstun || bot.freeze || bot.isUsingSideAbility) {
        send(scene, bot, Commands.NONE);
        return;
    }

    if (bot.isPlunging) {
        steerSlide(scene, bot, target, surfaces);
        return;
    }

    if (bot.vault && bot.vault.phase !== 'return') {
        send(scene, bot, Commands.NONE);
        return;
    }

    if (bot.quickslamJumpTarget && now < bot.quickslamJumpUntil &&
        now >= bot.quickslamJumpUntil - QUICKSLAM_JUMP_WINDOW + QUICKSLAM_FOLLOW_DELAY &&
        tryQuickslamJump(scene, bot, now)) {
        return;
    }

    if (bot.plankModeReturnAt && now >= bot.plankModeReturnAt &&
        !bot.airPlankSequence && !bot.chainsawMode) {
        toggleChainsawMode(scene, bot);
        bot.plankModeReturnAt = 0;
    }

    const isChainsawAxeman =
        bot.name === 'AXEMAN' && bot.variant === 'CHAINSAW';
    if (isChainsawAxeman) {
        if (grounded) {
            bot.airPlankUsed = false;
        } else if (!bot.airPlankUsed && !bot.airPlankSequence && !bot.hitstun && !bot.freeze &&
            bot.woodCount >= PLANK_WOOD_COST && bot.body.velocity.y > 50 &&
            ((isOffStage(bot, surfaces) && bot.hasDoubleJumped) || bot.airTime > 1850)) {
            // CLUTCH: one plank right under his feet, paid for with the reserve.
            if (bot.chainsawMode) toggleChainsawMode(scene, bot);
            if (!bot.chainsawMode) {
                bot.airPlankUsed = true;
                bot.airPlankSequence = true;
                placeBotPlank(scene, bot, target, bot.x, bot.y + 70, { x: 0, y: 1 });
                finishAirPlankSequence(scene, bot);
            }
        }
    }

    if (bot.airPlankSequence) {
        send(scene, bot, Commands.NONE);
        return;
    }

    if (bot.edgeCombo && runEdgeCombo(scene, bot, surfaces, now)) return;

    // ======================
    // RECOVERY
    // ======================

    // Standing on a plank with no stage under it (CHAINSAW's clutch) counts too.
    const onPlankOffStage = grounded && !surfaceBelow(surfaces, bot.x, bot.body.bottom);
    if (difficulty.pathfind && isOffStage(bot, surfaces) && followClimb(scene, bot, grounded, now)) return;
    if (isOffStage(bot, surfaces) || onPlankOffStage) {
        if (difficulty.ledge && tryLedgeGrab(scene, bot, target)) {
            bot.botLedgeClimbAt = now + 100 + Math.random() * 500;
            return;
        }
        recover(scene, bot, target, surfaces);
        return;
    }

    if (dodgeMinigun(scene, bot, target, surfaces, grounded, difficulty, now)) return;
    if (bot.variant === 'DEMOLITIONIST' &&
        planSuperPry(scene, bot, target, surfaces, grounded, distance, targetOffStage, now, difficulty.superPry)) return;

    // Lower difficulties react slower: between decisions they keep walking
    // the way they were.
    if (now < (bot.botNextThinkAt ?? 0)) {
        send(scene, bot, bot.botHeldCommand ?? Commands.NONE);
        return;
    }
    bot.botNextThinkAt = now + difficulty.thinkMs;

    const basicComboer = bot.name !== 'GUNMAN' && bot.name !== 'HAMMERMAN' && !isChainsawAxeman;
    if (basicComboer && holdCombo(scene, bot, target, surfaces, difficulty, now)) return;

    if (noticesCounterBlock(bot, target, difficulty, now)) {
        keepAwayFromCounter(scene, bot, target, side, distance, surfaces);
        return;
    }

    // ======================
    // DOWNSLAM (only over the stage)
    // ======================

    if (difficulty.downslam && !grounded && bot.airTime >= 1000 && dy > 0 && distance <= 125 &&
        targetHittable && now >= (bot.nextDownslamTime || 0)) {
        bot.nextDownslamTime = now + 1000;
        send(scene, bot, Commands.DOWNSLAM);
        return;
    }

    if (difficulty.smack && grounded && !isGrounded(target) && targetHittable &&
        canSmackDown(scene, bot, target) && smackInRange(bot, target) && !hesitates(bot, difficulty, now)) {
        smackDown(scene, bot, target);
        return;
    }

    // Back off from a dir ability that's already coming at us.
    const abilityComing = (target.isUsingSideAbility && distance < 200) || grabComingAt(bot, target, distance) ||
        sledgeSwingComing(bot, target, distance, now, difficulty.sledgeFleeMargin);
    if (difficulty.dodgeAbilities && abilityComing && !targetOffStage) {
        if (!walk(scene, bot, -side, surfaces) && grounded &&
            now - bot.lastJump > 500) {
            bot.lastJump = now;
            send(scene, bot, Commands.UP);
        }
        return;
    }

    const comboFirst = difficulty.comboFirst && basicComboer && targetHittable && !targetOffStage;
    const openingCombo = comboFirst && distance < COMBO_FIRST.approachRange;
    if (targetHittable && !targetOffStage && !openingCombo &&
        tryExtraAbility(scene, bot, target, surfaces, dx, dy, distance, side, grounded, difficulty, now)) {
        return;
    }

    if (bot.name === 'SCYTHEMAN' && bot.variant === 'LAWNMOWER' &&
        runLawnmowerBot(scene, bot, target, surfaces, grounded, difficulty, now)) {
        return;
    }

    if (bot.name === "GUNMAN") {
        if (!bot.gunmanAbilityActive) bot.botPowerShot = null;
        if (bot.botPowerShot && !bot.gunmanMiniActive) {
            aimPowerShot(scene, bot, target, surfaces, grounded, now);
            return;
        }
        if (!bot.gunmanMiniActive && landAndBait(scene, bot, target, surfaces, grounded, now)) return;
        const horizontalLane = Math.abs(dy + 10) <= target.body.height / 2 + 1;
        const verticalLane = Math.abs(dx) <= target.body.width / 2 + 1;
        const canShootHorizontally = horizontalLane && Math.abs(dx) > 50;
        const canShootVertically = verticalLane && (dy <= -35 || dy >= 15) &&
            (!bot.gunmanAbilityActive || bot.gunmanMiniActive);
        const recoilDirection = recoilBlastDirection(dx, dy);
        const smackRange = Math.abs(dx) <= GUN_SMACK_BOT.range && Math.abs(dy) < GUN_SMACK_BOT.laneHalf;
        const smackReady = now >= (bot.nextGunSmackTime ?? 0) && !bot.gunSmacking;
        if (targetHittable && smackRange && smackReady && !bot.gunmanAbilityActive &&
            wantsGunSmackCounter(bot, target, difficulty, now)) {
            faceToward(bot, Math.sign(dx) || 1);
            send(scene, bot, Commands.NONE);
            handleNeutralAbility(scene, bot, target);
            return;
        }

        const sinceSmack = now - (bot.gunSmackLandedAt ?? -Infinity);
        const followUpMs = difficulty.gunCounter?.followUpMs;
        const followingUp = followUpMs !== undefined && sinceSmack >= followUpMs &&
            sinceSmack <= followUpMs + GUN_SMACK_BOT.followUpWindowMs;
        if (targetHittable && recoilDirection && !bot.gunmanAbilityActive && !bot.gunSmacking &&
            now >= bot.nextSideAbilityTime && (followingUp || !hesitates(bot, difficulty, now))) {
            if (followingUp) bot.gunSmackLandedAt = null;
            startBotPowerShot(scene, bot, target, recoilDirection, difficulty, now);
            if (bot.botPowerShot) {
                send(scene, bot, Commands.NONE);
                return;
            }
        }

        if (canShootHorizontally || canShootVertically) {
            if (canShootHorizontally) {
                bot.lastDir = { x: Math.sign(dx), y: 0 };
            } else {
                bot.lastDir = { x: 0, y: Math.sign(dy) };
            }

            if (targetHittable && now >= bot.nextAttackTime && bot.canAttack &&
                now >= (bot.botNextAttackAt ?? 0) && !hesitates(bot, difficulty, now)) {
                bot.botNextAttackAt = now + difficulty.attackDelayMs;
                handleAttack(scene, bot, target);
            }
            send(scene, bot, Commands.NONE);
            return;
        }

        // Too close to shoot: step back to get a clean line.
        if (horizontalLane && Math.abs(dx) <= 50) {
            if (!walk(scene, bot, -side, surfaces)) bot.lastDir = { x: side, y: 0 };
            return;
        }
    }

    if (isChainsawAxeman && !bot.airPlankSequence &&
        now >= (bot.plankModeReturnAt || 0)) {
        const targetDistance = distance;

        bot.nextWoodGatherTime ??= now + 1500 + Math.random() * 1500;
        bot.nextPlankTime ??= now + 2500 + Math.random() * 2000;
        // Farming needs a running saw, and the saw won't start for 5s after an explosion.
        const sawReady = now >= (bot.chainsawCooldownUntil ?? 0);

        if (bot.chainsawGathering) {
            if (targetDistance <= 230 || bot.woodCount >= MAX_CHAINSAW_WOOD || !grounded || !sawReady) {
                bot.chainsawGathering = false;
                bot.nextWoodGatherTime = now + 2500 + Math.random() * 2500;
                bot.lastDir = { x: side, y: 0 };
                if (bot.chainsawActive) handleAttack(scene, bot, target);
            } else {
                if (!bot.chainsawMode) toggleChainsawMode(scene, bot);
                bot.lastDir = { x: 0, y: 1 };
                if (!bot.chainsawActive &&
                    now >= (bot.chainsawCooldownUntil ?? 0)) {
                    handleAttack(scene, bot, target);
                }
                send(scene, bot, Commands.NONE);
                return;
            }
        }

        if (grounded && sawReady && targetDistance > 230 && bot.woodCount < MAX_CHAINSAW_WOOD &&
            now >= bot.nextWoodGatherTime) {
            bot.chainsawGathering = true;
            if (!bot.chainsawMode) toggleChainsawMode(scene, bot);
            bot.lastDir = { x: 0, y: 1 };
            if (!bot.chainsawActive &&
                now >= (bot.chainsawCooldownUntil ?? 0)) {
                handleAttack(scene, bot, target);
            }
            send(scene, bot, Commands.NONE);
            return;
        }

        // Wall them off: on a timer from range, or right away while the saw is
        // cooling down and they're coming in close. A close wall goes halfway
        // between them so it actually lands in their way.
        const wallOff = !sawReady && targetDistance < 200 && targetDistance > 90 &&
            now >= (bot.nextCooldownWallTime ?? 0);
        const wantsWall = bot.woodCount >= WALL_WOOD_NEEDED &&
            ((targetDistance >= 200 && now >= bot.nextPlankTime) || wallOff);
        if (wantsWall && bot.chainsawMode) toggleChainsawMode(scene, bot);
        if (wantsWall && !bot.chainsawMode) {
            if (wallOff) bot.nextCooldownWallTime = now + 1800;
            const direction = { x: side, y: 0 };
            let wallGap;
            if (wallOff) {
                wallGap = Phaser.Math.Clamp(Math.abs(dx) / 2, 45, 100);
            } else {
                wallGap = 200;
            }
            placeBotPlank(
                scene,
                bot,
                target,
                bot.x + direction.x * wallGap,
                bot.y - 50,
                direction
            );
            bot.plankModeReturnAt = now + 350;
            bot.nextPlankTime = now + 3500 + Math.random() * 2500;
            send(scene, bot, Commands.NONE);
            return;
        }

        if (targetHittable && targetDistance <= SAW_ENGAGE_RANGE &&
            fightWithSaw(scene, bot, target, surfaces, grounded)) {
            return;
        }
    }

    // ======================
    // ATTACK
    // ======================

    const usesBasicCombo = bot.name !== "GUNMAN" && !isChainsawAxeman;
    const readyToAttack = bot.canAttack && now >= bot.nextAttackTime &&
        now >= (bot.botNextAttackAt ?? 0);
    if (bot.variant === 'DEMOLITIONIST' && targetHittable &&
        planTapePunch(scene, bot, target, side, dx, dy, readyToAttack, difficulty, now)) {
        return;
    }
    if (difficulty.edgeCombo && canEdgeCombo(bot) && targetHittable && readyToAttack && grounded &&
        isGrounded(target) && !targetOffStage && tryStartEdgeCombo(scene, bot, target, surfaces, side, now)) {
        return;
    }
    let hammerSwing;
    if (bot.name === 'HAMMERMAN') {
        hammerSwing = HAMMER_SWINGS[bot.variant];
    } else {
        hammerSwing = null;
    }
    if (hammerSwing && targetHittable &&
        planHammerSwing(scene, bot, target, surfaces, hammerSwing, readyToAttack, difficulty, now)) {
        return;
    }
    if (!hammerSwing && usesBasicCombo && targetHittable && readyToAttack) {
        const attackDir = comboRangeDir(bot, target, difficulty);
        if (attackDir && !hesitates(bot, difficulty, now)) {
            swingCombo(scene, bot, target, attackDir, difficulty, now);
            return;
        }

        // Running in from just outside combo range: the moving attack reaches further.
        const runningIn = Math.sign(bot.body.velocity.x) === side &&
            Math.abs(bot.body.velocity.x) > 40;
        if (bot.combo === 0 && runningIn && !openingCombo && Math.abs(dy) < 60 &&
            wouldHit(bot, target, { x: side, y: 0 }, PUSH_RANGE - RANGE_MARGIN) &&
            !hesitates(bot, difficulty, now)) {
            bot.lastAttack = now;
            bot.botNextAttackAt = now + difficulty.attackDelayMs;
            if (walk(scene, bot, side, surfaces)) {
                handleAttack(scene, bot, target);
                return;
            }
        }
    }

    if (tryMalletSafeHeal(scene, bot, target, distance, side, grounded, difficulty, now)) return;
    if (tryPlaceWall(scene, bot, target, surfaces, dx, dy, grounded, targetOffStage, difficulty, now)) return;
    if (targetHittable) tryThrowHarpoon(scene, bot, target, dx, dy, side, targetOffStage, difficulty, now);

    // ======================
    // EDGEGUARD
    // ======================

    if (targetOffStage && difficulty.offstageHunt && canHunt(bot) && targetHittable &&
        tryStartHunt(bot, target, now) && runEdgeCombo(scene, bot, surfaces, now)) {
        return;
    }
    if (targetOffStage && usesBasicCombo && difficulty.edgeguard) {
        edgeguard(scene, bot, target, surfaces, stageCenter);
        return;
    }

    // ======================
    // CHARACTER ABILITIES
    // ======================

    if (targetHittable && !targetOffStage && !openingCombo && now >= bot.nextSideAbilityTime &&
        now - bot.lastDirAbility > 500 && abilityFits(bot, dx, dy, grounded) &&
        !hesitates(bot, difficulty, now)) {
        // Don't dash off the end of the stage.
        const reach = DASH_REACH[bot.variant] ?? 0;
        const groundSlide = bot.name === 'ROCKMAN' && bot.variant === 'SLATE' && grounded;
        const runwayClear = !groundSlide || groundSlideRunwayClear(bot, surfaces, side);
        if (runwayClear && (!reach || surfaceBelow(surfaces, bot.x + side * reach, bot.body.bottom))) {
            useDirAbility(scene, bot, target, side);
            send(scene, bot, Commands.NONE);
            return;
        }
    }

    // ======================
    // MOVEMENT
    // ======================

    if (difficulty.pathfind) {
        if (followClimb(scene, bot, grounded, now)) return;
        if (grounded && !targetOffStage && pathfindToTarget(scene, bot, target, surfaces, grounded, now)) return;
    }

    if (handleWallInWay(scene, bot, target, surfaces, grounded, now)) return;

    // Target above: jump, and save the double jump for the top of the first one.
    if (dy < -90 && Math.abs(dx) < 300) {
        if (tryVault(scene, bot, target, dx, dy, grounded, difficulty, now)) return;
        if (grounded && now - bot.lastJump > 400) {
            bot.lastJump = now;
            send(scene, bot, Commands.UP);
        } else if (!grounded && bot.body.velocity.y > -80 && dy < -60) {
            tryDoubleJump(scene, bot);
        }
    }

    // Target below while on a platform: walk off its nearer edge (the top
    // platforms can't be dropped through).
    const platform = bot.currentPlatform;
    if (dy > 80 && grounded && platform && platform !== ground &&
        Math.abs(dx) < platform.body.width / 2) {
        const toLeft = bot.x - platform.body.left;
        const toRight = platform.body.right - bot.x;
        const leftOpen = surfaceBelow(surfaces, platform.body.left - LEDGE_MARGIN, bot.body.bottom + 1);
        let exitDir;
        if ((toLeft < toRight && leftOpen) || !surfaceBelow(surfaces, platform.body.right + LEDGE_MARGIN, bot.body.bottom + 1)) {
            exitDir = -1;
        } else {
            exitDir = 1;
        }
        bot.lastDir = { x: exitDir, y: 0 };
        let sendArg4;
        if (exitDir < 0) {
            sendArg4 = Commands.LEFT;
        } else {
            sendArg4 = Commands.RIGHT;
        }
        send(scene, bot, sendArg4);
        return;
    }

    let flankOffset;
    if (hammerSwing) {
        flankOffset = hammerSwing.range - HAMMER_SPACING_MARGIN;
    } else {
        flankOffset = FLANK_OFFSET;
    }
    if (walkTo(scene, bot, flankX(bot, target, stageCenter, surfaces, flankOffset), surfaces)) {
        bot.lastDir = { x: side, y: 0 };
    }
}

function flankX(bot, target, stageCenter, surfaces, offset = FLANK_OFFSET) {
    const onSide = Math.sign(bot.x - target.x) || Math.sign(stageCenter - target.x) || 1;
    const feet = Math.max(bot.body.bottom, target.body.bottom);
    for (const flank of [onSide, -onSide]) {
        const x = target.x + flank * offset;
        if (surfaceBelow(surfaces, x, feet - 4)) return x;
    }
    return target.x + onSide * offset;
}

// The tape reaches far, so DEMOLITIONIST punches as soon as it can reach the target.
function planTapePunch(scene, bot, target, side, dx, dy, readyToAttack, difficulty, now) {
    if (isTapeBusy(bot)) {
        send(scene, bot, Commands.NONE);
        return true;
    }
    const adx = Math.abs(dx);
    if (!readyToAttack || Math.abs(dy) > 50 || adx > judgedRange(bot, TAPE_REACH)) return false;
    if (hesitates(bot, difficulty, now)) return false;
    bot.lastDir = { x: side, y: 0 };
    bot.lastAttack = now;
    bot.botNextAttackAt = now + difficulty.attackDelayMs;
    send(scene, bot, Commands.NONE);
    handleAttack(scene, bot, target);
    return true;
}

const PRY = {
    startDistance: 450,
    abortDistance: 220,
    maxWalk: 700,
    standSlop: 12,
    slamSlop: 30,
    barStand: 55,
    steerSlop: 10,
    plantWaitMs: 600,
    giveUpMs: 9000,
    retryMs: 8000,
    edgeMargin: 45,
    minPlatformHeight: 200,
    coverHeight: 300,
    missMin: 25,
    missMax: 45
};

function endSuperPry(bot, now) {
    bot.botPry = null;
    bot.botNextPryAt = now + PRY.retryMs;
}

function prySpotCovered(surfaces, corner, groundY) {
    const own = corner.pryable.platform.body;
    return surfaces.some(surface => {
        if (surface.left === own.left && surface.top === own.top) return false;
        const overlaps = surface.left <= corner.x + PRY.barStand && surface.right >= corner.x - PRY.barStand;
        return overlaps && surface.top < groundY - PRY.standSlop && surface.top > groundY - PRY.coverHeight;
    });
}

function pickPrySpot(bot, surfaces) {
    let best = null;
    for (const corner of pryCornersAt(bot.scene, bot.body.bottom)) {
        if (bot.body.bottom - corner.pryable.platform.body.top < PRY.minPlatformHeight) continue;
        if (prySpotCovered(surfaces, corner, bot.body.bottom)) continue;
        const surface = surfaceBelow(surfaces, corner.x, bot.body.bottom);
        if (!surface) continue;
        const x = Phaser.Math.Clamp(corner.x, surface.left + PRY.edgeMargin, surface.right - PRY.edgeMargin);
        const walk = Math.abs(x - bot.x);
        if (walk <= PRY.maxWalk && (!best || walk < best.walk)) best = { x, walk };
    }
    return best;
}

// SUPER PRY takes three downslams in the open, so DEMOLITIONIST only goes for
// it while the target is far away or off the stage: walk to a platform's
// bottom corner, plant the crowbar there, then jump and downslam onto it.
function pryDelay(skill) {
    return Math.random() * skill.delayMs;
}

function pryMissOffset(skill) {
    if (Math.random() >= skill.missChance) return 0;
    let side;
    if (Math.random() < 0.5) {
        side = -1;
    } else {
        side = 1;
    }
    return side * Phaser.Math.Between(PRY.missMin, PRY.missMax);
}

function planSuperPry(scene, bot, target, surfaces, grounded, distance, targetOffStage, now, skill) {
    const pry = superPryState(bot);
    if (!pry) return false;
    const safe = targetOffStage || distance >= PRY.abortDistance;
    let plan = bot.botPry;

    if (!plan) {
        if (!grounded || now < (bot.botNextPryAt ?? 0)) return false;
        if (!targetOffStage && distance < PRY.startDistance) return false;
        if (pry.planted && pry.wedgeX !== null) {
            plan = bot.botPry = { phase: 'slam', startedAt: now, waitUntil: now + pryDelay(skill) };
        } else if (pry.ready) {
            const spot = pickPrySpot(bot, surfaces);
            if (!spot || Math.random() >= skill.chance) {
                bot.botNextPryAt = now + PRY.retryMs;
                return false;
            }
            plan = bot.botPry = { phase: 'walk', x: spot.x, startedAt: now, waitUntil: now + pryDelay(skill) };
        } else {
            return false;
        }
    }

    if (!safe || now - plan.startedAt > PRY.giveUpMs) {
        endSuperPry(bot, now);
        return false;
    }

    if (plan.phase === 'walk') {
        if (!walkTo(scene, bot, plan.x, surfaces, PRY.standSlop)) return true;
        if (!grounded) return true;
        if (now < plan.waitUntil) {
            send(scene, bot, Commands.NONE);
            return true;
        }
        handleNeutralAbility(scene, bot, target);
        plan.phase = 'planting';
        plan.waitUntil = now + pryDelay(skill);
        plan.plantedAt = now;
        return true;
    }

    if (plan.phase === 'planting') {
        send(scene, bot, Commands.NONE);
        if (pry.planted && pry.wedgeX !== null) {
            plan.phase = 'slam';
        } else if (pry.planted) {
            handleNeutralAbility(scene, bot, target);
            endSuperPry(bot, now);
        } else if (now - plan.plantedAt > PRY.plantWaitMs) {
            endSuperPry(bot, now);
        }
        return true;
    }

    if (pry.flying || !pry.planted || pry.wedgeX === null || !pry.top) {
        bot.botPry = null;
        return false;
    }
    const standX = pry.wedgeX + pry.side * PRY.barStand;
    if (grounded && bot.body.bottom > pry.top.y && Math.abs(bot.x - standX) > PRY.slamSlop) {
        walkTo(scene, bot, standX, surfaces, PRY.standSlop);
        return true;
    }
    if (grounded && bot.body.bottom < pry.top.y - PRY.standSlop) {
        const offEdge = Math.sign(pry.top.x - bot.x) || pry.side;
        let stepOff;
        if (offEdge < 0) {
            stepOff = Commands.LEFT;
        } else {
            stepOff = Commands.RIGHT;
        }
        send(scene, bot, stepOff);
        return true;
    }
    if (grounded) {
        if (now < plan.waitUntil) {
            send(scene, bot, Commands.NONE);
            return true;
        }
        plan.missBy = pryMissOffset(skill);
        plan.waitUntil = now + pryDelay(skill);
        bot.lastJump = now;
        send(scene, bot, Commands.UP);
        return true;
    }
    const offBy = pry.top.x + (plan.missBy ?? 0) - bot.x;
    const overTop = bot.body.bottom < pry.top.y && Math.abs(offBy) <= PRY.steerSlop;
    if (overTop && bot.airTime >= getCharacterStat(bot, 'downslamAirTime', 1000) && !bot.downslamming) {
        send(scene, bot, Commands.DOWNSLAM);
    } else if (Math.abs(offBy) > PRY.steerSlop) {
        let sendArg5;
        if (offBy < 0) {
            sendArg5 = Commands.LEFT;
        } else {
            sendArg5 = Commands.RIGHT;
        }
        send(scene, bot, sendArg5);
    } else {
        send(scene, bot, Commands.NONE);
    }
    return true;
}

// Whether this character's dir ability is worth using from here.
function abilityFits(bot, dx, dy, grounded) {
    const adx = judgedDistance(bot, Math.abs(dx));
    const ady = Math.abs(dy);
    switch (bot.name) {
        case 'AXEMAN':
            return bot.variant !== 'CHAINSAW' && adx < 150 && ady < 50;
        case 'SWORDMAN':
            // QUICKSTEP passes through the target, so DAGGER keeps it for recovery.
            return bot.variant !== 'DAGGER' && adx > 200 && adx < 350 && ady < 60;
        case 'FISHERMAN':
            // TRAPPER's net is slower and shorter than the hook, but lands on them from above.
            if (bot.variant === 'TRAPPER') return adx > 150 && adx < 400 && ady < 150;
            return adx > 250 && adx < 450 && ady < 80;
        case 'SCYTHEMAN':
            if (bot.variant === 'LAWNMOWER') return false;
            // GRUELING SLAM only reaches about one scythe length in front.
            return adx < 140 && ady < 110;
        case 'HAMMERMAN':
            if (bot.variant === 'SLEDGEHAMMER') return false;
            return adx < 80 && ady < 100;
        case 'ROCKMAN':
            if (bot.variant === 'SAND') return grounded && adx > 120 && adx < 450 && ady < 120;
            if (grounded) return adx > GROUND_SLIDE_BOT.minDx && adx < GROUND_SLIDE_BOT.maxDx && ady < SLIDE_TRIGGER.maxDy;
            return adx < SLIDE_TRIGGER.maxDx && ady < SLIDE_TRIGGER.maxDy;
        case 'CROWBARMAN':
            if (bot.variant === 'DEMOLITIONIST') return grounded && adx < 220 && ady < 80;
            return grounded && adx > 90 && adx < 200 && ady < 50;
        default:
            return false;
    }
}

const BRACE_BOT = { fromDistance: 550, fromKB: 1.3, breakDistance: 320, doneKB: 1.02, maxMs: 4000 };
const EXTRA_ABILITY_RETRY_MS = 400;
const MOWER_OUT_STATES = ['ready', 'ride', 'plow'];

function between(value, min, max) {
    return value >= min && value <= max;
}

function diagonalAbility(g, minX, maxX) {
    const ady = Math.abs(g.dy);
    if (!between(g.adx, minX, maxX) || ady < 40 || ady < g.adx * 0.5 || ady > g.adx * 1.6) return null;
    if (g.dy < 0) return 'up';
    return 'down';
}

function airDrop(g, maxX, minY, maxY) {
    if (g.grounded || !g.floorBelow) return false;
    return g.adx < maxX && between(g.dy, minY, maxY);
}

const VERTICAL_ABILITIES = {
    DAGGER: g => {
        if (g.adx < 110 && between(g.dy, -260, -50)) return 'up';
        if (!g.grounded && between(g.adx, 30, 260) && between(g.dy, g.adx * 0.9, g.adx * 2.2) && g.dy > 60) return 'down';
        return null;
    },
    LONGSWORD: g => diagonalAbility(g, 60, 260),
    LUMBERER: g => diagonalAbility(g, 40, 200),
    MALLET: g => diagonalAbility(g, 50, 220),
    SLATE: g => diagonalAbility(g, 40, 220),
    ANGLER: g => {
        if (g.adx < 70 && between(g.dy, -380, -90)) return 'up';
        if (g.adx < 70 && between(g.dy, 80, 380)) return 'down';
        return null;
    },
    TRAPPER: g => {
        if (between(g.adx, 20, 200) && between(g.dy, -220, -50)) return 'up';
        if (airDrop(g, 120, 60, 350)) return 'down';
        return null;
    },
    LANDSCAPER: g => {
        if (g.adx < 90 && between(g.dy, -170, -40)) return 'up';
        if (airDrop(g, 60, 60, 400)) return 'down';
        return null;
    },
    LAWNMOWER: (g, bot) => {
        if (!MOWER_OUT_STATES.includes(bot.mowerState ?? 'ready')) return null;
        if (between(g.adx, 40, 180) && between(g.dy, -180, -40)) return 'up';
        if (airDrop(g, 90, 60, 350)) return 'down';
        return null;
    },
    SLEDGEHAMMER: (g, bot, target) => {
        if (g.adx < 70 && between(g.dy, -220, -40)) return 'up';
        if (g.adx < 90 && between(g.dy, -20, 90) && target.KBmultiplier >= 1.6) return 'down';
        return null;
    },
    SAND: g => {
        if (g.adx < 105 && Math.abs(g.dy) < 65) return 'up';
        if (airDrop(g, 60, 40, 300)) return 'down';
        return null;
    },
    HOOKER: g => {
        if (g.adx < 80 && between(g.dy, -180, -60)) return 'up';
        if (g.adx < 80 && between(g.dy, 60, 180)) return 'down';
        return null;
    },
    DEMOLITIONIST: (g, bot) => {
        if (bot.botPry) return null;
        if (g.adx < 160 && between(g.dy, -200, -50)) return 'up';
        if (airDrop(g, 70, 50, 350)) return 'down';
        return null;
    }
};

const NEUTRAL_ABILITIES = {
    ANGLER: g => between(g.adx, 120, 320) && Math.abs(g.dy) < 50,
    LUMBERER: (g, bot) => !bot.isAttacking && between(g.adx, 160, 420) && Math.abs(g.dy) < 50,
    SAND: g => g.grounded && between(g.adx, 150, 380) && Math.abs(g.dy) < 50,
    LANDSCAPER: (g, bot) => g.grounded && bot.canAttack && g.adx < 140 && Math.abs(g.dy) < 50,
    LONGSWORD: (g, bot) => g.grounded && !bot.sheathed && g.adx > 350,
    SLATE: (g, bot) => g.grounded && g.distance > BRACE_BOT.fromDistance && bot.KBmultiplier >= BRACE_BOT.fromKB
};

function faceToward(bot, side) {
    bot.lastDir = { x: side, y: 0 };
    if (bot.facingX !== undefined) bot.facingX = side;
}

function tryExtraAbility(scene, bot, target, surfaces, dx, dy, distance, side, grounded, difficulty, now) {
    const extra = difficulty.extraAbilities;
    if (!extra || bot.variant === 'CHAINSAW' || now < (bot.botNextExtraAbilityAt ?? 0)) return false;
    const g = {
        adx: judgedDistance(bot, Math.abs(dx)), dy, distance: judgedDistance(bot, distance), grounded,
        floorBelow: Boolean(surfaceBelow(surfaces, bot.x, bot.body.bottom))
    };
    let direction = null;
    if (now >= bot.nextSideAbilityTime && now - bot.lastDirAbility > 500) {
        direction = VERTICAL_ABILITIES[bot.variant]?.(g, bot, target) ?? null;
    }
    const neutral = !direction && Boolean(extra.neutrals) && Boolean(NEUTRAL_ABILITIES[bot.variant]?.(g, bot, target));
    if (!direction && !neutral) return false;
    if (Math.random() >= extra.chance) {
        bot.botNextExtraAbilityAt = now + EXTRA_ABILITY_RETRY_MS;
        return false;
    }
    bot.botNextExtraAbilityAt = now + extra.gapMs + Math.random() * extra.spreadMs;
    faceToward(bot, side);
    if (direction) {
        bot.lastDirAbility = now;
        handleDirAbility(scene, bot, misinput(bot, direction), now, target, true);
    } else {
        if (bot.variant === 'SLATE') bot.botBraceStartedAt = now;
        handleNeutralAbility(scene, bot, target);
    }
    send(scene, bot, Commands.NONE);
    return true;
}

const COMBO_FIRST = { approachRange: 220, finisherAt: { LUMBERER: 1, DAGGER: 5 } };

function comboFinisherAt(bot) {
    return COMBO_FIRST.finisherAt[bot.variant] ?? getCharacterStat(bot, 'comboLength', 3) - 1;
}

function holdBrace(scene, bot, target, distance, now) {
    send(scene, bot, Commands.NONE);
    if (now < (bot.inputLockReleasableAt ?? 0)) return;
    const threatened = distance < BRACE_BOT.breakDistance;
    const healed = bot.KBmultiplier <= BRACE_BOT.doneKB;
    const tooLong = now - (bot.botBraceStartedAt ?? 0) > BRACE_BOT.maxMs;
    if (threatened || healed || tooLong) handleNeutralAbility(scene, bot, target);
}

const GROUND_SLIDE_BOT = { minDx: 250, maxDx: 1000, runway: 1250, step: 40 };

function groundSlideRunwayClear(bot, surfaces, side) {
    for (let along = 0; along <= GROUND_SLIDE_BOT.runway; along += GROUND_SLIDE_BOT.step) {
        if (!surfaceBelow(surfaces, bot.x + side * along, bot.body.bottom)) return false;
    }
    return true;
}

const SLIDE_HOLD_RANGE = 40;
const SLIDE_TRIGGER = { maxDx: 1000, maxDy: 150 };
const SLIDE_LOOKAHEAD_S = 0.35;
const SLIDE_BRAKE_MIN_SPEED = 20;

function slideFloorAhead(bot, surfaces, dirX) {
    const lookahead = Math.max(LEDGE_MARGIN, Math.abs(bot.body.velocity.x) * SLIDE_LOOKAHEAD_S);
    return Boolean(surfaceBelow(surfaces, bot.x + dirX * lookahead, bot.body.bottom));
}

function steerSlide(scene, bot, target, surfaces) {
    const vx = bot.body.velocity.x;
    const moving = Math.sign(vx);
    if (Math.abs(vx) > SLIDE_BRAKE_MIN_SPEED && !slideFloorAhead(bot, surfaces, moving)) {
        let sendArg6;
        if (moving > 0) {
            sendArg6 = Commands.LEFT;
        } else {
            sendArg6 = Commands.RIGHT;
        }
        send(scene, bot, sendArg6);
        return;
    }
    const dx = target.x - bot.x;
    const dirX = Math.sign(dx);
    if (!target.active || Math.abs(dx) <= SLIDE_HOLD_RANGE || !slideFloorAhead(bot, surfaces, dirX)) {
        send(scene, bot, Commands.NONE);
        return;
    }
    bot.lastDir = { x: dirX, y: 0 };
    let sendArg7;
    if (dirX < 0) {
        sendArg7 = Commands.LEFT;
    } else {
        sendArg7 = Commands.RIGHT;
    }
    send(scene, bot, sendArg7);
}

function ensureSawRunning(scene, bot, target) {
    if (!bot.chainsawMode) toggleChainsawMode(scene, bot);
    const now = scene.time.now;
    if (!bot.chainsawActive && now >= (bot.chainsawCooldownUntil ?? 0) &&
        now - bot.lastAttack > 300) {
        bot.lastAttack = now;
        handleAttack(scene, bot, target);
    }
}

// The saw cuts continuously instead of swinging, and only points one of four
// ways. So the bot moves into reach, faces whichever way would cut, and holds
// the saw on the target. Returns false when it has nothing to fight with.
function fightWithSaw(scene, bot, target, surfaces, grounded) {
    const now = scene.time.now;
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const side = Math.sign(dx) || bot.lastDir.x || 1;

    // No saw for a while after an explosion: back off instead of walking in empty-handed.
    if (now < (bot.chainsawCooldownUntil ?? 0)) {
        if (Math.hypot(dx, dy) < 220) {
            walk(scene, bot, -side, surfaces);
        } else {
            send(scene, bot, Commands.NONE);
        }
        bot.lastDir = { x: side, y: 0 };
        return true;
    }

    const cutFacing = [{ x: side, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }]
        .find(dir => wouldHit(bot, target, dir, SAW_CONTACT_RANGE));

    if (cutFacing) {
        // Cutting: stay on them as they get pushed around.
        let holdX;
        if (cutFacing.y === 0) {
            holdX = target.x - cutFacing.x * 60;
        } else {
            holdX = target.x;
        }
        if (Math.abs(holdX - bot.x) > 10) walk(scene, bot, Math.sign(holdX - bot.x), surfaces);
        else send(scene, bot, Commands.NONE);
        bot.lastDir = cutFacing;
        ensureSawRunning(scene, bot, target);

        // Rampage only pays off once the saw is already on them.
        if (bot.chainsawActive && bot.chainsawContactDuration > 150 &&
            now >= bot.nextSideAbilityTime && now >= (bot.rampageCooldownUntil ?? 0)) {
            let direction;
            if (side < 0) {
                direction = 'left';
            } else {
                direction = 'right';
            }
            handleDirAbility(scene, bot, direction, now, target);
            handleDirAbility(scene, bot, direction, now, target);
        }
        return true;
    }

    if (bot.chainsawActive && Math.abs(dy) < RAMPAGE_REACH_RANGE.maxDy &&
        Math.abs(dx) > judgedRange(bot, RAMPAGE_REACH_RANGE.min) && Math.abs(dx) < judgedRange(bot, RAMPAGE_REACH_RANGE.max) &&
        now >= bot.nextSideAbilityTime && now >= (bot.rampageCooldownUntil ?? 0)) {
        bot.lastDir = { x: side, y: 0 };
        let direction;
        if (side < 0) {
            direction = 'left';
        } else {
            direction = 'right';
        }
        handleDirAbility(scene, bot, direction, now, target);
        handleDirAbility(scene, bot, direction, now, target);
        send(scene, bot, Commands.NONE);
        return true;
    }

    // Closing in. Chasing jumps throws the blade off, so:
    //  - target in the air above: get under them with the saw pointed up and let
    //    them fall onto it.
    //  - target standing somewhere higher: jump up to their level.
    //  - otherwise line up beside them, or over them when they're below.
    const targetGrounded = isGrounded(target);
    const above = dy < -45;
    let facing;
    if (above && !targetGrounded && Math.abs(dx) < 160) {
        facing = { x: 0, y: -1 };
        walkTo(scene, bot, target.x, surfaces, 8);
    } else if (Math.abs(dx) < 45 && dy > 60) {
        facing = { x: 0, y: 1 };
        walkTo(scene, bot, target.x, surfaces, 8);
    } else {
        facing = { x: side, y: 0 };
        walkTo(scene, bot, target.x - side * 50, surfaces, 8);
        if (above && targetGrounded && Math.abs(dx) < 220) {
            if (grounded && now - bot.lastJump > 400) {
                bot.lastJump = now;
                send(scene, bot, Commands.UP);
            } else if (!grounded && bot.body.velocity.y > 0) {
                tryDoubleJump(scene, bot);
            }
        }
    }
    bot.lastDir = facing;
    // Start the motor on the way in so the blade is already cutting on contact.
    if (Math.hypot(dx, dy) < SAW_SPINUP_RANGE) ensureSawRunning(scene, bot, target);
    return true;
}

function placeBotPlank(scene, bot, target, x, y, direction) {
    bot.lastDir = direction;
    bot.plankGhost.setPosition(x, y);
    let angle;
    if (direction.y === 0) {
        angle = 90;
    } else {
        angle = 0;
    }
    bot.plankGhost.setAngle(angle);
    handleAttack(scene, bot, target);
}

function finishAirPlankSequence(scene, bot) {
    bot.airPlankSequence = false;
    if (bot.active && !bot.chainsawMode) {
        bot.plankModeReturnAt = scene.time.now + 350;
    }
}

function tryMalletSafeHeal(scene, bot, target, distance, side, grounded, difficulty, now) {
    if (bot.name !== 'HAMMERMAN' || bot.variant !== 'MALLET' || !grounded) return false;
    if (bot.KBmultiplier < MALLET_HEAL_KB || now < bot.nextSideAbilityTime) return false;
    const safe = distance > MALLET_SAFE_HEAL_RANGE || isBlockedByWall(target, bot);
    if (!safe || hesitates(bot, difficulty, now)) return false;
    useDirAbility(scene, bot, target, side);
    send(scene, bot, Commands.NONE);
    return true;
}

function tryPlaceWall(scene, bot, target, surfaces, dx, dy, grounded, targetOffStage, difficulty, now) {
    if (bot.name !== 'HAMMERMAN' || !grounded || now < (bot.botNextWallAt ?? 0)) return false;
    const sledge = bot.variant === 'SLEDGEHAMMER';
    const activeWalls = (bot.steelPlanks ?? []).filter(plank => plank.active).length;
    let choiceValue;
    if (sledge) {
        choiceValue = 1;
    } else {
        choiceValue = 2;
    }
    if (activeWalls >= choiceValue || isBlockedByWall(target, bot)) return false;

    const side = Math.sign(dx) || bot.lastDir.x || 1;
    const adx = Math.abs(dx);
    const vx = target.body.velocity.x;
    const approaching = Math.sign(vx) === -side && Math.abs(vx) > 60;
    const threatened = approaching || target.isUsingSideAbility || target.name === 'GUNMAN';
    const wantsHealCover = !sledge && bot.KBmultiplier >= MALLET_HEAL_KB;
    const blockOff = !targetOffStage && adx > WALL_RANGE.min && adx < WALL_RANGE.max &&
        Math.abs(dy) < 100 && (threatened || wantsHealCover);
    const atLedge = !surfaceBelow(surfaces, bot.x + side * 90, bot.body.bottom);
    const edgeWall = targetOffStage && difficulty.edgeguard && atLedge && adx < 260 && dy > -150;
    if ((!blockOff && !edgeWall) || hesitates(bot, difficulty, now)) return false;

    bot.lastDir = { x: side, y: 0 };
    handleNeutralAbility(scene, bot, target);
    let botNextWallAtPart;
    if (sledge) {
        botNextWallAtPart = 6000;
    } else {
        botNextWallAtPart = 2500;
    }
    bot.botNextWallAt = now + botNextWallAtPart + Math.random() * 2000;
    send(scene, bot, Commands.NONE);
    return true;
}

function findWallInWay(scene, bot, goalX) {
    const left = Math.min(bot.x, goalX);
    const right = Math.max(bot.x, goalX);
    const walls = (scene.planks?.getChildren() ?? []).filter(plank =>
        plank.active && plank.body?.enable &&
        plank.body.height > plank.body.width &&
        plank.body.center.x > left && plank.body.center.x < right &&
        plank.body.top < bot.body.bottom - 4 && plank.body.bottom > bot.body.top + 4
    );
    return walls.sort((a, b) => Math.abs(a.body.center.x - bot.x) - Math.abs(b.body.center.x - bot.x))[0] ?? null;
}

function handleWallInWay(scene, bot, target, surfaces, grounded, now, goalX = target.x) {
    const wall = findWallInWay(scene, bot, goalX);
    if (!wall) return false;
    const toWall = Math.sign(wall.body.center.x - bot.x) || 1;
    let gap;
    if (toWall > 0) {
        gap = wall.body.left - bot.body.right;
    } else {
        gap = bot.body.left - wall.body.right;
    }

    const ownWall = wall.owner === bot;
    const holdBehind = ownWall && goalX === target.x && Math.abs(target.x - bot.x) < OWN_WALL_HOLD_RANGE;
    if (holdBehind) {
        bot.lastDir = { x: toWall, y: 0 };
        send(scene, bot, Commands.NONE);
        return true;
    }

    const canBreak = canBreakWall(bot, { plank: wall });
    if (canBreak && grounded) {
        if (gap > 25) {
            walk(scene, bot, toWall, surfaces);
            return true;
        }
        bot.lastDir = { x: toWall, y: 0 };
        send(scene, bot, Commands.NONE);
        if (bot.canAttack && now >= bot.nextAttackTime && !bot.isAttacking) handleAttack(scene, bot, target);
        return true;
    }

    walk(scene, bot, toWall, surfaces);
    if (grounded && gap < WALL_JUMP_GAP && now - bot.lastJump > 400) {
        bot.lastJump = now;
        send(scene, bot, Commands.UP);
    } else if (!grounded && bot.body.velocity.y > -60 && bot.body.bottom > wall.body.top - 10) {
        tryDoubleJump(scene, bot);
    }
    return true;
}

function predictTarget(target, ms) {
    const t = ms / 1000;
    const airborne = !isGrounded(target);
    const gravity = target.scene.physics.world.gravity.y;
    let yPart;
    if (airborne) {
        yPart = target.body.velocity.y * t + 0.5 * gravity * t * t;
    } else {
        yPart = 0;
    }
    return {
        x: target.x + target.body.velocity.x * t,
        y: target.y + yPart
    };
}

function canQuickslam(bot, target, dx, dy, distance, now) {
    return now >= bot.nextSideAbilityTime && !bot.isAttacking && isGrounded(bot) &&
        distance <= judgedRange(bot, QUICKSLAM_REACH) && Math.abs(dy) < QUICKSLAM_MAX_DY && Math.abs(dx) > 20 &&
        !isBlockedByWall(bot, target);
}

function planHammerSwing(scene, bot, target, surfaces, swing, readyToAttack, difficulty, now) {
    const sledge = bot.variant === 'SLEDGEHAMMER';
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const side = Math.sign(dx) || bot.lastDir.x || 1;
    const distance = Math.hypot(dx, dy);

    if (sledge && canQuickslam(bot, target, dx, dy, distance, now) && !hesitates(bot, difficulty, now)) {
        useDirAbility(scene, bot, target, side);
        send(scene, bot, Commands.NONE);
        return true;
    }

    if (sledge && distance < SLEDGE_TOO_CLOSE && !target.hitstun && readyToAttack) {
        if (walk(scene, bot, -side, surfaces)) {
            bot.lastDir = { x: side, y: 0 };
            return true;
        }
    }
    if (!readyToAttack || isBlockedByWall(bot, target)) return false;

    const reach = judgedRange(bot, swing.range - RANGE_MARGIN);
    const predicted = predictTarget(target, swing.windupMs);
    const pdx = predicted.x - bot.x;
    const pdy = predicted.y - bot.y;
    const predictedDistance = Math.hypot(pdx, pdy);
    const swingSide = Math.sign(pdx) || side;
    let dir = null;
    if (predictedDistance <= reach && Math.abs(pdy) < 90 && Math.abs(pdx) > 20) {
        dir = { x: swingSide, y: 0 };
    } else if (predictedDistance <= reach && pdy < -30 && Math.abs(pdx) < 60) {
        dir = { x: 0, y: -1 };
    }
    if (!dir || hesitates(bot, difficulty, now)) return false;

    bot.lastDir = dir;
    bot.lastAttack = now;
    bot.botNextAttackAt = now + difficulty.attackDelayMs;
    send(scene, bot, Commands.NONE);
    handleAttack(scene, bot, target);
    return true;
}

function pickMinigunEscape(bot, target, surfaces) {
    let best = null;
    for (const surface of surfaces) {
        if (Math.abs(surface.top - target.body.bottom) < MINI_LEVEL_GAP) continue;
        if (surface.top < bot.body.bottom - MINI_MAX_CLIMB) continue;
        const x = Math.min(Math.max(bot.x, surface.left + 40), surface.right - 40);
        let awayBonus;
        if (Math.sign(x - target.x) === Math.sign(bot.x - target.x)) {
            awayBonus = 0;
        } else {
            awayBonus = 150;
        }
        const score = Math.abs(x - bot.x) + Math.abs(surface.top - bot.body.bottom) * 0.5 + awayBonus;
        if (!best || score < best.score) best = { x, top: surface.top, score };
    }
    return best;
}

function dodgeMinigun(scene, bot, target, surfaces, grounded, difficulty, now) {
    const dodgingAbility = now < (bot.botDodgeUntil ?? 0);
    const firing = difficulty.dodgeMinigun && target.name === 'GUNMAN' && target.gunmanMiniActive;
    const recovering = difficulty.dodgeMinigun && target.name === 'GUNMAN' &&
        now - (bot.botMiniHitAt ?? -Infinity) < MINI_ESCAPE_MS;
    if (!firing && !recovering && !dodgingAbility) return false;

    const inLane = Math.abs(bot.y - target.y) < MINI_LANE_HALF;
    const onOtherLevel = grounded && Math.abs(bot.body.bottom - target.body.bottom) >= MINI_LEVEL_GAP;
    if (onOtherLevel && !recovering && !dodgingAbility) {
        bot.lastDir = { x: Math.sign(target.x - bot.x) || 1, y: 0 };
        send(scene, bot, Commands.NONE);
        return true;
    }

    const escape = pickMinigunEscape(bot, target, surfaces);
    const away = Math.sign(bot.x - target.x) || 1;
    let dirX;
    if (escape && Math.abs(escape.x - bot.x) > CHASE_DEADZONE) {
        dirX = Math.sign(escape.x - bot.x);
    } else {
        dirX = away;
    }
    if (grounded) {
        walk(scene, bot, dirX, surfaces);
    } else {
        bot.lastDir = { x: dirX, y: 0 };
        let sendArg8;
        if (dirX < 0) {
            sendArg8 = Commands.LEFT;
        } else {
            sendArg8 = Commands.RIGHT;
        }
        send(scene, bot, sendArg8);
    }

    const needsHeight = inLane || dodgingAbility || (escape && escape.top < bot.body.bottom - 10);
    if (grounded && needsHeight && now - bot.lastJump > 250) {
        bot.lastJump = now;
        send(scene, bot, Commands.UP);
    } else if (!grounded && needsHeight && bot.body.velocity.y > -60) {
        tryDoubleJump(scene, bot);
    }
    return true;
}

const MOWER_BOT = {
    ejectMin: 250,
    ejectMax: 800,
    ejectMaxDy: 50,
    rideFrom: 450,
    dismountAt: 170,
    plowStop: 55,
    plowMaxDy: 80,
    cordReach: 115,
    cordSpacing: 200,
    clipRange: 380,
    clipPushPx: 300,
    clipDefendRange: 170,
    clipMinAmmo: 5,
    clipBurst: 6,
    clipCooldownMs: 2500
};

function clipPushPaysOff(bot, target, adx, dy, side, surfaces) {
    if (target.blocking || Math.abs(dy) >= 60 || adx <= MOWER_BOT.plowStop) return false;
    if (adx >= judgedRange(bot, MOWER_BOT.clipRange)) return false;
    if (target.isAttacking && adx < MOWER_BOT.clipDefendRange) return true;
    return !surfaceBelow(surfaces, target.x + side * MOWER_BOT.clipPushPx, target.body.bottom);
}

function lawnmowerClipBurst(scene, bot, target, adx, dy, side, hittable, now, surfaces) {
    const paysOff = hittable && clipPushPaysOff(bot, target, adx, dy, side, surfaces);
    if (!paysOff) bot.botClipBurst = 0;
    if ((bot.botClipBurst ?? 0) > 0) {
        if (now >= (bot.nextClippingsTime ?? 0)) {
            bot.lastDir = { x: side, y: 0 };
            handleNeutralAbility(scene, bot, target);
            bot.botClipBurst -= 1;
        }
        return;
    }
    if (paysOff && (bot.clippings ?? 0) >= MOWER_BOT.clipMinAmmo && now >= (bot.botNextClipAt ?? 0)) {
        bot.botClipBurst = MOWER_BOT.clipBurst;
        bot.botNextClipAt = now + MOWER_BOT.clipCooldownMs;
    }
}

function runLawnmowerBot(scene, bot, target, surfaces, grounded, difficulty, now) {
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const adx = Math.abs(dx);
    const side = Math.sign(dx) || bot.lastDir.x || 1;
    const state = bot.mowerState ?? 'ready';
    const hittable = target.active && !isInvincible(target);
    const targetOffStage = isOffStage(target, surfaces);
    const lineClear = !isBlockedByWall(bot, target);
    const mowerOut = state === 'ready' || state === 'plow' || state === 'ride';

    if (hittable && lineClear && mowerOut && Math.abs(dy) < MOWER_BOT.ejectMaxDy &&
        adx > MOWER_BOT.ejectMin && adx < MOWER_BOT.ejectMax && now >= bot.nextSideAbilityTime &&
        !hesitates(bot, difficulty, now)) {
        useDirAbility(scene, bot, target, side);
        send(scene, bot, Commands.NONE);
        return true;
    }

    lawnmowerClipBurst(scene, bot, target, adx, dy, side, hittable, now, surfaces);

    if (state === 'ride') {
        if (adx < MOWER_BOT.dismountAt || targetOffStage) {
            handleMisc(scene, bot, target);
            return false;
        }
        walk(scene, bot, side, surfaces);
        return true;
    }
    if (mowerOut && grounded && adx > MOWER_BOT.rideFrom && !targetOffStage && !hesitates(bot, difficulty, now)) {
        handleMisc(scene, bot, target);
        walk(scene, bot, side, surfaces);
        return true;
    }

    if (state === 'cord' || state === 'dismounted') {
        if (hittable && adx < MOWER_BOT.cordReach && Math.abs(dy) < 60 &&
            bot.canAttack && now >= bot.nextAttackTime) {
            bot.lastDir = { x: side, y: 0 };
            send(scene, bot, Commands.NONE);
            handleAttack(scene, bot, target);
            return true;
        }
        if (targetOffStage || Math.abs(dy) > MOWER_BOT.plowMaxDy) return false;
        if (adx < MOWER_BOT.cordSpacing - 40) {
            if (!walk(scene, bot, -side, surfaces)) send(scene, bot, Commands.NONE);
        } else if (adx > MOWER_BOT.cordSpacing + 60) {
            walk(scene, bot, side, surfaces);
        } else {
            send(scene, bot, Commands.NONE);
        }
        bot.lastDir = { x: side, y: 0 };
        return true;
    }

    if (targetOffStage || Math.abs(dy) > MOWER_BOT.plowMaxDy) return false;
    if (adx > MOWER_BOT.plowStop) walk(scene, bot, side, surfaces);
    else send(scene, bot, Commands.NONE);
    bot.lastDir = { x: side, y: 0 };
    return true;
}
