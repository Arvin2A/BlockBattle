// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

// mp/mirror.js
// Online matches run the real GameScene on the server (see mp/authority.js).
// MirrorCapture walks that scene every frame and writes down what changed:
// objects, their positions/frames/text/colors, the camera and the sounds played.
// MirrorView rebuilds the same picture on each player's screen from those changes.
// Players never run game logic, they only see the result and send inputs.

import { getScreenShakeScale, hitParticlesEnabled } from '../ui/settings.js';
import { renderTextureKey } from '../combat/skins.js';

const ROOT = 0;
const LATE_SOUND_MS = 250;

const SUPPORTED_TYPES = new Set([
    'Image', 'Sprite', 'Text', 'Rectangle', 'Arc', 'Ellipse', 'Graphics', 'Container',
    'ParticleEmitter'
]);

const round = (value, places) => {
    const factor = 10 ** places;
    return Math.round((value ?? 0) * factor) / factor;
};

function serializeTextStyle(style) {
    return JSON.stringify({
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontStyle: style.fontStyle,
        backgroundColor: style.backgroundColor,
        color: style.color,
        stroke: style.stroke,
        strokeThickness: style.strokeThickness,
        shadow: {
            offsetX: style.shadowOffsetX,
            offsetY: style.shadowOffsetY,
            color: style.shadowColor,
            blur: style.shadowBlur,
            stroke: style.shadowStroke,
            fill: style.shadowFill
        },
        align: style.align,
        maxLines: style.maxLines,
        fixedWidth: style.fixedWidth,
        fixedHeight: style.fixedHeight,
        baselineX: style.baselineX,
        baselineY: style.baselineY,
        wordWrap: {
            width: style.wordWrapWidth,
            useAdvancedWrap: style.wordWrapUseAdvanced
        }
    });
}

function addShapeStyle(state, obj) {
    if (obj.isFilled) {
        state.fi = 1;
    } else {
        state.fi = 0;
    }
    state.fc = obj.fillColor;
    state.fa = round(obj.fillAlpha, 3);
    if (obj.isStroked) {
        state.si = 1;
    } else {
        state.si = 0;
    }
    state.sc = obj.strokeColor;
    state.sa = round(obj.strokeAlpha, 3);
    state.lw = obj.lineWidth;
}

// Everything the client needs to draw one object, as short keys so frames stay small.
function serialize(obj) {
    let vValue;
    if (obj.visible) {
        vValue = 1;
    } else {
        vValue = 0;
    }
    const state = {
        ty: obj.type,
        x: round(obj.x, 2),
        y: round(obj.y, 2),
        r: round(obj.rotation, 4),
        sx: round(obj.scaleX, 4),
        sy: round(obj.scaleY, 4),
        a: round(obj.alpha, 3),
        v: vValue,
        d: obj.depth ?? 0,
        cf: obj.cameraFilter ?? 0,
        sfx: obj.scrollFactorX ?? 1,
        sfy: obj.scrollFactorY ?? 1
    };
    if ('originX' in obj && obj.type !== 'Container') {
        state.ox = round(obj.originX, 4);
        state.oy = round(obj.originY, 4);
    }
    if ('flipX' in obj) {
        if (obj.flipX) {
            state.fx = 1;
        } else {
            state.fx = 0;
        }
        if (obj.flipY) {
            state.fy = 1;
        } else {
            state.fy = 0;
        }
    }
    if (obj.hitParticle) state.hp = 1;
    if ('blendMode' in obj && typeof obj.blendMode === 'number') {
        state.bm = obj.blendMode;
    }
    if ('tintTopLeft' in obj) {
        state.tn = `${obj.tintTopLeft},${obj.tintTopRight},${obj.tintBottomLeft},${obj.tintBottomRight},${obj.tintMode ?? 0}`;
    }

    switch (obj.type) {
        case 'Image':
        case 'Sprite':
            if ((obj.skin || obj.glassOwner) && obj.texture) {
                state.k = renderTextureKey(obj, obj.texture.key);
            } else {
                state.k = obj.texture?.key;
            }
            state.f = obj.frame?.name;
            if (obj.isCropped) {
                state.cr = `${obj._crop.x},${obj._crop.y},${obj._crop.width},${obj._crop.height}`;
            } else {
                state.cr = '';
            }
            break;
        case 'Text':
            state.tx = obj.text;
            state.st = serializeTextStyle(obj.style);
            state.pd = `${obj.padding.left},${obj.padding.right},${obj.padding.top},${obj.padding.bottom}`;
            state.ls = obj.lineSpacing;
            break;
        case 'Rectangle':
        case 'Ellipse':
            state.w = round(obj.width, 2);
            state.h = round(obj.height, 2);
            addShapeStyle(state, obj);
            break;
        case 'Arc':
            state.rad = round(obj.radius, 2);
            state.as = round(obj.startAngle, 3);
            state.ae = round(obj.endAngle, 3);
            if (obj.anticlockwise) {
                state.ac = 1;
            } else {
                state.ac = 0;
            }
            addShapeStyle(state, obj);
            break;
        case 'Graphics':
            state.cb = JSON.stringify(obj.commandBuffer);
            break;
        // Particles are cosmetic, so players run their own emitter from the
        // same config and only follow its position and on/off/rate.
        case 'ParticleEmitter':
            state.k = obj.texture?.key;
            state.pc = JSON.stringify(obj.config);
            if (obj.emitting) {
                state.em = 1;
            } else {
                state.em = 0;
            }
            state.fq = obj.frequency;
            state.qt = obj.quantity;
            break;
    }
    return state;
}

