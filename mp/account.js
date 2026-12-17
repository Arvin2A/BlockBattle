// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { getSaveData, mergeSaveData, onSaveChanged, replaceSaveData, resetSaveData } from '../achievements.js';
import { clearAccount, readAccount, writeAccount, writeAccountRev } from './accountStore.js';
import { net } from './client.js';
import { postJson } from './postJson.js';
import { getHomeHttpUrl, isOnlineConfigured } from './serverConfig.js';

const SYNC_DELAY_MS = 1500;
const CHECK_EVERY_MS = 30000;

let lastSynced = null;
let lastSyncAt = null;
let syncTimer = null;
let syncing = null;
let started = false;
let onAdminChange = () => {};
let passwordResetPending = false;
let onPasswordReset = () => {};

function notePasswordReset(result) {
    passwordResetPending = result.mustChange === true;
    if (passwordResetPending) onPasswordReset();
}

export function needsNewPassword() {
    return passwordResetPending;
}

function post(route, body) {
    if (isOnlineConfigured()) {
        return postJson(getHomeHttpUrl(`account/${route}`), body);
    }
    return Promise.resolve({ error: 'offline' });
}

function knownRev() {
    return readAccount()?.rev ?? 0;
}

function takeServerSave(result, sentSave) {
    const rev = result.rev;
    if (sentSave && result.save && Number.isInteger(rev) && rev > knownRev()) {
        const granted = replaceSaveData(result.save);
        writeAccountRev(rev);
        if (granted.length) onAdminChange(granted);
    } else if (result.save) {
        mergeSaveData(result.save);
    }
    lastSynced = getSaveData();
    lastSyncAt = Date.now();
}

export function getAccountName() {
    return readAccount()?.name ?? null;
}

export function getLastSyncAt() {
    return lastSyncAt;
}

async function enter(route, name, password) {
    const result = await post(route, { name, password, save: getSaveData() });
    if (result.error) return result;
    writeAccount(result.name, result.token);
    takeServerSave(result, true);
    passwordResetPending = result.mustChange === true;
    return { name: result.name, mustChange: result.mustChange === true };
}

export function signUp(name, password) {
    return enter('signup', name, password);
}

export function logIn(name, password) {
    return enter('login', name, password);
}

export function syncAccount() {
    const account = readAccount();
    if (!account) return Promise.resolve({ error: 'signed_out' });
    if (syncing) return syncing;
    syncing = post('sync', { token: account.token, save: getSaveData(), rev: account.rev ?? 0 }).then(result => {
        syncing = null;
        if (result.error === 'signed_out') clearAccount();
        if (result.error) return result;
        takeServerSave(result, true);
        notePasswordReset(result);
        return {};
    });
    return syncing;
}

export async function logOut() {
    const account = readAccount();
    if (!account) return {};
    const result = await syncAccount();
    if (result.error === 'signed_out') return {};
    if (result.error) return result;
    await post('logout', { token: account.token });
    clearAccount();
    lastSynced = null;
    lastSyncAt = null;
    resetSaveData();
    passwordResetPending = false;
    return {};
}

export async function changePassword(oldPassword, newPassword) {
    const account = readAccount();
    if (!account) return { error: 'signed_out' };
    const result = await post('password', { token: account.token, oldPassword, newPassword });
    if (result.error === 'signed_out') clearAccount();
    if (result.error) return result;
    writeAccount(result.name, result.token, knownRev());
    passwordResetPending = false;
    takeServerSave(result, false);
    return {};
}

export function getProfile(name) {
    return post('profile', { name });
}

async function checkForAdminChange() {
    const account = readAccount();
    if (!account || document.hidden) return;
    const result = await post('check', { token: account.token });
    if (result.error === 'signed_out') clearAccount();
    if (typeof result.mustChange === 'boolean') notePasswordReset(result);
    if (Number.isInteger(result.rev) && result.rev > knownRev()) syncAccount();
}

export function startAccountSync(adminChangeListener = () => {}, passwordResetListener = () => {}) {
    if (started) return;
    started = true;
    onAdminChange = adminChangeListener;
    onPasswordReset = passwordResetListener;
    setInterval(checkForAdminChange, CHECK_EVERY_MS);
    net.on('saveChanged', () => syncAccount());
    onSaveChanged(() => {
        if (!readAccount() || syncTimer) return;
        syncTimer = setTimeout(() => {
            syncTimer = null;
            if (getSaveData() !== lastSynced) syncAccount();
        }, SYNC_DELAY_MS);
    });
    if (readAccount()) syncAccount();
}
