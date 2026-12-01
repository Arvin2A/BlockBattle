// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

// Checks player names against assets/inappropriate_words (one word or phrase
// per line). The browser and the server each load that file and pass its text
// to createNameFilter, so both sides block the same names.
// A line starting with * is caught anywhere in a name, however short it is.

// Words at least this long are also caught inside longer names ("xxWORDxx").
// Shorter ones only count as a whole word, so names like "glass" or "classic"
// aren't caught by a short word hiding inside them.
const MIN_HIDDEN_WORD_LENGTH = 6;
const MIN_GLUED_PART_LENGTH = 3;

// Ordinary words that happen to contain a listed word ("therapist").
// They're removed from a name before looking for hidden words.
const SAFE_WORDS = [
    'therapist', 'scraping', 'draping', 'trimming', 'brimming', 'thumping',
    'socialis', 'specialis', 'commercialis', 'provincialis', 'sclerotic',
    'scunthorpe', 'shiitake', 'shitake', 'chigger',
    'dickens', 'dickinson', 'dickson', 'dickey', 'dicker', 'benedick',
    'cocktail', 'cockatoo', 'cockatiel', 'cockpit', 'cockroach', 'cockney', 'cockle', 'cockerel',
    'cockade', 'cockamamie', 'cocky', 'cockier', 'cockiest', 'cockily', 'cockiness', 'cocksure', 'cockeyed',
    'peacock', 'hancock', 'hitchcock', 'woodcock', 'shuttlecock', 'gamecock', 'babcock', 'stopcock',
    'haycock', 'poppycock', 'weathercock', 'wadih', 'dihedral', 'dihydr', 'assess'
];

// Letters from other alphabets that look like English ones (an iota for an i).
// Names are folded to plain English letters with these, and anything else that
// isn't English is dropped (see toAsciiName).
const CONFUSABLES = {
    // Greek
    'α': 'a', 'β': 'b', 'γ': 'y', 'ε': 'e', 'η': 'n', 'ι': 'i', 'κ': 'k', 'μ': 'u', 'ν': 'v',
    'ο': 'o', 'ρ': 'p', 'σ': 'o', 'τ': 't', 'υ': 'u', 'χ': 'x', 'ω': 'w', 'ϲ': 'c',
    'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N',
    'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Υ': 'Y', 'Χ': 'X',
    // Cyrillic
    'а': 'a', 'в': 'b', 'г': 'r', 'д': 'd', 'е': 'e', 'з': '3', 'и': 'u', 'к': 'k', 'м': 'm',
    'н': 'h', 'о': 'o', 'п': 'n', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ь': 'b',
    'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ӏ': 'l', 'ԛ': 'q', 'ԝ': 'w',
    'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C',
    'Т': 'T', 'У': 'Y', 'Х': 'X', 'І': 'I', 'Ј': 'J', 'Ѕ': 'S', 'Ԁ': 'D', 'Ӏ': 'l',
    // Latin letters that don't lose their mark when accents are stripped
    'ı': 'i', 'ł': 'l', 'Ł': 'L', 'ø': 'o', 'Ø': 'O', 'đ': 'd', 'Đ': 'D', 'ħ': 'h', 'ŧ': 't',
    '¡': 'i', 'ß': 'ss', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE', 'ɡ': 'g', 'ǀ': 'l', 'ɪ': 'i'
};

// Plain English letters, digits and spaces only. Accents and fullwidth letters
// become normal ones, lookalikes from other alphabets become the English letter,
// and everything else (other scripts, emoji, invisible characters) is dropped.
export function toAsciiName(text) {
    return String(text ?? '')
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .replace(/[^\x00-\x7f]/g, char => CONFUSABLES[char] ?? '');
}

// Digits and symbols people swap in for letters. 1, l and | can each stand for
// an i or an l, so names are checked both ways.
const LOOKALIKES = {
    '0': 'o', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g',
    '@': 'a', '$': 's', '!': 'i', '+': 't'
};
const I_OR_L = /[1l|]/g;

