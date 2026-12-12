// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

// BlockBattle online server.
//
//   npm run server    (starts this with the last build)
//
// It does two things:
//   1. Runs the 1v1 queue (server/lobby.js).
//   2. Hosts every match in a hidden Chrome tab running the real game, so game
//      logic happens here and not on the players' devices (mp/authority.js).
//
// Settings (environment variables):
//   PORT=8080            port to listen on
//   HOST=127.0.0.1       address to listen on (players reach it through Caddy / a Cloudflare Tunnel)
//   BB_ALLOWED_ORIGINS=  comma-separated websites allowed to connect, e.g.
//                        https://arvin2a.github.io,https://yoursite.infinityfreeapp.com
//                        (empty = anyone; pages served by this server are always allowed)
//   BB_MAX_PER_IP=32     connections allowed from one IP address (flood guard only)
//   BB_MAX_MATCHES=4     matches that can run at the same time
//   CHROME_PATH=...      Chrome/Chromium/Edge to use if it isn't found automatically
//   BB_GAME_URL=...      page the hidden tabs load (e.g. a Vite dev server, see README)
//   BB_AUTHORITY=manual  don't start Chrome; print each match's URL to open yourself
//   BB_DATA_DIR=...      folder for accounts.json (default: server-data/ in the repo)

import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createStaticHandler } from './static.js';
import { HeadlessChrome, findChrome } from './chrome.js';
import { Lobby } from './lobby.js';
import { createIceProvider, describeIceSetup } from './ice.js';
import { createDiscordNotifier } from './discord.js';
import { createSaveTransfers } from './saveTransfer.js';
import { createAccounts } from './accounts.js';
import { startAdminSocket } from './admin.js';
import { DEFAULT_PORT, MP_PATH } from '../mp/protocol.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_PATH = '/BlockBattle/';
const PORT = Number(process.env.PORT) || DEFAULT_PORT;
const HOST = process.env.HOST || '127.0.0.1';
const ALLOWED_ORIGINS = (process.env.BB_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map(origin => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
const MAX_PER_IP = Math.max(1, Number(process.env.BB_MAX_PER_IP) || 32);
const MAX_MATCHES = Math.max(1, Number(process.env.BB_MAX_MATCHES) || 4);
const GAME_URL = process.env.BB_GAME_URL || `http://127.0.0.1:${PORT}${BASE_PATH}`;
const MANUAL_AUTHORITY = process.env.BB_AUTHORITY === 'manual';
const DATA_DIR = path.resolve(process.env.BB_DATA_DIR || path.join(ROOT, 'server-data'));
const ADMIN_SOCKET = path.resolve(process.env.BB_ADMIN_SOCKET || path.join(DATA_DIR, 'admin.sock'));

const log = message => console.log(`[${new Date().toLocaleTimeString()}] ${message}`);

let chrome = null;
if (!MANUAL_AUTHORITY) {
    const chromePath = findChrome();
    if (!chromePath) {
        console.error([
            'Online matches run inside a hidden Chrome window, but no Chrome/Chromium/Edge was found.',
            'Install Google Chrome, or point CHROME_PATH at your browser, e.g.',
            '  CHROME_PATH="/path/to/chrome" npm run server'
        ].join('\n'));
        process.exit(1);
    }
    chrome = new HeadlessChrome(chromePath, log);
}

function authorityUrl(match) {
    const url = new URL(GAME_URL);
    url.searchParams.set('authority', match.id);
    url.searchParams.set('key', match.key);
    return url.toString();
}

const discord = createDiscordNotifier(process.env, log);

const TOURNAMENT_CODES = (process.env.BB_TOURNAMENT_CODE ?? '').split(',').map(code => code.trim()).filter(Boolean);
let logArg;
if (TOURNAMENT_CODES.length) {
    let textValue;
    if (TOURNAMENT_CODES.length === 1) {
        textValue = '';
    } else {
        textValue = 's';
    }
    logArg = `Tournament rooms are on (${TOURNAMENT_CODES.length} code${textValue} in BB_TOURNAMENT_CODE)`;
} else {
    logArg = 'Tournament rooms are off (set BB_TOURNAMENT_CODE to a comma-separated list of codes to turn them on)';
}
log(logArg);

const accounts = createAccounts(DATA_DIR, log);
const lobby = new Lobby({
    maxMatches: MAX_MATCHES,
    accountName: token => accounts.nameForToken(token),
    tournamentCodes: TOURNAMENT_CODES,
    log,
    discord,
    getIce: createIceProvider(process.env, log),
    async launchAuthority(match) {
        const url = authorityUrl(match);
        if (MANUAL_AUTHORITY) {
            log(`Open this to host match ${match.id}: ${url}`);
            return null;
        }
        return chrome.openTab(url);
    },
    closeAuthority(match) {
        if (match.tab) chrome?.closeTab(match.tab);
        match.tab = null;
    }
});

const adminSocket = startAdminSocket({ socketPath: ADMIN_SOCKET, dataDir: DATA_DIR, accounts, lobby, log });

const serveStatic = createStaticHandler(path.join(ROOT, 'dist'), BASE_PATH);
const saveTransfers = createSaveTransfers(log);
const SAVE_ROUTES = {
    [`${MP_PATH}/save`]: saveTransfers.save,
    [`${MP_PATH}/redeem`]: saveTransfers.redeem,
    [`${MP_PATH}/account/signup`]: accounts.signup,
    [`${MP_PATH}/account/login`]: accounts.login,
    [`${MP_PATH}/account/sync`]: accounts.sync,
    [`${MP_PATH}/account/check`]: accounts.check,
    [`${MP_PATH}/account/logout`]: accounts.logout,
    [`${MP_PATH}/account/password`]: accounts.changePassword,
    [`${MP_PATH}/account/profile`]: accounts.profile
};

function handleSaveTransfer(request, response, handler) {
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const origin = request.headers.origin;
    if (origin && originAllowed(request)) {
        headers['Access-Control-Allow-Origin'] = origin;
        headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
        headers['Access-Control-Allow-Headers'] = 'Content-Type';
    }
    if (request.method === 'OPTIONS') {
        response.writeHead(204, headers).end();
        return;
    }
    if (request.method !== 'POST' || (origin && !originAllowed(request))) {
        response.writeHead(405, headers).end(JSON.stringify({ error: 'not_allowed' }));
        return;
    }
    handler(request, playerAddress(request)).then(([status, body]) => {
        response.writeHead(status, headers).end(JSON.stringify(body));
    });
}

const server = http.createServer((request, response) => {
    const saveRoute = SAVE_ROUTES[request.url];
    if (saveRoute) {
        handleSaveTransfer(request, response, saveRoute);
        return;
    }
    if (request.url === `${MP_PATH}/status`) {
        const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
        // Lets your websites ask "is the server up?" before showing the ONLINE button.
        const origin = request.headers.origin;
        if (origin && originAllowed(request)) headers['Access-Control-Allow-Origin'] = origin;
        response.writeHead(200, headers);
        response.end(JSON.stringify(lobby.getStatus()));
        return;
    }
    if (isLocalRequest(request)) {
        serveStatic(request, response);
        return;
    }
    serveConnectionOnly(request, response);
});

const isLocalRequest = request => isLoopback(request.socket.remoteAddress) && !isProxied(request);

// What visitors see in connection-only mode: no game, and search engines are told to stay out.
function serveConnectionOnly(request, response) {
    const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' };
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/robots.txt') {
        response.writeHead(200, headers).end('User-agent: *\nDisallow: /\n');
    } else if (pathname === '/') {
        response.writeHead(200, headers).end('Server online.\n');
    } else {
        response.writeHead(404, headers).end('Not found\n');
    }
}

const isLoopback = address => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);

