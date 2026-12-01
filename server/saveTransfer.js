// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import crypto from 'node:crypto';
import { SAVE_TRANSFER, cleanTransferCode } from '../mp/protocol.js';
import { createRateLimiter, readJson } from './requests.js';

const MAX_BODY_BYTES = SAVE_TRANSFER.maxSaveBytes + 512;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RATE_WINDOW_MS = 10 * 60 * 1000;
const LIMITS = { save: 10, redeem: 20 };
const MAX_STORED = 5000;

function randomCode() {
    let code = '';
    for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    return `${code.slice(0, 3)}-${code.slice(3)}`;
}

export function createSaveTransfers(log) {
    const stored = new Map();
    const allow = createRateLimiter(RATE_WINDOW_MS, LIMITS);

    setInterval(() => {
        const now = Date.now();
        for (const [code, entry] of stored) if (entry.expiresAt <= now) stored.delete(code);
    }, 60 * 1000).unref();

    async function save(request, address) {
        if (!allow('save', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        const data = body?.save;
        if (typeof data !== 'string' || !data.length || data.length > SAVE_TRANSFER.maxSaveBytes) return [400, { error: 'bad_save' }];
        if (stored.size >= MAX_STORED) return [503, { error: 'full' }];
        let code = randomCode();
        while (stored.has(code)) code = randomCode();
        stored.set(code, { data, expiresAt: Date.now() + SAVE_TRANSFER.lifetimeMs });
        log(`Save transfer code made (${stored.size} waiting)`);
        return [200, { code, expiresInMs: SAVE_TRANSFER.lifetimeMs }];
    }

    async function redeem(request, address) {
        if (!allow('redeem', address)) return [429, { error: 'too_many' }];
        const body = await readJson(request, MAX_BODY_BYTES);
        const code = cleanTransferCode(body?.code);
        let entry;
        if (code) {
            entry = stored.get(code);
        } else {
            entry = null;
        }
        if (!entry || entry.expiresAt <= Date.now()) {
            if (code) stored.delete(code);
            return [404, { error: 'not_found' }];
        }
        stored.delete(code);
        log('Save transfer code used');
        return [200, { save: entry.data }];
    }

    return { save, redeem };
}
