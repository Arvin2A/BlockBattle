// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { SAVE_ITEM_SHORTCUTS, describeSave, expandSaveItem, listSaveItems } from '../achievements.js';
import { readJson } from './requests.js';

const MAX_BODY_BYTES = 256 * 1024;
const MAX_LOGGED_NAMES = 50;

function expandAll(specs) {
    const keys = [];
    for (const spec of specs ?? []) {
        const expanded = expandSaveItem(String(spec));
        if (!expanded) return { bad: String(spec) };
        expanded.forEach(key => {
            if (!keys.includes(key)) keys.push(key);
        });
    }
    return { keys };
}

function expandWhere(where) {
    if (!where) return { where: null };
    const expanded = expandSaveItem(String(where.item ?? ''));
    if (!expanded || expanded.length !== 1) return { bad: String(where.item ?? '') };
    return { where: { key: expanded[0], has: where.has !== false } };
}

export function startAdminSocket({ socketPath, dataDir, accounts, lobby, log }) {
    const logFile = path.join(dataDir, 'admin-log.jsonl');

    const writeLog = entry => {
        try {
            fs.mkdirSync(dataDir, { recursive: true });
            fs.appendFileSync(logFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
        } catch (error) {
            log(`Could not write admin log: ${error.message}`);
        }
    };

    const change = (action, body) => {
        const { keys, bad } = expandAll(body.items);
        if (bad !== undefined) return [400, { error: 'bad_item', item: bad }];
        if (!keys.length) return [400, { error: 'no_items' }];
        const { where, bad: badWhere } = expandWhere(body.where);
        if (badWhere !== undefined) return [400, { error: 'bad_where', item: badWhere }];
        const all = body.all === true;
        let names;
        if (Array.isArray(body.users)) {
            names = body.users.map(String);
        } else {
            names = [];
        }
        if (!all && !names.length) return [400, { error: 'no_users' }];
        if (all && names.length) return [400, { error: 'users_and_all' }];
        const dryRun = body.dryRun !== false;
        let backupFile = null;
        if (!dryRun) backupFile = accounts.admin.backup();
        const result = accounts.admin.change({ action, keys, names, all, where, dryRun });
        if (!dryRun) {
            writeLog({
                action, items: body.items, keys: keys.length, users: names, all, where, reason: String(body.reason ?? ''),
                changed: result.changed.length, names: result.changed.slice(0, MAX_LOGGED_NAMES)
            });
            lobby.notifyAccounts(result.changed);
            log(`Admin ${action} ${body.items.join(', ')}: ${result.changed.length} account(s) changed`);
        }
        return [200, { action, dryRun, keys, backup: backupFile, ...result }];
    };

    const routes = {
        '/grant': body => change('grant', body),
        '/revoke': body => change('revoke', body),
        '/show': body => {
            const found = accounts.admin.show(body.name);
            if (!found) return [404, { error: 'not_found' }];
            return [200, { ...found, save: describeSave(found.save) }];
        },
        '/count': body => {
            const expanded = expandSaveItem(String(body.item ?? ''));
            if (!expanded || expanded.length !== 1) return [400, { error: 'bad_item', item: body.item }];
            return [200, { item: expanded[0], ...accounts.admin.count(expanded[0]) }];
        },
        '/items': () => [200, { shortcuts: SAVE_ITEM_SHORTCUTS, items: listSaveItems() }],
        '/reset-password': async body => {
            const found = accounts.admin.show(body.name);
            if (!found) return [404, { error: 'not_found' }];
            if (body.dryRun !== false) return [200, { name: found.name, dryRun: true }];
            const backupFile = accounts.admin.backup();
            const result = await accounts.admin.resetPassword(found.name);
            writeLog({ action: 'reset-password', users: [result.name], reason: String(body.reason ?? '') });
            lobby.notifyAccounts([result.name]);
            return [200, { ...result, dryRun: false, backup: backupFile }];
        }
    };

    const server = http.createServer(async (request, response) => {
        const headers = { 'Content-Type': 'application/json' };
        const route = routes[request.url];
        if (request.method !== 'POST' || !route) {
            response.writeHead(404, headers).end(JSON.stringify({ error: 'unknown_command' }));
            return;
        }
        const body = await readJson(request, MAX_BODY_BYTES);
        if (!body || typeof body !== 'object') {
            response.writeHead(400, headers).end(JSON.stringify({ error: 'bad_request' }));
            return;
        }
        try {
            const [status, reply] = await route(body);
            response.writeHead(status, headers).end(JSON.stringify(reply));
        } catch (error) {
            log(`Admin command failed: ${error.stack ?? error.message}`);
            response.writeHead(500, headers).end(JSON.stringify({ error: 'failed', message: error.message }));
        }
    });

    try {
        fs.rmSync(socketPath, { force: true });
        fs.mkdirSync(path.dirname(socketPath), { recursive: true });
    } catch (error) {
        log(`Admin socket setup failed: ${error.message}`);
    }
    server.on('error', error => log(`Admin socket error: ${error.message}`));
    server.listen(socketPath, () => {
        fs.chmodSync(socketPath, 0o600);
        log(`Admin commands on ${socketPath} (run server/admin.sh)`);
    });

    return {
        close() {
            server.close();
            fs.rmSync(socketPath, { force: true });
        }
    };
}
