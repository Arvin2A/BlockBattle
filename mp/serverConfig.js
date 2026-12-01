// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { cleanInviteCode, getServerSocketUrl } from './protocol.js';
import { DEFAULT_SERVER, HOME_SERVER, SERVERS } from './servers.js';

const SERVER_STORAGE_KEY = 'blockBattleServer';
const PUBLIC_GAME_URL = 'https://arvin2a.github.io/BlockBattle/';
const ONLINE_ENABLED = import.meta.env.VITE_MP_ONLINE === 'true' || Boolean((import.meta.env.VITE_MP_SERVER ?? '').trim());

let selectedServer = readSavedServer();

function readSavedServer() {
    try {
        const saved = localStorage.getItem(SERVER_STORAGE_KEY);
        if (SERVERS[saved]) {
            return saved;
        }
        return DEFAULT_SERVER;
    } catch {
        return DEFAULT_SERVER;
    }
}

export function getServers() {
    return Object.entries(SERVERS).map(([id, server]) => ({ id, ...server }));
}

export function getSelectedServerId() {
    return selectedServer;
}

export function selectServer(id) {
    if (!SERVERS[id]) return false;
    selectedServer = id;
    try {
        localStorage.setItem(SERVER_STORAGE_KEY, id);
    } catch {}
    return true;
}

export function getOnlineServerUrl() {
    if (ONLINE_ENABLED) {
        return SERVERS[selectedServer].url;
    }
    return getServerSocketUrl();
}

export function isOnlineConfigured() {
    return ONLINE_ENABLED || import.meta.env.DEV;
}

export function getServerName() {
    if (ONLINE_ENABLED) {
        return SERVERS[selectedServer].name;
    }
    return 'ONLINE';
}

export function takeInviteFromUrl() {
    const params = new URLSearchParams(location.search);
    if (!params.has('join')) return null;
    const code = cleanInviteCode(params.get('join'));
    const server = params.get('server');
    params.delete('join');
    params.delete('server');
    const rest = params.toString();
    let text;
    if (rest) {
        text = `?${rest}`;
    } else {
        text = '';
    }
    history.replaceState(null, '', `${location.pathname}${text}${location.hash}`);
    if (!code || (server && !SERVERS[server])) return { error: 'That invite link is broken or out of date.' };
    if (server) selectServer(server);
    return { code };
}

export function makeInviteLink(code) {
    let URLArg;
    if (import.meta.env.DEV) {
        URLArg = `${location.origin}${location.pathname}`;
    } else {
        URLArg = PUBLIC_GAME_URL;
    }
    const url = new URL(URLArg);
    url.searchParams.set('server', selectedServer);
    url.searchParams.set('join', code);
    return url.toString();
}

export function getOnlineServerHost() {
    try {
        return new URL(getOnlineServerUrl()).host;
    } catch {
        return location.host;
    }
}

function httpUrl(socketUrl, route) {
    const url = new URL(socketUrl);
    if (url.protocol === 'wss:') {
        url.protocol = 'https:';
    } else {
        url.protocol = 'http:';
    }
    url.pathname = `${url.pathname.replace(/\/$/, '')}/${route}`;
    return url;
}

export function getOnlineHttpUrl(route) {
    return httpUrl(getOnlineServerUrl(), route);
}

export function getHomeHttpUrl(route) {
    let httpUrlArg;
    if (ONLINE_ENABLED) {
        httpUrlArg = SERVERS[HOME_SERVER].url;
    } else {
        httpUrlArg = getServerSocketUrl();
    }
    return httpUrl(httpUrlArg, route);
}

export function getHomeServerName() {
    if (ONLINE_ENABLED) {
        return SERVERS[HOME_SERVER].name;
    }
    return 'ONLINE';
}

// Asks the server how it's doing (its /mp/status page).
// Resolves { online, waiting, quick, lobbies, matches }, or null if it's off/unreachable. Never throws.
export async function fetchServerStatus(timeoutMs = 4000) {
    if (!isOnlineConfigured()) return null;
    const url = new URL(getOnlineServerUrl());
    if (url.protocol === 'wss:') {
        url.protocol = 'https:';
    } else {
        url.protocol = 'http:';
    }
    url.pathname = `${url.pathname.replace(/\/$/, '')}/status`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (response.ok) {
            return await response.json();
        }
        return null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}