// ---------------------------------------------------------------------------
// Server side (authority)
// ---------------------------------------------------------------------------

export class MirrorCapture {
    constructor(scene) {
        this.scene = scene;
        this.ids = new WeakMap();
        this.nextId = 1;
        this.lastStates = new Map();
        this.lastOrders = new Map();
        this.lastCamera = '';
        this.frame = 0;
        this.fullFrameWanted = false;
        this.warnedTypes = new Set();
        this.sounds = new SoundCapture(scene.sound);
    }

    idOf(obj) {
        let id = this.ids.get(obj);
        if (!id) {
            id = this.nextId++;
            this.ids.set(obj, id);
        }
        return id;
    }

    requestFullFrame() {
        this.fullFrameWanted = true;
    }

    // Returns this frame's changes, or null when nothing changed at all.
    capture() {
        const full = this.fullFrameWanted;
        this.fullFrameWanted = false;
        const created = {};
        const updated = {};
        const orders = {};
        const seen = new Set();
        let hasChanges = false;

        const walk = (list, parentId) => {
            const ids = [];
            for (const obj of list) {
                if (!SUPPORTED_TYPES.has(obj.type)) {
                    if (!this.warnedTypes.has(obj.type)) {
                        this.warnedTypes.add(obj.type);
                        console.warn(`[mirror] ${obj.type} objects are not sent to players yet`);
                    }
                    continue;
                }
                const id = this.idOf(obj);
                ids.push(id);
                seen.add(id);

                const state = serialize(obj);
                state.p = parentId;
                const previous = this.lastStates.get(id);
                if (!previous || full) {
                    created[id] = state;
                    hasChanges = true;
                } else {
                    let changes = null;
                    for (const key in state) {
                        if (state[key] !== previous[key]) {
                            changes ??= {};
                            changes[key] = state[key];
                        }
                    }
                    if (changes) {
                        updated[id] = changes;
                        hasChanges = true;
                    }
                }
                this.lastStates.set(id, state);

                if (obj.type === 'Container') walk(obj.list, id);
            }
            const orderKey = ids.join(',');
            if (full || this.lastOrders.get(parentId) !== orderKey) {
                this.lastOrders.set(parentId, orderKey);
                orders[parentId] = ids;
                hasChanges = true;
            }
        };
        walk(this.scene.children.list, ROOT);

        const destroyed = [];
        for (const id of this.lastStates.keys()) {
            if (seen.has(id)) continue;
            destroyed.push(id);
            this.lastStates.delete(id);
            this.lastOrders.delete(id);
        }

        const cam = this.scene.cameras.main;
        const shake = this.scene.shakeOffset ?? { x: 0, y: 0 };
        const camera = [round(cam.scrollX, 2), round(cam.scrollY, 2), round(cam.zoom, 4), round(shake.x, 2), round(shake.y, 2)];
        const cameraKey = camera.join(',');
        const cameraChanged = full || cameraKey !== this.lastCamera;
        this.lastCamera = cameraKey;

        const sounds = this.sounds.drain();

        if (!hasChanges && !destroyed.length && !cameraChanged && !sounds.length) {
            return null;
        }

        const message = { t: 'm', f: this.frame++ };
        if (full) message.k = 1;
        if (Object.keys(created).length) message.c = created;
        if (Object.keys(updated).length) message.u = updated;
        if (destroyed.length) message.d = destroyed;
        if (Object.keys(orders).length) message.o = orders;
        if (cameraChanged) message.cam = camera;
        if (sounds.length) message.snd = sounds;
        return message;
    }
}

