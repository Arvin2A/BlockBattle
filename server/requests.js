// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export function readJson(request, maxBytes) {
    return new Promise(resolve => {
        let size = 0;
        const chunks = [];
        request.on('data', chunk => {
            size += chunk.length;
            if (size > maxBytes) {
                request.destroy();
                resolve(null);
                return;
            }
            chunks.push(chunk);
        });
        request.on('end', () => {
            try {
                resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
            } catch {
                resolve(null);
            }
        });
        request.on('error', () => resolve(null));
    });
}

export function createRateLimiter(windowMs, limits) {
    const attempts = new Map();
    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of attempts) if (entry.resetAt <= now) attempts.delete(key);
    }, 60 * 1000).unref();
    return (kind, key) => {
        const id = `${kind}:${key}`;
        const now = Date.now();
        const entry = attempts.get(id);
        if (!entry || entry.resetAt <= now) {
            attempts.set(id, { count: 1, resetAt: now + windowMs });
            return true;
        }
        entry.count += 1;
        return entry.count <= limits[kind];
    };
}
