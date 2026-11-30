import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'

const runtime = fs.readFileSync(path.resolve('private/dungeons/shared/runtime.js'), 'utf8')

function harness(options = {}) {
    class Events {
        listeners = new Map()
        addEventListener(type, callback) {
            if (!this.listeners.has(type)) this.listeners.set(type, [])
            this.listeners.get(type).push(callback)
        }
        emit(type, fields = {}) {
            for (const callback of this.listeners.get(type) || []) callback({ type, ...fields })
        }
    }
    let now = 0, nextTimer = 0, nextJob = 0, loaded = false
    const timers = new Map(), loads = [], utterances = [], decodes = [], sources = [], contexts = [], nodes = []
    const document = new Events()
    document.hidden = false
    const window = new Events()
    window.document = document
    window.parent = { id: 'parent' }
    window.location = { origin: 'http://dungeon.test' }
    const later = callback => Promise.resolve().then(callback)
    const buffer = { duration: 0.5 }
    class AudioContext {
        state = 'suspended'
        destination = {}
        constructor() { contexts.push(this) }
        resume() {
            if (options.resumeFails) return Promise.reject(new Error('resume failed'))
            if (options.resumeHangs) return new Promise(() => {})
            this.state = 'running'
            return Promise.resolve()
        }
        decodeAudioData(bytes, success, failure) {
            decodes.push({ bytes, success, failure })
            if (options.decode === 'manual') return undefined
            if (options.decode === 'fail') return later(() => failure(new Error('bad wav')))
            return later(() => success(buffer))
        }
        createBufferSource() { throw new Error('speech must use pitch-preserving media playback') }
        createMediaElementSource(source) { const item = { source, connect(to) { this.to = to }, disconnect() { this.disconnected = true } }; nodes.push(item); return item }
        createBiquadFilter() { const item = { frequency: { value: 0 }, Q: { value: 0 }, connect(to) { this.to = to }, disconnect() { this.disconnected = true } }; nodes.push(item); return item }
    }
    class Audio {
        started = false; stopped = false; disconnected = false; playbackRate = 1; preservesPitch = false
        constructor() { sources.push(this) }
        play() {
            if(options.startFails) return Promise.reject(new Error('play failed'))
            this.started = true
            return Promise.resolve()
        }
        pause() { this.stopped = true }
        removeAttribute(name) { if(name === 'src') this.src = '' }
        load() { this.disconnected = true }
        end() { this.onended?.() }
    }
    const revoked = []
    Object.assign(window, { Audio, Blob, URL: { createObjectURL: () => `blob:speech-${sources.length}`, revokeObjectURL: url => revoked.push(url) } })
    if (!options.noAudio) window.AudioContext = AudioContext
    if (!options.noEngine) window.meSpeak = {
        isVoiceLoaded: () => loaded,
        loadVoice(voice, callback) {
            loads.push({ voice, callback })
            if (options.voice === 'manual') return
            later(() => { loaded = options.voice !== 'fail'; callback(loaded) })
        },
        speak(text, settings, callback) {
            const id = ++nextJob
            utterances.push({ id, text, settings, callback })
            if (options.synthesis === 'throw') throw new Error('synthesis failed')
            if (options.synthesis !== 'manual') later(() => callback(options.synthesis !== 'fail', id, new ArrayBuffer(8)))
            return id
        },
        stop() { throw new Error('shared speech must not stop other game sounds') },
    }
    const context = vm.createContext({
        window, document, ArrayBuffer, Uint8Array, console,
        setTimeout: (callback, delay) => {
            const id = ++nextTimer
            timers.set(id, { callback, at: now + delay })
            return id
        },
        clearTimeout: id => timers.delete(id),
    })
    vm.runInContext(runtime, context)
    const standards = window.DungeonStandards
    assert.equal(standards, context.DungeonStandards)
    async function flush() { for (let i = 0; i < 24; i++) await Promise.resolve() }
    async function tick(milliseconds) {
        now += milliseconds
        for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.callback() }
        await flush()
    }
    return { standards, speech: standards.speech, window, document, options, loads, utterances, decodes, sources, contexts, nodes, timers, buffer, revoked, flush, tick }
}