const SOUND_CONFIG_KEYS = ['volume', 'rate', 'detune', 'loop', 'delay', 'seek', 'mute'];

function pickSoundConfig(config) {
    if (!config || typeof config !== 'object') return undefined;
    const picked = {};
    for (const key of SOUND_CONFIG_KEYS) {
        if (key in config) picked[key] = config[key];
    }
    if (Object.keys(picked).length) {
        return picked;
    }
    return undefined;
}

// Records every sound call the game makes so players hear them too.
class SoundCapture {
    constructor(manager) {
        this.ops = [];
        this.nextId = 1;
        let insideOneShot = 0;

        const originalPlay = manager.play.bind(manager);
        const originalAdd = manager.add.bind(manager);

        // sound.play(key) is a fire-and-forget one-shot.
        manager.play = (key, extra) => {
            this.ops.push({ o: 'play1', k: key, c: pickSoundConfig(extra) });
            insideOneShot++;
            try {
                return originalPlay(key, extra);
            } finally {
                insideOneShot--;
            }
        };

        // sound.add(key) returns a sound the game controls (loops, chainsaw...).
        manager.add = (key, config) => {
            const sound = originalAdd(key, config);
            if (insideOneShot) return sound;
            const id = this.nextId++;
            this.ops.push({ o: 'add', id, k: key, c: pickSoundConfig(config) });
            this.wrapSound(sound, id);
            return sound;
        };

        for (const method of ['stopAll', 'pauseAll', 'resumeAll']) {
            const original = manager[method].bind(manager);
            manager[method] = (...args) => {
                this.ops.push({ o: method });
                return original(...args);
            };
        }
        const originalStopByKey = manager.stopByKey.bind(manager);
        manager.stopByKey = key => {
            this.ops.push({ o: 'stopKey', k: key });
            return originalStopByKey(key);
        };
    }

    wrapSound(sound, id) {
        for (const method of ['play', 'stop', 'pause', 'resume']) {
            const original = sound[method].bind(sound);
            sound[method] = (...args) => {
                let config;
                if (method === 'play') {
                    let pickSoundConfigArg;
                    if (typeof args[0] === 'object') {
                        pickSoundConfigArg = args[0];
                    } else {
                        pickSoundConfigArg = args[1];
                    }
                    config = pickSoundConfig(pickSoundConfigArg);
                } else {
                    config = undefined;
                }
                this.ops.push({ o: method, id, c: config });
                return original(...args);
            };
        }
        const setters = { setRate: 'rate', setVolume: 'volume', setDetune: 'detune', setLoop: 'loop' };
        for (const [method, op] of Object.entries(setters)) {
            if (typeof sound[method] !== 'function') continue;
            const original = sound[method].bind(sound);
            sound[method] = value => {
                this.ops.push({ o: op, id, v: value });
                return original(value);
            };
        }
        const originalDestroy = sound.destroy.bind(sound);
        sound.destroy = () => {
            this.ops.push({ o: 'destroy', id });
            return originalDestroy();
        };
    }

    drain() {
        const ops = this.ops;
        this.ops = [];
        return ops;
    }
}

// ---------------------------------------------------------------------------
// Player side
// ---------------------------------------------------------------------------

export class MirrorView {
    // The scene needs the same camera setup as GameScene: main camera first,
    // then a second "hudCam", so the camera ignore filters line up.
    constructor(scene) {
        this.scene = scene;
        this.objects = new Map();
        this.sounds = new Map();
        this.lastFrame = -1;
        this.keyFrames = new Map();
        this.pendingUpdates = new Map();
        this.destroyedIds = new Set();
        this.orderFrames = new Map();
        this.cameraFrame = -1;
        this.soundFrames = new Map();
        this.nextSoundFrame = null;
        this.createdFrames = new Map();
        this.awaitingFullFrame = false;
    }

