// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { getSaveData, mergeSaveData, onSaveChanged, resetSaveData } from '../achievements.js';
import { clearAccount, readAccount, writeAccount } from './accountStore.js';
import { postJson } from './postJson.js';
import { getHomeHttpUrl, isOnlineConfigured } from './serverConfig.js';

const SYNC_DELAY_MS = 1500;

let lastSynced = null;
let lastSyncAt = null;
let syncTimer = null;
let syncing = null;
let started = false;

function post(route, body) {
    if (isOnlineConfigured()) {
        return postJson(getHomeHttpUrl(`account/${route}`), body);
    }
    return Promise.resolve({ error: 'offline' });
}

function takeServerSave(result) {
    if (result.save) mergeSaveData(result.save);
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
    takeServerSave(result);
    return { name: result.name };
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
    syncing = post('sync', { token: account.token, save: getSaveData() }).then(result => {
        syncing = null;
        if (result.error === 'signed_out') clearAccount();
        if (result.error) return result;
        takeServerSave(result);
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
    return {};
}

export async function changePassword(oldPassword, newPassword) {
    const account = readAccount();
    if (!account) return { error: 'signed_out' };
    const result = await post('password', { token: account.token, oldPassword, newPassword });
    if (result.error === 'signed_out') clearAccount();
    if (result.error) return result;
    writeAccount(result.name, result.token);
    takeServerSave(result);
    return {};
}

export function getProfile(name) {
    return post('profile', { name });
}

export function startAccountSync() {
    if (started) return;
    started = true;
    onSaveChanged(() => {
        if (!readAccount() || syncTimer) return;
        syncTimer = setTimeout(() => {
            syncTimer = null;
            if (getSaveData() !== lastSynced) syncAccount();
        }, SYNC_DELAY_MS);
    });
    if (readAccount()) syncAccount();
}
