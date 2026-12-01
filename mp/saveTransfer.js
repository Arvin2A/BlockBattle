// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { getOnlineHttpUrl, isOnlineConfigured } from './serverConfig.js';
import { cleanTransferCode } from './protocol.js';
import { postJson } from './postJson.js';

function post(route, body) {
    if (isOnlineConfigured()) {
        return postJson(getOnlineHttpUrl(route), body);
    }
    return Promise.resolve({ error: 'offline' });
}

export function createTransferCode(saveData) {
    return post('save', { save: saveData });
}

export function redeemTransferCode(code) {
    const cleaned = cleanTransferCode(code);
    if (!cleaned) return Promise.resolve({ error: 'bad_code' });
    return post('redeem', { code: cleaned });
}
