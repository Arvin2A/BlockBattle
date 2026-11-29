// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import fs from 'node:fs';
import { createNameFilter } from '../mp/nameFilter.js';

export function loadNameFilter() {
    try {
        return createNameFilter(fs.readFileSync(new URL('../assets/inappropriate_words', import.meta.url), 'utf8'));
    } catch (error) {
        console.warn(`Name filter disabled, could not read assets/inappropriate_words: ${error.message}`);
        return () => false;
    }
}