test('wall calls are muffled without changing the character voice or accelerated pitch', async () => {
    const h = harness()
    await h.speech.unlock()
    const call = h.speech.say('Mrrf... make doors...', 'character-1', { muffled: true })
    await h.flush()
    assert.equal(h.nodes[0].source, h.sources[0])
    assert.equal(h.nodes[0].to, h.nodes[1])
    assert.equal(h.nodes[1].type, 'lowpass')
    assert.equal(h.nodes[1].frequency.value, 650)
    assert.equal(h.sources[0].volume, 0.75)
    assert.equal(h.utterances[0].settings.variant, h.standards.voiceFor('character-1').variant)
    h.speech.accelerate(2.6)
    assert.equal(h.sources[0].preservesPitch, true)
    h.sources[0].end()
    await call
    assert.ok(h.nodes.every(node => node.disconnected))
    const clear = h.speech.say('I can make doors.', 'character-1')
    await h.flush()
    assert.equal(h.nodes.length, 2, 'face-to-face dialogue does not inherit the wall filter')
    h.sources[1].end()
    await clear
})

test('shared walk and turn match the first encounter and respect reduced motion', () => {
    const { standards } = harness()
    assert.equal(standards.MOVE_MS, 250)
    assert.equal(standards.TURN_MS, 190)
    for (const amount of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
        const original = amount < 0.5 ? 2 * amount * amount : 1 - ((-2 * amount + 2) ** 2) / 2
        assert.equal(standards.ease(amount), original)
        if (amount > 0 && amount < 1) {
            assert.equal(standards.cameraBob('move', amount), -Math.sin(amount * Math.PI) * 12)
            assert.equal(standards.cameraBob('turn', amount), Math.sin(amount * Math.PI * 2) * 2)
        }
        for (const type of ['move', 'turn']) assert.equal(standards.cameraBob(type, amount, true), 0)
    }
    for (const type of ['move', 'turn', 'idle']) {
        assert.equal(standards.cameraBob(type, 0), 0)
        assert.equal(standards.cameraBob(type, 1), 0)
    }
})

test('each named speaker has distinct immutable defaults with valid offline variants', () => {
    const { standards } = harness()
    const speakers = ['beholder', 'character-1', 'character-2', 'character-3', 'vampire', 'black-goo', 'white-goo', 'narrator', 'prowler', 'warden', 'hexer']
    const voices = speakers.map(id => standards.voiceFor(id))
    assert.equal(new Set(voices.map(voice => JSON.stringify(voice))).size, speakers.length)
    const bundledCore = fs.readFileSync('private/dungeons/igoes-beholder/assets/mespeak/mespeak-core.js', 'utf8')
    const bundledVariants = new Set([...bundledCore.matchAll(/'([^']+)':'language variant/g)].map(match => match[1]))
    for (const voice of voices) assert.ok(bundledVariants.has(voice.variant), voice.variant)
    assert.deepEqual({ ...standards.voiceFor('beholder') }, { pitch: 42, speed: 175, amplitude: 92, variant: 'm3' })
    voices[0].pitch = 99
    assert.equal(standards.voiceFor('beholder').pitch, 42)
    assert.deepEqual({ ...standards.voiceFor('new character') }, { ...standards.voiceFor('new character') })
    assert.notDeepEqual({ ...standards.voiceFor('new character') }, { ...standards.voiceFor('another character') })
})

test('opening dialogue waits for a gesture and identical render updates do not replay it', async () => {
    const h = harness()
    const opening = h.speech.say('The door is open.', 'character-1')
    assert.equal(h.speech.say('The door is open.', 'character-1'), opening)
    await h.flush()
    assert.equal(h.loads.length, 0)
    assert.equal(h.contexts.length, 0)
    h.document.emit('pointerdown', { isTrusted: false })
    await h.flush()
    assert.equal(h.contexts.length, 0)
    h.document.emit('pointerdown', { isTrusted: true })
    await h.flush()
    assert.equal(h.loads.length, 1)
    assert.equal(h.loads[0].voice, 'en/en-us')
    assert.equal(h.sources.length, 1)
    assert.equal(h.sources[0].started, true)
    assert.equal(h.speech.activeSpeaker, 'character-1')
    assert.equal(h.speech.isSpeaking, true)
    h.sources[0].end()
    assert.equal((await opening).status, 'ended')
    assert.equal(h.speech.activeSpeaker, null)
    assert.equal(h.speech.isSpeaking, false)
    assert.equal(h.speech.say('The door is open.', 'character-1'), opening)
    await h.flush()
    assert.equal(h.sources.length, 1)
})