function normalize(text, iOrL) {
    return toAsciiName(text)
        .toLowerCase()
        .replace(/[02-9@$!+]/g, char => LOOKALIKES[char])
        .replace(I_OR_L, iOrL);
}

const squash = text => text.replace(/[^a-z0-9]/g, '');

const WILD = '#';

function normalizeWild(text) {
    return toAsciiName(text)
        .toLowerCase()
        .replace(/[0-9*@$!+#%&|^~]/g, WILD)
        .replace(/[^a-z#]/g, ' ');
}

const squashWild = text => text.replace(/ /g, '');

const LOOSE_LETTERS = { g: '[gq]' };

function runPattern(text, wild, loose = false) {
    return text.replace(/(.)\1*/g, run => {
        const count = `{${run.length},}`;
        if (!'aeiou'.includes(run[0])) {
            if (loose) {
                return `(?:${LOOSE_LETTERS[run[0]] ?? run[0]}h*)${count}`;
            }
            return run[0] + count;
        }
        let choice;
        if (wild) {
            choice = `[${run[0]}${WILD}]`;
        } else {
            choice = run[0];
        }
        return choice + count + 'h*';
    });
}

function parseEntry(text) {
    return text.split(/(\{[^}]*\})/).filter(Boolean).map(piece => {
        if (piece.startsWith('{')) {
            return piece.slice(1, -1).split('|').map(alt => squash(normalize(alt, '$&')));
        }
        return [squash(normalize(piece, '$&'))];
    });
}

function entryPattern(pieces, wild, loose = false) {
    return pieces.map(alts => {
        if (alts.length === 1) {
            return runPattern(alts[0], wild, loose);
        }
        return `(?:${alts.map(alt => runPattern(alt, wild, loose)).join('|')})`;
    }).join('');
}

const PHRASE_FILLERS = [
    'a', 'an', 'the', 'is', 'are', 'r', 'so', 'such', 'da', 'all', 'every', 'them', 'those',
    'some', 'just', 'also', 'like', 'very', 'totally', 'being', 'kinda', 'lowkey', 'fr', 'big'
];
const PHRASE_GAP = `(?: ?(?:${PHRASE_FILLERS.join('|')}))* ?`;

function phrasePattern(line, iOrL) {
    const anchored = /\s\$$/.test(line);
    let body;
    if (anchored) {
        body = line.replace(/\s\$$/, '');
    } else {
        body = line;
    }
    const pieces = body.match(/\{[^}]*\}|[^\s{}]+/g) ?? [];
    const parts = pieces.map(piece => {
        let alts;
        if (piece.startsWith('{')) {
            alts = piece.slice(1, -1).split('|');
        } else {
            alts = [piece];
        }
        const options = alts.map(alt => alt.trim().split(/\s+/).filter(Boolean)
            .map(word => runPattern(normalize(word, iOrL).replace(/[^a-z]/g, ''), false))
            .join(' ?'));
        return `(?:${options.join('|')})`;
    });
    if (!parts.length) return null;
    let textValue;
    if (anchored) {
        textValue = '$';
    } else {
        textValue = '(?: |$)';
    }
    return new RegExp(`(?:^| )${parts.join(PHRASE_GAP)}s*${textValue}`);
}

function phraseText(name, iOrL) {
    const spaced = toAsciiName(name).replace(/([a-z])([A-Z])/g, '$1 $2');
    return normalize(spaced, iOrL).replace(/[^a-z]+/g, ' ').trim();
}

function firstLetters(line) {
    const body = line.replace(/^[\^*=\-&]+/, '');
    let alts;
    if (body.startsWith('{')) {
        alts = body.slice(1, body.indexOf('}')).split('|');
    } else {
        alts = [body];
    }
    return alts.map(alt => alt.trim()[0]?.toLowerCase()).filter(letter => /[a-z]/.test(letter ?? ''));
}

function createLowercaseFilter(lines) {
    if (!lines.length) return () => false;
    const isBlocked = createNameFilter(lines.join('\n'));
    const capitals = new Set(lines.flatMap(firstLetters).map(letter => letter.toUpperCase()));
    return name => isBlocked(toAsciiName(name).replace(/[A-Z]/g, letter => {
        if (capitals.has(letter)) {
            return '_';
        }
        return letter;
    }));
}

export function createNameFilter(wordListText) {
    const allLines = String(wordListText ?? '').split(/\r?\n/);
    const lowercaseOnly = createLowercaseFilter(allLines.filter(line => line.startsWith('~')).map(line => line.slice(1)));
    const wholeWords = [];
    const hiddenWords = [];
    const wildWholeWords = [];
    const wildHiddenWords = [];
    const endWords = [];
    const severeStartWords = [];
    const phrases = { i: [], l: [] };
    for (const rawLine of allLines.filter(line => !line.startsWith('~'))) {
        const severe = rawLine.startsWith('^');
        let line;
        if (severe) {
            line = rawLine.slice(1);
        } else {
            line = rawLine;
        }
        if (line.startsWith('&')) {
            for (const iOrL of ['i', 'l']) {
                const pattern = phrasePattern(line.slice(1).trim(), iOrL);
                if (pattern) phrases[iOrL].push(pattern);
            }
            continue;
        }
        const anywhere = line.startsWith('*');
        const wholeOnly = line.startsWith('=');
        const atEnd = line.startsWith('-');
        let parseEntryArg;
        if (anywhere || wholeOnly || atEnd) {
            parseEntryArg = line.slice(1);
        } else {
            parseEntryArg = line;
        }
        const pieces = parseEntry(parseEntryArg);
        const word = pieces.map(alts => alts[0]).join('');
        if (!word) continue;
        const hidden = !wholeOnly && !atEnd && (anywhere || word.length >= MIN_HIDDEN_WORD_LENGTH);
        let beforeVowel;
        if (/ass$/.test(word)) {
            beforeVowel = '(?![aeiou])';
        } else {
            beforeVowel = '';
        }
        const pattern = entryPattern(pieces, false, severe) + beforeVowel;
        // A plural s on the end still counts as the whole word.
        wholeWords.push(new RegExp(`^${pattern}s*$`));
        if (atEnd) endWords.push(new RegExp(`${pattern}s*$`));
        if (severe) severeStartWords.push(new RegExp(`^${pattern}`));
        if (hidden) hiddenWords.push(new RegExp(pattern));
        if (!pieces.some(alts => alts.some(alt => /[aeiou]/.test(alt)))) continue;
        const wild = entryPattern(pieces, true, severe) + beforeVowel;
        wildWholeWords.push(new RegExp(`^${wild}s*$`));
        if (hidden) wildHiddenWords.push(new RegExp(wild));
    }

    function hasWildWord(name) {
        const normalized = normalizeWild(name);
        const parts = normalized.split(/\s+/).filter(Boolean);
        const candidates = [squashWild(normalized), ...parts];
        for (let i = 0; i + 1 < parts.length; i++) {
            if (parts[i].length > 1 || parts[i + 1].length > 1) {
                candidates.push(parts[i] + WILD + parts[i + 1]);
                candidates.push(parts.slice(0, i + 1).join('') + WILD + parts.slice(i + 1).join(''));
            }
        }
        return candidates.some(candidate => {
            if (!candidate.includes(WILD)) return false;
            if (wildWholeWords.some(word => word.test(candidate))) return true;
            const unsafe = SAFE_WORDS.reduce((text, safe) => text.replaceAll(safe, ' '), candidate);
            return wildHiddenWords.some(word => word.test(unsafe));
        });
    }

    function checkName(name) {
        if (hasWildWord(name)) return true;
        const spaced = toAsciiName(name).replace(/([a-z])([A-Z])/g, '$1 $2');
        return ['i', 'l'].some(iOrL => {
            const normalized = normalize(name, iOrL);
            const whole = squash(normalized);
            if (!whole) return false;
            const camelParts = normalize(spaced, iOrL).split(/[^a-z0-9]+/).filter(part => part.length >= MIN_GLUED_PART_LENGTH);
            const parts = [...normalized.split(/[^a-z0-9]+/), ...camelParts].filter(Boolean);
            if ([whole, ...parts].some(candidate => wholeWords.some(word => word.test(candidate)))) return true;
            const unsafe = SAFE_WORDS.reduce((text, safe) => text.replaceAll(safe.replace(I_OR_L, iOrL), ' '), whole);
            return hiddenWords.some(word => word.test(unsafe));
        });
    }

    function hasEndWord(name) {
        if (!endWords.length) return false;
        const spaced = toAsciiName(name).replace(/([a-z])([A-Z])/g, '$1 $2');
        const lettersOnly = spaced.toLowerCase().split(/[^a-z]+/);
        return ['i', 'l'].some(iOrL => {
            const normalized = normalize(spaced, iOrL);
            const parts = [squash(normalized), ...normalized.split(/[^a-z0-9]+/), ...lettersOnly].filter(Boolean);
            return parts.some(part => {
                const unsafe = SAFE_WORDS.reduce((text, safe) => text.replaceAll(safe.replace(I_OR_L, iOrL), ' '), part);
                return endWords.some(word => word.test(unsafe));
            });
        });
    }

    function isWholeWord(text) {
        return ['i', 'l'].some(iOrL => {
            const whole = squash(normalize(text, iOrL));
            return Boolean(whole) && wholeWords.some(word => word.test(whole));
        });
    }

    function startsWithSevereWord(text) {
        return ['i', 'l'].some(iOrL => {
            const whole = squash(normalize(text, iOrL));
            return Boolean(whole) && severeStartWords.some(word => word.test(whole));
        });
    }

    function hasPhrase(name) {
        return ['i', 'l'].some(iOrL => {
            const text = phraseText(name, iOrL);
            return Boolean(text) && phrases[iOrL].some(pattern => pattern.test(text));
        });
    }

    return function isNameBlocked(name) {
        if (checkName(name) || hasEndWord(name) || hasPhrase(name) || lowercaseOnly(name)) return true;
        const { separate, glued } = swappedStarts(name);
        if (separate.some(([a, b]) => isWholeWord(a) || isWholeWord(b) || isWholeWord(`${a} ${b}`))) return true;
        return [...separate, ...glued].some(([a, b]) => startsWithSevereWord(a) || startsWithSevereWord(b));
    };
}

function splitWords(name) {
    return toAsciiName(name)
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .split(/[^a-zA-Z0-9@$!+|]+/)
        .filter(Boolean);
}

function startLength(word) {
    const letters = normalize(word, 'i');
    for (let i = 0; i < letters.length; i++) {
        if ('aeiou'.includes(letters[i]) || (i > 0 && letters[i] === 'y')) return i;
    }
    return -1;
}

function swapStarts(a, b) {
    const [startA, startB] = [startLength(a), startLength(b)];
    if (startA < 1 || startB < 1) return null;
    const [newA, newB] = [b.slice(0, startB) + a.slice(startA), a.slice(0, startA) + b.slice(startB)];
    if (newA.toLowerCase() === a.toLowerCase()) {
        return null;
    }
    return [newA, newB];
}

function swappedStarts(name) {
    const words = splitWords(name);
    const separate = [];
    for (let i = 0; i + 1 < words.length; i++) separate.push(swapStarts(words[i], words[i + 1]));
    const glued = [];
    let choiceValue;
    if (words.length > 1) {
        choiceValue = [...words, words.join('')];
    } else {
        choiceValue = words;
    }
    for (const word of choiceValue) {
        for (let cut = MIN_GLUED_PART_LENGTH; cut <= word.length - MIN_GLUED_PART_LENGTH; cut++) {
            glued.push(swapStarts(word.slice(0, cut), word.slice(cut)));
        }
    }
    return { separate: separate.filter(Boolean), glued: glued.filter(Boolean) };
}