    expectFullFrame() {
        this.awaitingFullFrame = true;
    }

    catchUpTo(message) {
        const frame = message.f;
        const kept = new Set(Object.keys(message.c ?? {}).map(Number));
        for (const id of [...this.objects.keys()]) {
            if (kept.has(id) || (this.createdFrames.get(id) ?? -1) >= frame) continue;
            this.destroyedIds.add(id);
            this.pendingUpdates.delete(id);
            this.keyFrames.delete(id);
            this.createdFrames.delete(id);
            this.destroy(id);
        }
        for (const sound of this.sounds.values()) {
            if (sound.loop) sound.stop();
        }
        this.soundFrames.clear();
        this.nextSoundFrame = frame;
    }

    get(id) {
        return this.objects.get(id) ?? null;
    }

    apply(message) {
        const frame = message.f;
        if (message.k && this.awaitingFullFrame) {
            this.awaitingFullFrame = false;
            this.catchUpTo(message);
        }
        this.lastFrame = Math.max(this.lastFrame, frame);

        if (message.d) {
            for (const id of message.d) {
                this.destroyedIds.add(id);
                this.pendingUpdates.delete(id);
                this.keyFrames.delete(id);
                this.createdFrames.delete(id);
                this.destroy(id);
            }
        }

        const parents = [];
        if (message.c) {
            for (const [key, state] of Object.entries(message.c)) {
                const id = Number(key);
                const existing = this.objects.get(id);
                if (existing) {
                    if (message.k) this.applyNewer(id, existing, state, frame, parents);
                    continue;
                }
                if (this.destroyedIds.has(id)) continue;
                const obj = this.create(state);
                if (!obj) continue;
                this.objects.set(id, obj);
                this.createdFrames.set(id, frame);
                this.keyFrames.set(id, {});
                this.applyNewer(id, obj, state, frame, parents);
                this.applyPending(id, obj, parents);
            }
        }
        if (message.u) {
            for (const [key, changes] of Object.entries(message.u)) {
                const id = Number(key);
                const obj = this.objects.get(id);
                if (obj) {
                    this.applyNewer(id, obj, changes, frame, parents);
                } else if (!this.destroyedIds.has(id)) {
                    this.holdPending(id, changes, frame);
                }
            }
        }
        for (const [obj, parentId] of parents) this.setParent(obj, parentId);

        if (message.o) {
            for (const [key, ids] of Object.entries(message.o)) {
                const parentId = Number(key);
                if ((this.orderFrames.get(parentId) ?? -1) >= frame) continue;
                this.orderFrames.set(parentId, frame);
                this.reorder(parentId, ids);
            }
        }

        if (message.cam && frame > this.cameraFrame) {
            this.cameraFrame = frame;
            const cam = this.scene.cameras.main;
            const calm = 1 - getScreenShakeScale();
            cam.scrollX = message.cam[0] - (message.cam[3] ?? 0) * calm;
            cam.scrollY = message.cam[1] - (message.cam[4] ?? 0) * calm;
            cam.setZoom(message.cam[2]);
        }

        this.queueSounds(frame, message.snd ?? null);
    }

    applyNewer(id, obj, changes, frame, parents) {
        const stamps = this.keyFrames.get(id);
        let newer = null;
        for (const key in changes) {
            if ((stamps[key] ?? -1) >= frame) continue;
            stamps[key] = frame;
            newer ??= {};
            newer[key] = changes[key];
        }
        if (!newer) return;
        this.applyState(obj, newer);
        if ('p' in newer) parents.push([obj, newer.p]);
    }

    holdPending(id, changes, frame) {
        let pending = this.pendingUpdates.get(id);
        if (!pending) {
            pending = {};
            this.pendingUpdates.set(id, pending);
        }
        for (const key in changes) {
            if ((pending[key]?.frame ?? -1) < frame) pending[key] = { value: changes[key], frame };
        }
    }

    applyPending(id, obj, parents) {
        const pending = this.pendingUpdates.get(id);
        if (!pending) return;
        this.pendingUpdates.delete(id);
        for (const [key, { value, frame }] of Object.entries(pending)) {
            this.applyNewer(id, obj, { [key]: value }, frame, parents);
        }
    }