test('voice settings form part of the cache key and a completed line can be revisited', async () => {
    const h = harness()
    await h.speech.unlock()
    const first = h.speech.say('Welcome.', 'beholder')
    await h.flush()
    h.sources[0].end()
    await first
    const second = h.speech.say('Welcome.', 'vampire')
    await h.flush()
    h.sources[1].end()
    await second
    const third = h.speech.say('Welcome.', 'beholder')
    await h.flush()
    assert.equal(h.utterances.length, 2)
    assert.equal(h.decodes.length, 2)
    assert.equal(h.sources.length, 3)
    assert.equal(h.utterances[0].settings.pitch, 42)
    assert.equal(h.utterances[1].settings.pitch, 29)
    assert.equal(h.utterances[0].settings.rawdata, true)
    h.sources[2].end()
    await third
})

test('speech acceleration preserves pitch on pending and active playback without ending the line', async () => {
    const h = harness({ synthesis: 'manual' })
    await h.speech.unlock()
    const pending = h.speech.say('Wait for this sentence.', 'narrator')
    await h.flush()
    h.speech.accelerate()
    h.utterances[0].callback(true, 1, new ArrayBuffer(8))
    await h.flush()
    assert.equal(h.sources[0].playbackRate, h.standards.SPEECH_FAST_RATE)
    assert.equal(h.sources[0].preservesPitch, true)
    assert.equal(h.utterances[0].settings.pitch, h.standards.voiceFor('narrator').pitch)
    h.speech.accelerate(2)
    assert.equal(h.sources[0].playbackRate, 2)
    assert.equal(h.sources[0].preservesPitch, true)
    assert.equal(h.sources[0].stopped, false)
    assert.equal(h.speech.isSpeaking, true)
    h.sources[0].end()
    assert.equal((await pending).status, 'ended')
    assert.deepEqual(h.revoked, ['blob:speech-1'])
})

test('a new line cancels late synthesis and stops current playback without overlap', async () => {
    const h = harness({ synthesis: 'manual' })
    await h.speech.unlock()
    const first = h.speech.say('Old line.', 'beholder')
    await h.flush()
    const second = h.speech.say('New line.', 'vampire')
    await h.flush()
    assert.equal((await first).status, 'cancelled')
    h.utterances[0].callback(true, 1, new ArrayBuffer(8))
    await h.flush()
    assert.equal(h.sources.length, 0)
    h.utterances[1].callback(true, 2, new ArrayBuffer(8))
    await h.flush()
    assert.equal(h.speech.activeSpeaker, 'vampire')
    const third = h.speech.say('Next line.', 'narrator')
    assert.equal((await second).status, 'cancelled')
    assert.equal(h.sources[0].stopped, true)
    assert.equal(h.sources[0].disconnected, true)
    assert.equal(h.speech.isSpeaking, false)
    h.speech.stop()
    assert.equal((await third).status, 'cancelled')
})

test('stopping during decode prevents late audio and still allows a fresh line', async () => {
    const h = harness({ decode: 'manual' })
    await h.speech.unlock()
    const first = h.speech.say('Interrupted.', 'beholder')
    await h.flush()
    assert.equal(h.decodes.length, 1)
    h.speech.stop()
    assert.equal((await first).status, 'cancelled')
    h.decodes[0].success(h.buffer)
    await h.flush()
    assert.equal(h.sources.length, 0)
    const next = h.speech.say('Fresh line.', 'character-2')
    await h.flush()
    h.decodes[1].success(h.buffer)
    await h.flush()
    assert.equal(h.sources.length, 1)
    h.sources[0].end()
    assert.equal((await next).status, 'ended')
})

test('stop before the first gesture clears the pending opening line', async () => {
    const h = harness()
    const first = h.speech.say('Do not replay this.')
    h.speech.stop()
    assert.equal((await first).status, 'cancelled')
    await h.speech.unlock()
    await h.flush()
    assert.equal(h.loads.length, 0)
    assert.equal(h.sources.length, 0)
    const next = h.speech.say('Speak after the gesture.')
    await h.flush()
    assert.equal(h.sources.length, 1)
    h.sources[0].end()
    await next
})

test('blur, visibility, and trusted parent messages stop speech without focus autoplay', async () => {
    for (const event of ['blur', 'pagehide', 'visibilitychange', 'message']) {
        const h = harness()
        await h.speech.unlock()
        const pending = h.speech.say('Pause when the game closes.')
        await h.flush()
        if (event === 'visibilitychange') {
            h.document.hidden = true
            h.document.emit(event)
        } else if (event === 'message') {
            h.window.emit(event, { source: {}, origin: h.window.location.origin, data: { type: 'professorbenjamin:blur' } })
            assert.equal(h.speech.isSpeaking, true)
            h.window.emit(event, { source: h.window.parent, origin: h.window.location.origin, data: { type: 'professorbenjamin:blur' } })
        } else h.window.emit(event)
        assert.equal((await pending).status, 'cancelled', event)
        assert.equal(h.sources[0].stopped, true, event)
        h.document.hidden = false
        h.document.emit('visibilitychange')
        h.window.emit('focus')
        h.window.emit('message', { source: h.window.parent, origin: h.window.location.origin, data: { type: 'professorbenjamin:focus' } })
        await h.flush()
        assert.equal(h.sources.length, 1, event)
    }
})

