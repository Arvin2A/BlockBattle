// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

export function fadeOutTo(scene, transition, duration = 200) {
    if (scene._fadeTransitionPending) return;

    scene._fadeTransitionPending = true;
    const camera = scene.cameras.main;
    camera.once('camerafadeoutcomplete', () => {
        scene._fadeTransitionPending = false;
        transition();
    });
    camera.fadeOut(duration, 0, 0, 0);
    scene.sound.play('hover2');

}

// Slides each group of objects in from whichever side of the screen it sits on.
// A group (like a button's box and label) moves as one piece, and groups
// arrive one after another. Returns how long the whole thing takes, in ms.
export function slideInFromSides(scene, groups, duration = 550, stagger = 90) {
    const width = scene.scale.width;
    let length = 0;
    groups.forEach((entry, index) => {
        let group;
        if (Array.isArray(entry)) {
            group = entry;
        } else {
            group = entry.objects;
        }
        const ease = entry.ease ?? 'Back.easeOut';
        const groupDuration = entry.duration ?? duration;
        length = Math.max(length, index * stagger + groupDuration);
        const fromLeft = group[0].getBounds().centerX < width / 2;
        for (const obj of group) {
            const targetX = obj.x;
            let xPart;
            if (fromLeft) {
                xPart = -width;
            } else {
                xPart = width;
            }
            obj.x = targetX + xPart;
            scene.tweens.add({ targets: obj, x: targetX, delay: index * stagger, duration: groupDuration, ease });
        }
    });
    return length;
}