    queueSounds(frame, ops) {
        if (this.nextSoundFrame === null) this.nextSoundFrame = frame;
        if (frame < this.nextSoundFrame) return;
        this.soundFrames.set(frame, { ops, appliedAt: performance.now() });
        const now = performance.now();
        while (this.soundFrames.has(this.nextSoundFrame)) {
            const { ops: frameOps, appliedAt } = this.soundFrames.get(this.nextSoundFrame);
            this.soundFrames.delete(this.nextSoundFrame);
            this.nextSoundFrame++;
            if (!frameOps) continue;
            const late = now - appliedAt > LATE_SOUND_MS;
            for (const op of frameOps) {
                if (late && op.o === 'play1') continue;
                this.playSound(op);
            }
        }
    }

    create(state) {
        const add = this.scene.add;
        switch (state.ty) {
            case 'Image':
            case 'Sprite':
                return add.image(0, 0, this.textureKey(state.k), state.f);
            case 'Text':
                return add.text(0, 0, '');
            case 'Rectangle':
                return add.rectangle(0, 0, state.w, state.h);
            case 'Ellipse':
                return add.ellipse(0, 0, state.w, state.h);
            case 'Arc':
                return add.arc(0, 0, state.rad, state.as, state.ae, Boolean(state.ac));
            case 'Graphics':
                return add.graphics();
            case 'Container':
                return add.container(0, 0);
            case 'ParticleEmitter':
                return add.particles(0, 0, this.textureKey(state.k), JSON.parse(state.pc));
            default:
                return null;
        }
    }

    textureKey(key) {
        if (this.scene.textures.exists(key)) {
            return key;
        }
        return '__MISSING';
    }

    applyState(obj, s) {
        if ('x' in s) obj.x = s.x;
        if ('y' in s) obj.y = s.y;
        if ('r' in s) obj.rotation = s.r;
        if ('sx' in s) obj.scaleX = s.sx;
        if ('sy' in s) obj.scaleY = s.sy;
        if ('a' in s) obj.alpha = s.a;
        if ('hp' in s) obj.hitParticle = true;
        if ('v' in s) obj.visible = Boolean(s.v) && !(obj.hitParticle && !hitParticlesEnabled());
        if ('d' in s) obj.setDepth(s.d);
        if ('cf' in s) obj.cameraFilter = s.cf;
        if ('sfx' in s) obj.scrollFactorX = s.sfx;
        if ('sfy' in s) obj.scrollFactorY = s.sfy;
        if ('fx' in s) obj.flipX = Boolean(s.fx);
        if ('fy' in s) obj.flipY = Boolean(s.fy);
        if ('bm' in s) obj.setBlendMode(s.bm);

        if ('k' in s || 'f' in s) {
            let key;
            if ('k' in s) {
                key = this.textureKey(s.k);
            } else {
                key = obj.texture.key;
            }
            let frame;
            if ('f' in s) {
                frame = s.f;
            } else {
                frame = obj.frame.name;
            }
            if (key !== obj.texture.key) {
                obj.setTexture(key, frame);
            } else if (frame !== obj.frame.name && obj.texture.has(frame)) {
                obj.setFrame(frame);
            }
        }
        if ('cr' in s) {
            if (s.cr) obj.setCrop(...s.cr.split(',').map(Number));
            else if (obj.isCropped) obj.setCrop();
        }
        if ('tn' in s) {
            const [tl, tr, bl, br, mode] = s.tn.split(',').map(Number);
            obj.setTint(tl, tr, bl, br);
            if (typeof obj.setTintMode === 'function') obj.setTintMode(mode);
        }

        if ('st' in s) obj.setStyle(JSON.parse(s.st));
        if ('pd' in s) {
            const [left, right, top, bottom] = s.pd.split(',').map(Number);
            obj.setPadding({ left, right, top, bottom });
        }
        if ('ls' in s) obj.setLineSpacing(s.ls);
        if ('tx' in s) obj.setText(s.tx);

        if ('w' in s || 'h' in s) {
            obj.setSize(s.w ?? obj.width, s.h ?? obj.height);
        }
        if ('rad' in s) obj.setRadius(s.rad);
        if ('as' in s) obj.setStartAngle(s.as);
        if ('ae' in s) obj.setEndAngle(s.ae);
        if ('ac' in s) obj.anticlockwise = Boolean(s.ac);
        if ('fi' in s || 'fc' in s || 'fa' in s) {
            let filled;
            if ('fi' in s) {
                filled = s.fi;
            } else {
                filled = obj.isFilled;
            }
            if (filled) {
                obj.setFillStyle(s.fc ?? obj.fillColor, s.fa ?? obj.fillAlpha);
            } else {
                obj.isFilled = false;
                if ('fc' in s) obj.fillColor = s.fc;
                if ('fa' in s) obj.fillAlpha = s.fa;
            }
        }
        if ('si' in s || 'sc' in s || 'sa' in s || 'lw' in s) {
            let stroked;
            if ('si' in s) {
                stroked = s.si;
            } else {
                stroked = obj.isStroked;
            }
            if (stroked) {
                obj.setStrokeStyle(s.lw ?? obj.lineWidth, s.sc ?? obj.strokeColor, s.sa ?? obj.strokeAlpha);
            } else {
                obj.isStroked = false;
            }
        }

        if ('cb' in s) obj.commandBuffer = JSON.parse(s.cb);

        if ('fq' in s || 'qt' in s) obj.setFrequency(s.fq ?? obj.frequency, s.qt ?? obj.quantity);
        if ('em' in s) {
            if (s.em) obj.start();
            else obj.stop();
        }

        // Setting the origin last keeps text/frame size changes from shifting it.
        if ('ox' in s || 'oy' in s) {
            obj.setOrigin(s.ox ?? obj.originX, s.oy ?? obj.originY);
        }
    }

