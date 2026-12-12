// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export const RELEASE_STAGES = [
    { label: "ALPHA", from: "2026-10-01" },
    { label: "PRE-ALPHA", from: "2026-06-01" },
    { label: "INDEV", from: "2026-04-29" }
];

export function stageStartsAt(label) {
    const stage = RELEASE_STAGES.find(each => each.label === label);
    if (!stage) return null;
    return new Date(`${stage.from}T00:00:00`).getTime();
}

export function joinedBeforeStage(createdAt, label) {
    const startsAt = stageStartsAt(label);
    if (startsAt === null) return true;
    return Number(createdAt) < startsAt;
}
