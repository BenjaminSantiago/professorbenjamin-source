/* Reusable dungeon effects, music, uploaded clips and teacher-authored presets. */
(() => {
    "use strict";

    let context = null;
    let active = false;
    let generation = 0;
    const sources = new Set();
    const STORAGE_KEY = "doorless-dungeon.audio-presets.v1";
    const defaults = {
        footstep: { duration: 0.085, attack: 0, decay: 0.085, curve: 2.4, gain: 0.075, frequency: 420, filterType: "bandpass" },
        npc: { duration: 0.55, attack: 0, decay: 0.55, curve: 1.7, gain: 0.018, frequency: 180, filterType: "lowpass" },
        drop: { duration: 0.16, attack: 0, decay: 0.16, curve: 1.8, gain: 0.065, frequency: 2800, filterType: "lowpass" },
        explosion: { duration: 0.55, attack: 0, decay: 0.55, curve: 2.1, gain: 0.28, frequency: 900, filterType: "lowpass" },
        pickup: { duration: 0.16, attack: 0, decay: 0.16, curve: 2, gain: 0.14, frequency: 1800, filterType: "bandpass" },
        party: { duration: 1.1, attack: 0.01, decay: 0.7, curve: 2, gain: 0.12, frequency: 700, filterType: "lowpass" },
        opening: { duration: 0.9, attack: 0.01, decay: 0.7, curve: 2, gain: 0.10, frequency: 1200, filterType: "bandpass" },
        fuse: { duration: 0.35, attack: 0, decay: 0.035, curve: 1, gain: 0.04, frequency: 5500, filterType: "highpass" },
        building: { duration: 0.23, attack: 0, decay: 0.18, curve: 1.5, gain: 0.10, frequency: 1700, filterType: "bandpass" },
        doorAttack: { duration: 0.18, attack: 0, decay: 0.17, curve: 2.3, gain: 0.195, frequency: 220, filterType: "lowpass" },
        doorAttackNear: { duration: 0.22, attack: 0, decay: 0.21, curve: 2.3, gain: 0.117, frequency: 150, filterType: "lowpass" },
        doorAttackFar: { duration: 0.3, attack: 0.01, decay: 0.28, curve: 2.3, gain: 0.0585, frequency: 85, filterType: "lowpass" },
        vampireAppearance: { duration: 0.9, attack: 0.01, decay: 0.7, curve: 2, gain: 0.234, frequency: 150, filterType: "lowpass" },
        ambient: { duration: 1, attack: 0, decay: 1, curve: 1, gain: 0.18, frequency: 400, filterType: "lowpass" },
        vampire: { duration: 1, attack: 0, decay: 1, curve: 1, gain: 0.286, frequency: 400, filterType: "lowpass" },
    };
    const presets = {};
    let clips = {};
    const loops = new Map();
    const media = new Set();
    const blockedMedia = new Set();
    let buildTimer = null;
    let musicMode = "ambient";
    const isMusic = id => id === "ambient" || id === "vampire";

    function clampNumber(value, fallback, minimum, maximum) {
        const number = typeof value === "number" ? value : Number.NaN;
        return Math.min(maximum, Math.max(minimum, Number.isFinite(number) ? number : fallback));
    }

    function validatePreset(input, fallback = defaults.footstep) {
        const value = input && typeof input === "object" ? input : {};
        const duration = clampNumber(value.duration, fallback.duration, 0.04, 3);
        const attack = clampNumber(value.attack, fallback.attack, 0, duration - 0.005);
        return {
            duration,
            attack,
            decay: clampNumber(value.decay, fallback.decay, 0.005, duration - attack),
            curve: clampNumber(value.curve, fallback.curve, 0.2, 5),
            gain: clampNumber(value.gain, fallback.gain, 0, 0.6),
            frequency: clampNumber(value.frequency, fallback.frequency, 40, 12000),
            filterType: ["lowpass", "bandpass", "highpass"].includes(value.filterType) ? value.filterType : fallback.filterType,
            enabled: value.enabled !== false,
        };
    }

    try {
        const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
        for (const id of Object.keys(defaults)) presets[id] = validatePreset(saved?.[id], defaults[id]);
    } catch { /* Storage may be unavailable in a private or restricted browser. */ }
    for (const id of Object.keys(defaults)) presets[id] ||= { ...defaults[id] };

    function getPresets() {
        return Object.fromEntries(Object.entries(presets).map(([id, preset]) => [id, { ...preset }]));
    }

    function setPreset(id, input) {
        if (!Object.hasOwn(defaults, id)) return null;
        presets[id] = validatePreset(input, defaults[id]);
        let persisted = false;
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
            persisted = true;
        } catch { /* The sound still applies for this session. */ }
        return { preset: { ...presets[id] }, persisted };
    }

    function resetPreset(id) {
        return Object.hasOwn(defaults, id) ? setPreset(id, defaults[id]) : null;
    }
    function applySettings(settings) {
        for(const id of Object.keys(defaults)) if(settings?.presets?.[id]) presets[id] = validatePreset(settings.presets[id], defaults[id]);
        clips = settings?.clips || {};
        return { presets: getPresets(), clips: { ...clips } };
    }
    async function loadSettings() {
        if(typeof fetch !== "function") return { presets: getPresets(), clips };
        const response = await fetch("/api/dungeon/audio", { cache: "no-store" });
        return response.ok ? applySettings(await response.json()) : { presets: getPresets(), clips };
    }
    const ready = loadSettings().catch(() => ({ presets: getPresets(), clips }));
    const channel = typeof window.BroadcastChannel === "function" ? new window.BroadcastChannel("dungeon-audio-settings") : null;
    if(channel) channel.onmessage = () => { stop(); loadSettings().catch(() => {}); };
    async function savePreset(id, input, removeClip = false) {
        const preset = validatePreset(input, defaults[id]);
        const response = await fetch("/api/dungeon/audio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: id, preset, removeClip }) });
        const settings = await response.json();
        if(!response.ok) throw new Error(settings.error || "Unable to save sound.");
        applySettings(settings);
        channel?.postMessage("changed");
        return { preset: presets[id], persisted: true };
    }
    async function uploadClip(id, file) {
        const form = new FormData(); form.set("event", id); form.set("file", file);
        const response = await fetch("/api/dungeon/audio", { method: "PUT", body: form });
        const settings = await response.json();
        if(!response.ok) throw new Error(settings.error || "Unable to upload sound.");
        applySettings(settings);
        channel?.postMessage("changed");
        return clips[id];
    }
    function unlock() {
        window.DungeonStandards.speech.unlock();
        blockedMedia.clear();
        try {
            if (!context) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (!AudioContextClass) return Promise.resolve(false);
                context = new AudioContextClass();
            }
            active = true;
            const token = generation;
            let resumed = null;
            // Resume only from the game’s real key/pointer handlers, never a frame.
            if (context.state === "suspended") {
                resumed = context.resume();
            }
            return Promise.resolve(resumed).then(() => token === generation && canPlay()).catch(() => false);
        } catch {
            active = false;
            return Promise.resolve(false);
        }
    }

    function canPlay() {
        return active && context && context.state === "running";
    }

    function track(source, nodes) {
        const entry = { source, nodes };
        sources.add(entry);
        source.onended = () => release(entry);
        return entry;
    }

    function release(entry) {
        sources.delete(entry);
        entry.source.onended = null;
        for (const node of [entry.source, ...entry.nodes]) {
            try { node.disconnect(); } catch { /* Already disconnected. */ }
        }
    }

    function noiseGraph(audioContext, preset) {
        const { duration, attack, decay, curve, gain: volume, frequency, filterType } = preset;
        const length = Math.max(1, Math.floor(audioContext.sampleRate * duration));
        const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let index = 0; index < length; index += 1) {
            const time = index / audioContext.sampleRate;
            const onset = attack > 0 ? Math.min(1, time / attack) : 1;
            const tail = Math.min(1, (duration - time) / decay) ** curve;
            samples[index] = (Math.random() * 2 - 1) * onset * tail;
        }
        const source = audioContext.createBufferSource();
        const filter = audioContext.createBiquadFilter();
        const gain = audioContext.createGain();
        filter.type = filterType;
        filter.frequency.value = Math.min(frequency, audioContext.sampleRate / 2 - 1);
        filter.Q.value = 0.7;
        gain.gain.value = volume;
        source.buffer = buffer;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(audioContext.destination);
        return { source, nodes: [filter, gain] };
    }

    function noise(preset) {
        if (!canPlay()) return;
        let entry = null;
        try {
            const { source, nodes } = noiseGraph(context, preset);
            entry = track(source, nodes);
            source.start();
        } catch {
            if (entry) release(entry);
        }
    }

    function step(secret = false, volumeScale = 1) {
        // Same envelope, filter, and walking volume as Igoe’s Beholder.
        if(presets.footstep.enabled === false) return;
        if(!canPlay()) return;
        if(clips.footstep) { playClip("footstep", false, secret ? 1.65 : 1, volumeScale); return; }
        const preset = { ...presets.footstep, gain: presets.footstep.gain * Math.max(0, Math.min(1, volumeScale)) };
        noise(secret ? { ...preset, frequency: Math.min(12000, Math.max(1600, preset.frequency * 3.5)), filterType: "bandpass" } : preset);
    }

    function drop() {
        event("drop");
    }

    function explode() {
        // A longer, bass-heavy burst, with headroom above the small drop sound.
        event("explosion");
    }

    function preview(input) {
        noise(validatePreset(input));
    }
    function melody(id) {
        const notes = id === "vampireAppearance" ? [130.81, 138.59, 65.41] : id === "party" ? [392, 523.25, 659.25, 783.99] : [329.63, 415.3, 622.25];
        notes.forEach((frequency, index) => {
            const oscillator = context.createOscillator(), gain = context.createGain();
            oscillator.type = id === "vampireAppearance" ? "sawtooth" : "triangle";
            oscillator.frequency.value = frequency;
            const at = context.currentTime + index * 0.16;
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(presets[id].gain * 0.65, at + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
            oscillator.connect(gain); gain.connect(context.destination);
            track(oscillator, [gain]); oscillator.start(at); oscillator.stop(at + 0.36);
        });
    }
    function playClip(id, loop = false, rate = 1, volumeScale = 1) {
        const clip = clips[id];
        if(!clip?.url || !/^\/api\/dungeon\/audio\?clip=/.test(clip.url)) return null;
        const sound = new Audio(clip.url);
        sound.loop = loop;
        sound.volume = presets[id].gain * Math.max(0, Math.min(1, volumeScale));
        sound.playbackRate = rate;
        sound.preservesPitch = false;
        media.add(sound);
        sound.onended = () => media.delete(sound);
        sound.play().catch(() => { sound.pause(); media.delete(sound); if(loops.get(id)?.sound === sound) loops.delete(id); blockedMedia.add(id); });
        return { stop() { sound.pause(); sound.removeAttribute("src"); sound.load(); media.delete(sound); }, sound };
    }
    function event(id) {
        if(!canPlay() || !presets[id] || presets[id].enabled === false) return;
        if(clips[id]) { playClip(id); return; }
        if(id === "party" || id === "opening" || id === "vampireAppearance") melody(id);
        else if(!isMusic(id)) noise(presets[id]);
    }
    function doorAttack(distance) { event(distance <= 4 ? "doorAttack" : distance <= 10 ? "doorAttackNear" : "doorAttackFar"); }
    function setLoop(id, wanted, speaking = false) {
        wanted = wanted && canPlay() && presets[id].enabled !== false;
        if(!wanted) { loops.get(id)?.stop(); loops.delete(id); return; }
        if(blockedMedia.has(id)) return;
        if(loops.has(id)) {
            const loop = loops.get(id);
            if(loop.sound && isMusic(id)) loop.sound.volume = presets[id].gain * (speaking || window.DungeonStandards.speech.isSpeaking ? 0.3 : 1);
            return;
        }
        if(clips[id]) { const loop = playClip(id, true, 1, isMusic(id) && (speaking || window.DungeonStandards.speech.isSpeaking) ? 0.3 : 1); if(loop) loops.set(id, loop); return; }
        if(isMusic(id)) return;
        if(id === "building") {
            let strike = 0;
            const tick = () => {
                if(!loops.has(id) || !canPlay()) return;
                noise(strike++ % 3 === 2 ? { ...presets.building, duration: 0.12, decay: 0.1, frequency: 240, filterType: "lowpass" } : presets.building);
                buildTimer = setTimeout(tick, 290);
            };
            loops.set(id, { stop() { clearTimeout(buildTimer); buildTimer = null; } });
            tick();
        } else {
            const { source, nodes } = noiseGraph(context, presets[id]);
            source.loop = true;
            const tracked = track(source, nodes);
            source.start();
            loops.set(id, { stop() { try { source.stop(); } catch {} release(tracked); } });
        }
    }
    function sync({ fuse = false, building = false, ambient = false, vampire = false, speaking = false } = {}) {
        musicMode = vampire ? "vampire" : ambient ? "ambient" : null;
        setLoop("fuse", fuse); setLoop("building", building);
        setLoop("ambient", musicMode === "ambient", speaking);
        setLoop("vampire", musicMode === "vampire", speaking);
    }

    async function exportWav(input) {
        const preset = validatePreset(input);
        const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!OfflineContext) throw new Error("This browser cannot export audio. Try Chrome, Edge, or Firefox.");
        const sampleRate = 44100;
        const offline = new OfflineContext(1, Math.ceil((preset.duration + 0.08) * sampleRate), sampleRate);
        const { source } = noiseGraph(offline, preset);
        source.start();
        const rendered = await offline.startRendering();
        const samples = rendered.getChannelData(0);
        const wav = new ArrayBuffer(44 + samples.length * 2);
        const view = new DataView(wav);
        function ascii(offset, text) {
            for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
        }
        ascii(0, "RIFF");
        view.setUint32(4, wav.byteLength - 8, true);
        ascii(8, "WAVE");
        ascii(12, "fmt ");
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        ascii(36, "data");
        view.setUint32(40, samples.length * 2, true);
        for (let index = 0; index < samples.length; index += 1) {
            const sample = Math.max(-1, Math.min(1, samples[index]));
            view.setInt16(44 + index * 2, sample * (sample < 0 ? 32768 : 32767), true);
        }
        return new Blob([wav], { type: "audio/wav" });
    }

    function call(text = "Hey.", speaker = "narrator", options = {}) {
        event("npc");
        return window.DungeonStandards.speech.say(text, speaker, options);
    }

    function stop() {
        window.DungeonStandards.speech.stop();
        active = false;
        generation += 1;
        for(const loop of loops.values()) loop.stop();
        loops.clear();
        for(const sound of media) { sound.pause(); sound.removeAttribute("src"); sound.load(); }
        media.clear();
        // Raw meSpeak work may finish later; generation prevents late playback.
        for (const entry of [...sources]) {
            try { entry.source.stop(); } catch { /* Source has already ended. */ }
            release(entry);
        }
    }

    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", stop);
    window.addEventListener("message", event => {
        if(event.source === window.parent && event.origin === window.location.origin && event.data?.type === "professorbenjamin:blur") stop();
    });
    for(const type of ["pointerdown", "keydown"]) document.addEventListener(type, event => {
        if(event.isTrusted === false || !document.getElementById("game")) return;
        unlock().then(allowed => { if(allowed && !document.hidden && musicMode) setLoop(musicMode, true); });
    }, { capture: true });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stop();
    });
    window.DungeonAudio = window.DoorlessAudio = Object.freeze({
        unlock, step, drop, explode, call, stop,
        getPresets, setPreset, resetPreset, validatePreset, preview, exportWav,
        event, doorAttack, sync, ready, loadSettings, savePreset, uploadClip, getClips: () => ({ ...clips }),
    });
})();
