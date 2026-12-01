// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

const TIMEOUT_MS = 8000;

export async function postJson(url, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            cache: 'no-store',
            signal: controller.signal
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) {
            return data;
        }
        return { error: data.error ?? 'failed' };
    } catch {
        return { error: 'offline' };
    } finally {
        clearTimeout(timer);
    }
}