// Caddy and Cloudflare Tunnel connect from this same computer and say who the real
// player is in these headers.
const isProxied = request => Boolean(
    request.headers['x-forwarded-for'] || request.headers['cf-connecting-ip'] || request.headers.forwarded
);

function playerAddress(request) {
    const direct = request.socket.remoteAddress;
    if (!isLoopback(direct)) return direct;
    return request.headers['cf-connecting-ip'] ??
        request.headers['x-forwarded-for']?.split(',')[0].trim() ??
        direct;
}

function originAllowed(request) {
    if (!ALLOWED_ORIGINS.length) return true;
    const origin = request.headers.origin;
    if (!origin) return false;
    if (ALLOWED_ORIGINS.includes(origin)) return true;
    try {
        return new URL(origin).host === request.headers.host;
    } catch {
        return false;
    }
}

const connectionsPerAddress = new Map();

// Big limit for the match hosts' first frame; players' messages are capped in lobby.js.
const sockets = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024 });
server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname !== MP_PATH || !originAllowed(request)) {
        socket.destroy();
        return;
    }
    sockets.handleUpgrade(request, socket, head, ws => {
        if (url.searchParams.get('role') === 'authority') {
            // Only the hidden tabs on this computer may act as a match host.
            if (!isLoopback(request.socket.remoteAddress) || isProxied(request)) {
                ws.close(1008, 'not allowed');
                return;
            }
            lobby.attachAuthority(ws, url.searchParams.get('match'), url.searchParams.get('key') ?? '');
            return;
        }

        const address = playerAddress(request);
        const count = connectionsPerAddress.get(address) ?? 0;
        if (count >= MAX_PER_IP) {
            ws.close(1008, 'too many connections');
            return;
        }
        connectionsPerAddress.set(address, count + 1);
        ws.on('close', () => {
            const remaining = (connectionsPerAddress.get(address) ?? 1) - 1;
            if (remaining > 0) connectionsPerAddress.set(address, remaining);
            else connectionsPerAddress.delete(address);
        });
        lobby.addClient(ws, address);
    });
});

server.on('error', error => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Close the other server or start with PORT=8081.`);
    } else {
        console.error(error);
    }
    process.exit(1);
});

server.listen(PORT, HOST, () => {
    console.log('');
    console.log('  BlockBattle online server is running!');
    console.log('');
    console.log(`  Listening on ${HOST}:${PORT}${MP_PATH}`);
    if (!isLoopback(HOST)) {
        console.log('  Warning: HOST is not 127.0.0.1, so this port is reachable without your Caddy / Cloudflare Tunnel.');
    }
    if (ALLOWED_ORIGINS.length) console.log(`  Websites allowed to connect: ${ALLOWED_ORIGINS.join(', ')}`);
    console.log(`  Fast path (WebRTC): ${describeIceSetup(process.env)}`);
    console.log(`  Discord pings: ${discord.describe()}`);
    console.log('  Press Ctrl+C to stop.');
    console.log('');
});

let shuttingDown = false;
function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    log('Shutting down...');
    accounts.flush();
    adminSocket.close();
    lobby.shutdown();
    chrome?.stop();
    sockets.clients.forEach(ws => ws.terminate());
    server.close();
    const minimumWait = new Promise(resolve => setTimeout(resolve, 300));
    Promise.all([discord.withdrawAll(), minimumWait]).then(() => process.exit(0));
    setTimeout(() => process.exit(0), 12000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('exit', () => {
    accounts.flush();
    chrome?.stop();
});
