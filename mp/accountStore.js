// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

const STORAGE_KEY = 'blockBattleAccount';

export function readAccount() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
        if (typeof raw?.name === 'string' && typeof raw?.token === 'string') {
            return raw;
        }
        return null;
    } catch {
        return null;
    }
}

export function writeAccount(name, token) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, token }));
    } catch {
    }
}

export function clearAccount() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
    }
}