    setParent(obj, parentId) {
        const current = obj.parentContainer ?? null;
        if (parentId === ROOT) {
            if (current) current.remove(obj);
            if (!obj.displayList) obj.addToDisplayList();
            return;
        }
        const parent = this.objects.get(parentId);
        if (parent && parent !== current) parent.add(obj);
    }

    // Matches the authority's child order. Root objects are then depth-sorted by
    // Phaser exactly like on the authority, since that sort is stable.
    reorder(parentId, ids) {
        const index = new Map();
        ids.forEach((id, position) => {
            const obj = this.objects.get(id);
            if (obj) index.set(obj, position);
        });
        const order = obj => index.get(obj) ?? Number.MAX_SAFE_INTEGER;
        if (parentId === ROOT) {
            this.scene.children.list.sort((a, b) => order(a) - order(b));
            this.scene.children.queueDepthSort();
            return;
        }
        const container = this.objects.get(parentId);
        container?.list.sort((a, b) => order(a) - order(b));
    }

    destroy(id) {
        const obj = this.objects.get(id);
        if (!obj) return;
        this.objects.delete(id);
        // Children get their own destroy/move entries, so don't take them down too.
        if (obj.type === 'Container') obj.removeAll(false);
        obj.destroy();
    }

    playSound(op) {
        const manager = this.scene.sound;
        try {
            switch (op.o) {
                case 'play1':
                    if (this.scene.cache.audio.exists(op.k)) manager.play(op.k, op.c);
                    break;
                case 'add':
                    if (this.scene.cache.audio.exists(op.k)) this.sounds.set(op.id, manager.add(op.k, op.c));
                    break;
                case 'play':
                    this.sounds.get(op.id)?.play(op.c);
                    break;
                case 'stop':
                case 'pause':
                case 'resume':
                    this.sounds.get(op.id)?.[op.o]();
                    break;
                case 'rate':
                    this.sounds.get(op.id)?.setRate(op.v);
                    break;
                case 'volume':
                    this.sounds.get(op.id)?.setVolume(op.v);
                    break;
                case 'detune':
                    this.sounds.get(op.id)?.setDetune(op.v);
                    break;
                case 'loop':
                    this.sounds.get(op.id)?.setLoop(op.v);
                    break;
                case 'destroy':
                    this.sounds.get(op.id)?.destroy();
                    this.sounds.delete(op.id);
                    break;
                case 'stopAll':
                case 'pauseAll':
                case 'resumeAll':
                    manager[op.o]();
                    break;
                case 'stopKey':
                    manager.stopByKey(op.k);
                    break;
            }
        } catch (error) {
            console.warn('[mirror] sound failed', op, error);
        }
    }

    shutdown() {
        for (const sound of this.sounds.values()) sound.destroy();
        this.sounds.clear();
        this.objects.clear();
        this.keyFrames.clear();
        this.pendingUpdates.clear();
        this.destroyedIds.clear();
        this.orderFrames.clear();
        this.soundFrames.clear();
    }
}
