// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { editSaveText, mergeSaveTexts, saveHasItem } from '../achievements.js';
import { SAVE_TRANSFER, cleanAccountName, isAccountPasswordValid } from '../mp/protocol.js';
import { loadNameFilter } from './nameFilter.js';
import { joinedBeforeStage } from '../releaseStages.js';
import { createRateLimiter, readJson } from './requests.js';

const scrypt = promisify(crypto.scrypt);
const MAX_BODY_BYTES = SAVE_TRANSFER.maxSaveBytes + 1024;
const HASH_BYTES = 64;
const SALT_BYTES = 16;
const TOKEN_BYTES = 32;
const MAX_TOKENS = 10;
const MAX_ACCOUNTS = 20000;
const WRITE_DELAY_MS = 2000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const LIMITS = { signup: 3, login: 15, loginName: 10, sync: 60, account: 20, profile: 60, check: 60 };
const MAX_REVOKES = 200;
const BACKUPS_KEPT = 30;
const STAGE_REWARDS = [{ key: 'achievement:ALPHA_TESTER', before: 'PRE-BETA' }];
const RESET_LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const RESET_GROUPS = [4, 4];

const tokenHash = token => crypto.createHash('sha256').update(token).digest('hex');
const nameKey = name => name.toLowerCase();

function cleanRev(value) {
    if (Number.isInteger(value) && value >= 0) return value;
    return 0;
}

async function hashPassword(password, salt = crypto.randomBytes(SALT_BYTES).toString('hex')) {
    const hash = await scrypt(password, salt, HASH_BYTES);
    return { salt, hash: hash.toString('hex') };
}

function makeTempPassword() {
    return RESET_GROUPS.map(size => Array.from({ length: size }, () => RESET_LETTERS[crypto.randomInt(RESET_LETTERS.length)]).join('')).join('-');
}

async function passwordMatches(account, password) {
    const { hash } = await hashPassword(password, account.salt);
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(account.hash, 'hex'));
}