test('voice, synthesis, decode, resume, and playback failures settle with text usable', async () => {
    for (const options of [
        { noEngine: true }, { noAudio: true }, { voice: 'fail' }, { synthesis: 'fail' },
        { synthesis: 'throw' }, { decode: 'fail' }, { startFails: true }, { resumeFails: true },
    ]) {
        const h = harness(options)
        const pending = h.speech.say('Still readable.')
        await h.speech.unlock()
        await h.flush()
        assert.equal((await pending).status, 'unavailable', JSON.stringify(options))
        assert.equal(h.speech.isSpeaking, false)
    }
})

test('missing callbacks time out and late callbacks never start audio', async () => {
    for (const options of [{ voice: 'manual' }, { synthesis: 'manual' }, { decode: 'manual' }, { resumeHangs: true }]) {
        const h = harness(options)
        const pending = h.speech.say('A stalled sound cannot block the game.')
        void h.speech.unlock()
        await h.flush()
        await h.tick(12000)
        assert.equal((await pending).status, 'unavailable', JSON.stringify(options))
        for (const load of h.loads) load.callback(true)
        for (const utterance of h.utterances) utterance.callback(true, utterance.id, new ArrayBuffer(8))
        for (const decode of h.decodes) decode.success(h.buffer)
        await h.flush()
        assert.equal(h.sources.length, 0)
    }
})

test('failed voice and decode work is retryable rather than cached forever', async () => {
    for (const kind of ['voice', 'decode']) {
        const h = harness({ [kind]: 'fail' })
        await h.speech.unlock()
        const failed = h.speech.say('Try this line again.')
        await h.flush()
        assert.equal((await failed).status, 'unavailable')
        h.options[kind] = undefined
        h.speech.stop()
        const retry = h.speech.say('Try this line again.')
        await h.flush()
        assert.equal(h.sources.length, 1, kind)
        h.sources[0].end()
        assert.equal((await retry).status, 'ended')
    }
})

test('shared impact keyframes exactly match the original spell reaction', () => {
    const original = fs.readFileSync('private/dungeons/igoes-beholder/style.css', 'utf8')
    const shared = fs.readFileSync('private/dungeons/shared/style.css', 'utf8')
    function frames(css, name) {
        const start = css.indexOf(`@keyframes ${name}`)
        let depth = 0, body = '', opened = false
        for (const character of css.slice(start + `@keyframes ${name}`.length)) {
            if (character === '{') { depth++; opened = true }
            if (opened) body += character
            if (character === '}' && --depth === 0) break
        }
        return body.replace(/\s+/g, '')
    }
    assert.equal(frames(shared, 'dungeon-impact'), frames(original, 'retaliation-shake'))
    assert.equal(frames(shared, 'dungeon-death-shake'), frames(original, 'death-shake'))
    assert.equal(harness().standards.DEATH_FADE_MS, 950)
    assert.match(shared, /animation: dungeon-dither-cover 950ms steps\(1, end\) forwards/)
    assert.doesNotMatch(shared, /transition: opacity/)
    assert.match(shared, /animation: dungeon-impact 420ms steps\(2, end\)/)
    assert.match(shared, /prefers-reduced-motion: reduce/)
})

test('speech start notifications wait for playback and never fire for cancelled or failed preparation', async () => {
    const h = harness({ synthesis: 'manual' })
    await h.speech.unlock()
    const starts = []
    const first = h.speech.say('First message', 'narrator', { onStart: info => starts.push(info) })
    await h.flush()
    assert.equal(starts.length, 0)
    h.speech.stop()
    h.utterances[0].callback(true, 1, new ArrayBuffer(8))
    await h.flush()
    assert.equal((await first).status, 'cancelled')
    assert.equal(starts.length, 0)
    h.speech.say('Current message', 'narrator', { onStart: info => starts.push(info) })
    await h.flush()
    h.utterances[1].callback(true, 2, new ArrayBuffer(8))
    await h.flush()
    assert.equal(h.sources[0].started, true)
    assert.equal(starts.length, 1)
    assert.equal(starts[0].duration, 0.5)
})
