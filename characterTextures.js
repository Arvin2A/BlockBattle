// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export const CHARACTER_VARIANT_TEXTURES = {
    axeman: {
        LUMBERER: 'axeman',
        CHAINSAW: 'chainsawman'
    },
    swordman: {
        LONGSWORD: 'swordman',
        DAGGER: 'daggerman'
    },
    fisherman: {
        ANGLER: 'fisherman',
        TRAPPER: 'trapperman'
    },
    scytheman: {
        LANDSCAPER: 'scytheman',
        LAWNMOWER: 'lawnmowerman'
    },
    hammerman: {
        MALLET: 'hammerman',
        SLEDGEHAMMER: 'sledgehammerman'
    },
    rockman: {
        SLATE: 'rockman',
        SAND: 'sandman'
    },
    crowbarman: {
        HOOKER: 'crowbarman',
        DEMOLITIONIST: 'demolitionistman'
    }
};

export function getCharacterTexture(character, variant = '') {
    const characterKey = character.toLowerCase();
    return CHARACTER_VARIANT_TEXTURES[characterKey]?.[variant.toUpperCase()] ?? characterKey;
}