export function createAccounts(dataDir, log) {
    const file = path.join(dataDir, 'accounts.json');
    const isNameBlocked = loadNameFilter();
    const allow = createRateLimiter(RATE_WINDOW_MS, LIMITS);
    const accounts = new Map();
    const byToken = new Map();

    const giveStageRewards = account => {
        const keys = STAGE_REWARDS
            .filter(reward => joinedBeforeStage(account.createdAt, reward.before))
            .filter(reward => !(account.revokes ?? []).some(entry => entry.key === reward.key))
            .filter(reward => !saveHasItem(account.save, reward.key))
            .map(reward => reward.key);
        if (!keys.length) return false;
        account.save = editSaveText(account.save, keys, true);
        account.adminRev = (account.adminRev ?? 0) + 1;
        account.updatedAt = Date.now();
        return true;
    };

    try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        for (const account of Object.values(raw.accounts ?? {})) {
            accounts.set(nameKey(account.name), account);
            account.tokens.forEach(hash => byToken.set(hash, account));
        }
        log(`Accounts loaded (${accounts.size})`);
        const rewarded = [...accounts.values()].filter(giveStageRewards).length;
        if (rewarded) {
            log(`Stage rewards given to ${rewarded} account(s)`);
            fs.writeFileSync(`${file}.tmp`, JSON.stringify({ accounts: Object.fromEntries(accounts) }));
            fs.renameSync(`${file}.tmp`, file);
        }
    } catch (error) {
        if (error.code !== 'ENOENT') log(`Could not read ${file}: ${error.message}`);
    }

    let writeTimer = null;
    const writeNow = () => {
        clearTimeout(writeTimer);
        writeTimer = null;
        try {
            fs.mkdirSync(dataDir, { recursive: true });
            const temp = `${file}.tmp`;
            fs.writeFileSync(temp, JSON.stringify({ accounts: Object.fromEntries(accounts) }));
            fs.renameSync(temp, file);
        } catch (error) {
            log(`Could not save accounts: ${error.message}`);
        }
    };
    const scheduleWrite = () => {
        writeTimer ??= setTimeout(writeNow, WRITE_DELAY_MS);
    };
    const flush = () => {
        if (writeTimer) writeNow();
    };

    const issueToken = account => {
        const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
        const hash = tokenHash(token);
        account.tokens.push(hash);
        byToken.set(hash, account);
        while (account.tokens.length > MAX_TOKENS) byToken.delete(account.tokens.shift());
        return token;
    };

    const dropTokens = account => {
        account.tokens.forEach(hash => byToken.delete(hash));
        account.tokens = [];
    };

    const findByToken = token => {
        if (typeof token === 'string' && token.length <= 100) {
            return byToken.get(tokenHash(token)) ?? null;
        }
        return null;
    };

    const revokedFor = (account, clientRev) => (account.revokes ?? [])
        .filter(entry => entry.rev > clientRev)
        .map(entry => entry.key);

    const mergeInto = (account, saveText, clientRev = 0) => {
        if (typeof saveText !== 'string' || saveText.length > SAVE_TRANSFER.maxSaveBytes) return;
        const revoked = revokedFor(account, clientRev);
        let incoming = saveText;
        if (revoked.length) incoming = editSaveText(saveText, revoked, false);
        const merged = mergeSaveTexts(account.save, incoming);
        if (!merged || merged === account.save) return;
        account.save = merged;
        account.updatedAt = Date.now();
    };

    const signedIn = (account, token) => [200, {
        name: account.name, token, save: account.save, rev: account.adminRev ?? 0, mustChange: account.mustChangePassword === true
    }];

    async function signup(request, address) {
        if (!allow('account', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        const name = cleanAccountName(body?.name);
        if (!name) return [400, { error: 'bad_name' }];
        if (!isAccountPasswordValid(body?.password)) return [400, { error: 'bad_password' }];
        if (isNameBlocked(name)) return [400, { error: 'blocked_name' }];
        if (accounts.has(nameKey(name))) return [409, { error: 'taken' }];
        if (accounts.size >= MAX_ACCOUNTS) return [503, { error: 'full' }];
        if (!allow('signup', address)) return [429, { error: 'too_many' }];
        const { salt, hash } = await hashPassword(body.password);
        if (accounts.has(nameKey(name))) return [409, { error: 'taken' }];
        const account = { name, salt, hash, save: null, tokens: [], createdAt: Date.now(), updatedAt: Date.now() };
        mergeInto(account, body.save);
        giveStageRewards(account);
        accounts.set(nameKey(name), account);
        const token = issueToken(account);
        scheduleWrite();
        log(`Account made: ${name} (${accounts.size} total)`);
        return signedIn(account, token);
    }

    async function login(request, address) {
        if (!allow('login', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        const name = cleanAccountName(body?.name);
        if (!name || typeof body?.password !== 'string' || body.password.length > 200) return [401, { error: 'wrong_login' }];
        if (!allow('loginName', nameKey(name))) return [429, { error: 'too_many' }];
        const account = accounts.get(nameKey(name));
        if (!account || !(await passwordMatches(account, body.password))) return [401, { error: 'wrong_login' }];
        mergeInto(account, body.save);
        giveStageRewards(account);
        const token = issueToken(account);
        scheduleWrite();
        return signedIn(account, token);
    }

    async function sync(request, address) {
        if (!allow('sync', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        const account = findByToken(body?.token);
        if (!account) return [401, { error: 'signed_out' }];
        const before = account.save;
        mergeInto(account, body.save, cleanRev(body.rev));
        giveStageRewards(account);
        if (account.save !== before) scheduleWrite();
        return [200, { name: account.name, save: account.save, rev: account.adminRev ?? 0, mustChange: account.mustChangePassword === true }];
    }

    async function check(request) {
        const body = await readJson(request, 1024);
        const account = findByToken(body?.token);
        if (!account) return [401, { error: 'signed_out' }];
        if (!allow('check', nameKey(account.name))) return [429, { error: 'too_many' }];
        return [200, { rev: account.adminRev ?? 0, mustChange: account.mustChangePassword === true }];
    }

    async function logout(request, address) {
        if (!allow('account', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        let hash;
        if (typeof body?.token === 'string') {
            hash = tokenHash(body.token);
        } else {
            hash = null;
        }
        let account;
        if (hash) {
            account = byToken.get(hash);
        } else {
            account = null;
        }
        if (account) {
            account.tokens = account.tokens.filter(each => each !== hash);
            byToken.delete(hash);
            scheduleWrite();
        }
        return [200, {}];
    }

    async function changePassword(request, address) {
        if (!allow('account', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        const account = findByToken(body?.token);
        if (!account) return [401, { error: 'signed_out' }];
        if (!isAccountPasswordValid(body?.newPassword)) return [400, { error: 'bad_password' }];
        if (!allow('loginName', nameKey(account.name))) return [429, { error: 'too_many' }];
        const resetByAdmin = account.mustChangePassword === true;
        if (!resetByAdmin && (typeof body?.oldPassword !== 'string' || !(await passwordMatches(account, body.oldPassword)))) return [401, { error: 'wrong_password' }];
        Object.assign(account, await hashPassword(body.newPassword));
        delete account.mustChangePassword;
        dropTokens(account);
        const token = issueToken(account);
        scheduleWrite();
        log(`Account password changed: ${account.name}`);
        return signedIn(account, token);
    }

    async function profile(request, address) {
        if (!allow('profile', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, 1024);
        const name = cleanAccountName(body?.name);
        let account;
        if (name) {
            account = accounts.get(nameKey(name));
        } else {
            account = null;
        }
        if (!account) return [404, { error: 'not_found' }];
        return [200, { name: account.name, save: account.save }];
    }

    const nameForToken = token => findByToken(token)?.name ?? null;

    const backup = () => {
        writeNow();
        if (!fs.existsSync(file)) return null;
        const folder = path.join(dataDir, 'backups');
        fs.mkdirSync(folder, { recursive: true });
        const copy = path.join(folder, `accounts-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
        fs.copyFileSync(file, copy);
        const old = fs.readdirSync(folder).filter(name => name.startsWith('accounts-')).sort();
        old.slice(0, Math.max(0, old.length - BACKUPS_KEPT)).forEach(name => fs.rmSync(path.join(folder, name)));
        return copy;
    };

    const adminTargets = ({ names, all, where }) => {
        let list;
        if (all) {
            list = [...accounts.values()];
        } else {
            list = names.map(name => accounts.get(nameKey(String(name)))).filter(Boolean);
        }
        if (where) list = list.filter(account => saveHasItem(account.save, where.key) === where.has);
        return list;
    };

    const adminChange = ({ action, keys, names = [], all = false, where = null, dryRun = true }) => {
        const granting = action === 'grant';
        const missing = names.filter(name => !accounts.has(nameKey(String(name))));
        const targets = adminTargets({ names, all, where });
        const changed = [];
        for (const account of targets) {
            const next = editSaveText(account.save, keys, granting);
            const saveChanged = next !== editSaveText(account.save, [], granting);
            if (granting && !saveChanged) continue;
            changed.push(account.name);
            if (dryRun) continue;
            const rev = (account.adminRev ?? 0) + 1;
            const otherRevokes = (account.revokes ?? []).filter(entry => !keys.includes(entry.key));
            account.adminRev = rev;
            account.save = next;
            account.updatedAt = Date.now();
            if (granting) {
                account.revokes = otherRevokes;
            } else {
                account.revokes = [...otherRevokes, ...keys.map(key => ({ rev, key }))].slice(-MAX_REVOKES);
            }
        }
        if (!dryRun && changed.length) writeNow();
        return { targeted: targets.length, changed, missing };
    };

    const adminShow = name => {
        const account = accounts.get(nameKey(String(name ?? '')));
        if (!account) return null;
        return {
            name: account.name,
            createdAt: account.createdAt,
            updatedAt: account.updatedAt,
            rev: account.adminRev ?? 0,
            mustChangePassword: account.mustChangePassword === true,
            revokes: account.revokes ?? [],
            save: account.save
        };
    };

    const adminCount = key => {
        let has = 0;
        for (const account of accounts.values()) {
            if (saveHasItem(account.save, key)) has += 1;
        }
        return { total: accounts.size, has };
    };

    const adminResetPassword = async name => {
        const account = accounts.get(nameKey(String(name ?? '')));
        if (!account) return null;
        const password = makeTempPassword();
        Object.assign(account, await hashPassword(password));
        account.mustChangePassword = true;
        account.updatedAt = Date.now();
        writeNow();
        log(`Account password reset by admin: ${account.name}`);
        return { name: account.name, password };
    };

    const admin = { backup, change: adminChange, show: adminShow, count: adminCount, resetPassword: adminResetPassword };

    return { signup, login, sync, check, logout, changePassword, profile, nameForToken, flush, admin };
}
