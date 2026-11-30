(function (host) {
    'use strict';

    // The first encounter is the reference for movement and impact timing.
    const MOVE_MS = 250;
    const TURN_MS = 190;
    const DEATH_FADE_MS = 950;
    const JOURNEY_FADE_MS = 950;
    const SPEECH_FAST_RATE = 2.6;
    const WAIT_MS = 12000;
    const CACHE_LIMIT = 64;
    const VOICE = 'en/en-us';
    const profiles = Object.freeze(Object.fromEntries(Object.entries({
        beholder:     { pitch: 42, speed: 175, amplitude: 92, variant: 'm3' },
        'character-1': { pitch: 48, speed: 168, amplitude: 94, variant: 'm1' },
        'character-2': { pitch: 64, speed: 183, amplitude: 90, variant: 'f2' },
        'character-3': { pitch: 55, speed: 194, amplitude: 93, variant: 'm5' },
        vampire:      { pitch: 29, speed: 146, amplitude: 96, variant: 'm4' },
        'black-goo':   { pitch: 24, speed: 137, amplitude: 91, variant: 'croak' },
        'white-goo':   { pitch: 72, speed: 161, amplitude: 88, variant: 'f4' },
        narrator:     { pitch: 50, speed: 172, amplitude: 89, variant: 'm2' },
        prowler:      { pitch: 34, speed: 188, amplitude: 95, variant: 'm6' },
        warden:       { pitch: 38, speed: 154, amplitude: 98, variant: 'm7' },
        hexer:        { pitch: 68, speed: 179, amplitude: 90, variant: 'f3' },
    }).map(([id, options]) => [id, Object.freeze(options)])));

    function voiceFor(id = 'narrator') {
        const name = String(id || 'narrator');
        if (Object.hasOwn(profiles, name)) return { ...profiles[name] };
        // An authored new character keeps a stable voice without extra setup.
        let hash = 2166136261;
        for (const character of name) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
        const variants = ['m1', 'm2', 'm4', 'm5', 'm6', 'm7', 'f1', 'f2', 'f3', 'f4', 'f5'];
        return { pitch: 30 + hash % 45, speed: 145 + (hash >>> 8) % 50, amplitude: 92, variant: variants[hash % variants.length] };
    }

    function progress(value) {
        return Math.max(0, Math.min(1, Number(value) || 0));
    }

    function ease(value) {
        const amount = progress(value);
        return amount < 0.5 ? 2 * amount * amount : 1 - ((-2 * amount + 2) ** 2) / 2;
    }

    function cameraBob(type, value, reduced = false) {
        const amount = progress(value);
        if (reduced || amount === 0 || amount === 1) return 0;
        if (type === 'move') return -Math.sin(amount * Math.PI) * 12;
        if (type === 'turn') return Math.sin(amount * Math.PI * 2) * 2;
        return 0;
    }

    const document = host.document || globalThis.document;
    const cache = new Map();
    let audio = null;
    let unlocked = false;
    let unlocking = null;
    let voiceLoading = null;
    let voiceReady = false;
    let current = null;
    let previous = null;
    let blocked = false;
    let serial = 0;

    // Resolve every audio error, including a callback that never arrives. Text
    // and dialogue controls are managed by each game and never depend on audio.
    function bounded(work, fallback, request = null, milliseconds = WAIT_MS) {
        return new Promise(resolve => {
            let finished = false;
            let timer;
            const cancel = () => finish(fallback);
            function finish(value) {
                if (finished) return;
                finished = true;
                clearTimeout(timer);
                request?.cancel.delete(cancel);
                resolve(value);
            }
            timer = setTimeout(cancel, milliseconds);
            request?.cancel.add(cancel);
            try { work(finish); } catch { finish(fallback); }
        });
    }

    function isCurrent(request) {
        return current === request && request.serial === serial && !blocked && !document?.hidden;
    }

    function releaseSource(request) {
        clearTimeout(request.endTimer);
        for(const node of request.nodes || []) { try { node.disconnect(); } catch {} }
        request.nodes = null;
        if (!request.source) return;
        const source = request.source;
        request.source = null;
        request.playing = false;
        source.onended = null;
        source.onerror = null;
        try { source.pause(); source.removeAttribute('src'); source.load(); } catch { /* A failed start may not load. */ }
        if(request.url) { host.URL.revokeObjectURL(request.url); request.url = null; }
    }

    function finish(request, status) {
        if (request.settled) return;
        request.settled = true;
        releaseSource(request);
        for (const cancel of [...request.cancel]) cancel();
        if (current === request) current = null;
        request.resolve({ status });
    }

    function stop() {
        serial += 1;
        if (current) finish(current, 'cancelled');
        previous = null;
    }

    async function ensureVoice() {
        const engine = host.meSpeak;
        if (!engine?.loadVoice || !engine?.speak) return false;
        if (voiceReady || engine.isVoiceLoaded?.(VOICE)) return true;
        if (!voiceLoading) {
            voiceLoading = bounded(done => engine.loadVoice(VOICE, success => done(Boolean(success))), false);
        }
        const pending = voiceLoading;
        const ready = await pending;
        if (voiceLoading === pending) voiceLoading = null;
        if (ready) voiceReady = true;
        return ready;
    }

    function streamBytes(stream) {
        if (Object.prototype.toString.call(stream) === '[object ArrayBuffer]') return stream.slice(0);
        if (ArrayBuffer.isView(stream)) return stream.buffer.slice(stream.byteOffset, stream.byteOffset + stream.byteLength);
        if (Array.isArray(stream)) return new Uint8Array(stream).buffer;
        return null;
    }

    async function prepare(request) {
        if (cache.has(request.key)) {
            const prepared = cache.get(request.key);
            cache.delete(request.key);
            cache.set(request.key, prepared);
            return prepared;
        }
        if (!await ensureVoice() || !isCurrent(request)) return null;
        const stream = await bounded(done => {
            const id = host.meSpeak.speak(request.text, { ...request.options, rawdata: true }, (success, _id, data) => done(success ? data : null));
            if (!id) done(null);
        }, null, request);
        if (!stream || !isCurrent(request)) return null;
        const bytes = streamBytes(stream);
        if (!bytes?.byteLength) return null;
        const buffer = await bounded(done => {
            // Decoding can detach its input; keep the WAV bytes for playback.
            const decoding = audio.decodeAudioData(bytes.slice(0), done, () => done(null));
            if (decoding?.then) decoding.then(done, () => done(null));
        }, null, request);
        if (!buffer || !isCurrent(request)) return null;
        const prepared = { bytes, duration: buffer.duration };
        cache.set(request.key, prepared);
        if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
        return prepared;
    }

    async function run(request) {
        if (request.started || !isCurrent(request) || !unlocked) return;
        request.started = true;
        try {
            const prepared = await prepare(request);
            if (!isCurrent(request)) return;
            if (!prepared || audio?.state !== 'running' || !host.Audio) {
                finish(request, 'unavailable');
                return;
            }
            const source = new host.Audio();
            request.source = source;
            request.url = host.URL.createObjectURL(new host.Blob([prepared.bytes], { type: 'audio/wav' }));
            source.src = request.url;
            source.preload = 'auto';
            // BufferSource changes pitch with speed. Media playback time-stretches
            // the same voice, as in the original Beholder encounter.
            source.preservesPitch = true;
            source.mozPreservesPitch = true;
            source.webkitPreservesPitch = true;
            source.playbackRate = request.rate || 1;
            if(request.muffled) {
                source.volume = 0.75;
                if(audio.createMediaElementSource && audio.createBiquadFilter) {
                    const input = audio.createMediaElementSource(source);
                    const filter = audio.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.value = 650;
                    filter.Q.value = 0.7;
                    input.connect(filter);
                    filter.connect(audio.destination);
                    request.nodes = [input, filter];
                }
            }
            source.onended = () => finish(request, 'ended');
            source.onerror = () => { cache.delete(request.key); finish(request, 'unavailable'); };
            const started = await bounded(done => {
                const playing = source.play();
                if(playing?.then) playing.then(() => done(true), () => done(false));
                else done(true);
            }, false, request);
            if(!isCurrent(request)) return;
            if(!started) { cache.delete(request.key); finish(request, 'unavailable'); return; }
            const duration = Number.isFinite(prepared.duration) ? prepared.duration * 1000 : 30000;
            request.endTimer = setTimeout(() => finish(request, 'ended'), Math.max(1500, duration + 1500));
            request.playing = true;
            request.playbackInfo = { duration: prepared.duration };
            for(const listener of request.startListeners) listener(request.playbackInfo);
            request.startListeners.clear();
        } catch {
            // Failed decodes or starts must not create a permanently bad cache.
            cache.delete(request.key);
            finish(request, 'unavailable');
        }
    }

    function unlock() {
        if (document?.hidden) return Promise.resolve(false);
        blocked = false;
        if (unlocked && audio?.state === 'running') {
            if (current) void run(current);
            return Promise.resolve(true);
        }
        if (unlocking) return unlocking;
        try {
            const AudioContext = host.AudioContext || host.webkitAudioContext;
            if (!AudioContext) {
                if (current) finish(current, 'unavailable');
                return Promise.resolve(false);
            }
            if (!audio || audio.state === 'closed') audio = new AudioContext();
            // Call resume during the actual gesture, before any awaited work.
            const resuming = audio.state === 'running' ? null : audio.resume();
            unlocking = bounded(done => {
                if (resuming?.then) resuming.then(() => done(audio.state === 'running'), () => done(false));
                else done(audio.state === 'running');
            }, false).then(ready => {
                unlocking = null;
                unlocked = ready;
                if (current) {
                    if (ready) void run(current);
                    else finish(current, 'unavailable');
                }
                return ready;
            });
            return unlocking;
        } catch {
            unlocked = false;
            if (current) finish(current, 'unavailable');
            return Promise.resolve(false);
        }
    }

    function say(text, speaker = 'narrator', { onStart, muffled = false } = {}) {
        const line = String(text ?? '').trim();
        if (!line) {
            stop();
            return Promise.resolve({ status: 'empty' });
        }
        const id = String(speaker || 'narrator');
        const options = { voice: VOICE, ...voiceFor(id) };
        const key = JSON.stringify([line, options, muffled]);
        if (previous?.key === key) {
            if(typeof onStart === 'function') {
                if(previous.playing) onStart(previous.playbackInfo);
                else if(!previous.settled) previous.startListeners.add(onStart);
            }
            return previous.promise;
        }
        stop();
        if (blocked || document?.hidden) return Promise.resolve({ status: 'cancelled' });
        let resolve;
        const promise = new Promise(settle => { resolve = settle; });
        current = { key, text: line, speaker: id, options, muffled, promise, resolve, serial, cancel: new Set(), startListeners: new Set(typeof onStart === 'function' ? [onStart] : []), started: false, playing: false, settled: false, source: null };
        previous = current;
        if (unlocked && audio?.state === 'running') void run(current);
        return promise;
    }

    const speech = Object.freeze({
        unlock,
        say,
        stop,
        accelerate(rate = SPEECH_FAST_RATE) {
            if(!current) return;
            current.rate = Math.max(1, Math.min(3, Number(rate) || 1));
            if(current.source) current.source.playbackRate = current.rate;
        },
        get activeSpeaker() { return current?.playing ? current.speaker : null; },
        get isSpeaking() { return Boolean(current?.playing); },
    });
    const standards = Object.freeze({ MOVE_MS, TURN_MS, DEATH_FADE_MS, JOURNEY_FADE_MS, SPEECH_FAST_RATE, ease, cameraBob, voiceFor, speech });
    host.DungeonStandards = standards;
    globalThis.DungeonStandards = standards;

    function pause() {
        blocked = true;
        stop();
    }
    function gesture(event) {
        if (event.isTrusted !== false) void unlock();
    }
    document?.addEventListener?.('pointerdown', gesture, { capture: true });
    document?.addEventListener?.('keydown', gesture, { capture: true });
    document?.addEventListener?.('visibilitychange', () => {
        if (document.hidden) pause();
        else blocked = false; // Returning never replays the interrupted line.
    });
    host.addEventListener?.('blur', pause);
    host.addEventListener?.('pagehide', pause);
    host.addEventListener?.('focus', () => { blocked = false; });
    host.addEventListener?.('message', event => {
        if (event.source !== host.parent || event.origin !== host.location?.origin) return;
        if (event.data?.type === 'professorbenjamin:blur') pause();
        if (event.data?.type === 'professorbenjamin:focus') blocked = false;
    });
})(typeof window === 'undefined' ? globalThis : window);
