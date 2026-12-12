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

export function writeAccount(name, token, rev = 0) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, token, rev }));
    } catch {
    }
}

export function writeAccountRev(rev) {
    const account = readAccount();
    if (account) writeAccount(account.name, account.token, rev);
}

export function clearAccount() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
    }
}
