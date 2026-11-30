import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = fs.readFileSync('private/dungeons/igoes-beholder/src/app.js', 'utf8')
const shared = fs.readFileSync('private/dungeons/shared/runtime.js', 'utf8')
function shippedFunctions(from, until) {
    const start = source.indexOf(`function ${from}(`)
    const end = source.indexOf(`function ${until}(`, start)
    assert.ok(start >= 0 && end > start)
    return source.slice(start, end)
}

// Execute the actual synchronized dialogue/speech functions, replacing only
// browser media/DOM APIs and unrelated rendering with deterministic doubles.
function harness(options = {}) {
    let now = 0, nextTimer = 0, partMenus = 0, finaleMenus = 0, sharedStops = 0
    const timers = new Map(), loads = [], utterances = [], sounds = [], revoked = []
    function element() {
        const classes = new Set()
        return {
            textContent: '', offsetWidth: 760,
            classList: { add: (...names) => names.forEach(name => classes.add(name)), remove: (...names) => names.forEach(name => classes.delete(name)), contains: name => classes.has(name) },
            replaceChildren() {}, querySelector: () => null,
        }
    }
    const ui = Object.fromEntries(['dialogue', 'action', 'partMenu', 'prompt', 'text', 'game', 'retaliationMessage', 'deathFade'].map(id => [id, element()]))
    const state = {
        voiceReady: options.voiceReady !== false, voiceLoading: false, voiceFailed: false, voiceWaiters: new Set(),
        speechPaused: false, speechNeedsGesture: false, speechCache: new Map(),
        audio: { speechPlayback: null }, death: { phase: 'none' }, retaliation: {},
        dialogue: { open: false, token: 0, typing: false, speechDone: false, autoAdvance: false },
    }
    const document = { hidden: false }
    const window = {
        document,
        meSpeak: {
            stop() {},
            loadVoice(voice, callback) {
                loads.push({ voice, callback })
                if (options.loadThrows) throw new Error('voice failed')
            },
            speak(text, settings, callback) {
                const id = utterances.length + 1
                utterances.push({ id, text, settings, callback })
                if (options.synthesisThrows) throw new Error('synthesis failed')
                return id
            },
        },
    }
    if (options.noEngine) delete window.meSpeak
    const context = vm.createContext({
        window, document, state, ui, dungeonLearningState: null,
        ArrayBuffer, Uint8Array, Blob, performance: { now: () => now },
        console: { error() {} },
        setTimeout: (callback, delay) => { const id = ++nextTimer; timers.set(id, { callback, at: now + delay }); return id },
        clearTimeout: id => timers.delete(id),
        URL: { createObjectURL: () => `blob:speech-${sounds.length}`, revokeObjectURL: url => revoked.push(url) },
        Audio: class {
            listeners = new Map()
            constructor(url) {
                if (options.audioConstructorThrows) throw new Error('no media support')
                this.url = url
                sounds.push(this)
            }
            addEventListener(type, callback) { this.listeners.set(type, callback) }
            end() { this.listeners.get('ended')?.() }
            play() {
                if (options.playThrows) throw new Error('play failed')
                if (options.playRejects) return Promise.reject(new Error('blocked'))
                this.played = true
                this.listeners.get('playing')?.()
                return Promise.resolve()
            }
            pause() { this.paused = true }
            removeAttribute() {}
            load() {}
        },
        renderPartMenu: () => partMenus++, renderFinaleChoices: () => finaleMenus++,
        OPENING_LINES: [], BODY_PARTS: [], JOIN_LINE: 'Join the party.', REJECTION_LINE: 'Farewell.', RETALIATION_LINES: [],
    })
    vm.runInContext(shared, context)
    context.INTERACTION_SPEECH_RATE = window.DungeonStandards.SPEECH_FAST_RATE
    context.dungeonStandards = { ...window.DungeonStandards, speech: { stop: () => sharedStops++ } }
    vm.runInContext([
        shippedFunctions('showDialogue', 'renderPartMenu'),
        shippedFunctions('triggerPlayerDeath', 'updateDeathSequence'),
        shippedFunctions('finishEncounter', 'createFallbackBase'),
    ].join('\n'), context)
    async function flush() { for (let i = 0; i < 6; i++) await Promise.resolve() }
    async function tick(amount) {
        now += amount
        for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.callback() }
        await flush()
    }
    function synthesized(text, success = true) {
        const job = utterances.findLast(item => item.text === text)
        assert.ok(job, `speech job for ${text}`)
        job.callback(success, job.id, new ArrayBuffer(8))
    }
    return { context, ui, state, document, window, sounds, loads, utterances, revoked, timers, tick, flush, synthesized,
        get partMenus() { return partMenus }, get finaleMenus() { return finaleMenus }, get sharedStops() { return sharedStops },
        get now() { return now },
    }
}

test('Igoe waits for the asynchronous voice before synthesis and preserves its synchronized voice', () => {
    const h = harness({ voiceReady: false })
    h.context.showDialogue({ text: 'Welcome.', partsAfter: true })
    assert.equal(h.loads.length, 1)
    assert.equal(h.utterances.length, 0)
    assert.equal(h.state.dialogue.speechStarted, false)
    h.loads[0].callback(true)
    const job = h.utterances.find(item => item.text === 'Welcome.')
    assert.ok(job)
    assert.deepEqual({ ...job.settings }, { pitch: 42, speed: 175, amplitude: 92, variant: 'm3', rawdata: true })
    h.synthesized('Welcome.')
    assert.equal(h.sounds[0].played, true)
    assert.equal(h.state.dialogue.speechStarted, true)
    assert.equal(h.state.dialogue.typingStartsAt, 0)
    assert.equal(h.state.dialogue.speechDone, false)
    h.context.advanceDialogue()
    assert.equal(h.state.dialogue.typing, false)
    assert.equal(h.sounds[0].playbackRate, h.window.DungeonStandards.SPEECH_FAST_RATE)
    assert.equal(h.partMenus, 0)
    h.sounds[0].end()
    assert.equal(h.partMenus, 0, "speech completion must leave the text visible")
    assert.equal(h.ui.action.textContent, "CONTINUE")
    h.context.advanceDialogue()
    assert.equal(h.partMenus, 1)
})

test('Igoe restores parts and finale controls after pausing fully typed, still-speaking dialogue', () => {
    for (const ending of ['partsAfter', 'finaleChoicesAfter']) {
        const h = harness()
        h.context.showDialogue({ text: 'Choose your next action.', [ending]: true })
        h.synthesized('Choose your next action.')
        h.context.advanceDialogue()
        assert.equal(h.state.dialogue.typing, false)
        assert.equal(h.state.dialogue.speechDone, false)
        h.context.pauseDungeonSpeech()
        assert.equal(h.sounds[0].paused, true)
        assert.equal(h.partMenus + h.finaleMenus, 0)
        h.context.resumeDungeonSpeech()
        assert.equal(h.state.dialogue.speechDone, true)
        assert.equal(h.partMenus + h.finaleMenus, 0)
        h.context.advanceDialogue()
        assert.equal(ending === 'partsAfter' ? h.partMenus : h.finaleMenus, 1)
        assert.equal(h.sounds.length, 1)
        assert.equal(h.state.speechNeedsGesture, true)
    }
})

test('Igoe freezes hidden dialogue and resumes with an explicit continue, without autoplay', async () => {
    const h = harness()
    let advanced = 0
    h.context.showDialogue({ text: 'First line.', autoAdvance: true, onAdvance() { advanced++; h.context.showDialogue({ text: 'Second line.' }) } })
    h.synthesized('First line.')
    h.context.pauseDungeonSpeech()
    h.document.hidden = true
    await h.tick(10000)
    h.context.updateTypewriter(h.now)
    assert.equal(h.state.dialogue.visibleCount, 0)
    assert.equal(advanced, 0)
    h.document.hidden = false
    h.context.resumeDungeonSpeech()
    await h.tick(2000)
    h.context.updateTypewriter(h.now)
    assert.equal(h.ui.text.textContent, 'First line.')
    assert.equal(advanced, 0)
    assert.equal(h.sounds.length, 1)
    h.context.resumeDungeonSpeech(true)
    h.context.advanceDialogue()
    assert.equal(advanced, 1)
    h.synthesized('Second line.')
    assert.equal(h.sounds.length, 2)
    assert.equal(h.sounds[1].played, true)
})

test('Igoe focus-driven followup controls cannot start a fresh spoken line before a gesture', () => {
    const h = harness()
    h.context.renderPartMenu = () => h.context.showDialogue({ text: 'Ready to join your party?' })
    h.context.showDialogue({ text: 'The final piece.', partsAfter: true })
    h.synthesized('The final piece.')
    h.context.advanceDialogue()
    h.context.pauseDungeonSpeech()
    h.context.resumeDungeonSpeech()
    assert.equal(h.state.dialogue.fullText, 'The final piece.')
    h.context.advanceDialogue()
    assert.equal(h.state.dialogue.fullText, 'Ready to join your party?')
    assert.equal(h.state.dialogue.speechDone, true)
    assert.equal(h.utterances.length, 1)
    assert.equal(h.sounds.length, 1)
})

test('Igoe ignores late synthesis after pause, closing dialogue, finishing, and death', () => {
    for (const interrupt of ['pause', 'closed', 'finish', 'death']) {
        const h = harness()
        h.context.showDialogue({ text: 'This must never play late.' })
        if (interrupt === 'pause') h.context.pauseDungeonSpeech()
        if (interrupt === 'closed') h.state.dialogue.open = false
        if (interrupt === 'finish') h.context.finishEncounter()
        if (interrupt === 'death') h.context.triggerPlayerDeath(0)
        h.synthesized('This must never play late.')
        assert.equal(h.sounds.length, 0, interrupt)
    }
})

test('Igoe cancels a waiting voice callback on pause and never replays it after focus', () => {
    const h = harness({ voiceReady: false })
    h.context.showDialogue({ text: 'An interrupted opening.' })
    h.context.pauseDungeonSpeech()
    h.loads[0].callback(true)
    h.context.resumeDungeonSpeech()
    assert.equal(h.sounds.length, 0)
    assert.equal(h.utterances.some(job => job.text === 'An interrupted opening.'), false)
    assert.equal(h.state.dialogue.speechDone, true)
})

test('Igoe voice and synthesis failures unblock text and ignore callbacks after timeout', async () => {
    for (const failure of ['voice-timeout', 'voice-failed', 'load-throws', 'synthesis-timeout', 'synthesis-failed', 'synthesis-throws']) {
        const waitingForVoice = failure.startsWith('voice-') || failure === 'load-throws'
        const h = harness({ voiceReady: !waitingForVoice, loadThrows: failure === 'load-throws', synthesisThrows: failure === 'synthesis-throws' })
        h.context.showDialogue({ text: 'Continue reading.', partsAfter: true })
        if (failure === 'voice-failed') h.loads[0].callback(false)
        if (failure === 'synthesis-failed') h.synthesized('Continue reading.', false)
        if (failure.endsWith('timeout')) await h.tick(12000)
        assert.equal(h.state.dialogue.speechStarted, true, failure)
        assert.equal(h.state.dialogue.speechDone, true, failure)
        assert.ok(Number.isFinite(h.state.dialogue.typingStartsAt), failure)
        h.context.advanceDialogue()
        assert.equal(h.partMenus, 0, failure)
        h.context.advanceDialogue()
        assert.equal(h.partMenus, 1, failure)
        if (failure === 'voice-timeout') h.loads[0].callback(true)
        if (failure === 'synthesis-timeout') h.synthesized('Continue reading.')
        assert.equal(h.sounds.length, 0, failure)
    }
})

test('Igoe handles playback failure and missing ended events without blocking controls', async () => {
    for (const failure of ['playThrows', 'playRejects', 'audioConstructorThrows', 'neverEnds']) {
        const h = harness({ [failure]: true })
        h.context.showDialogue({ text: 'The controls must return.', partsAfter: true })
        h.synthesized('The controls must return.')
        h.context.advanceDialogue()
        await h.flush()
        if (failure === 'neverEnds') await h.tick(5000)
        if(h.state.dialogue.typing) { await h.tick(5000); h.context.updateTypewriter(h.now) }
        assert.equal(h.state.dialogue.speechDone, true, failure)
        assert.equal(h.partMenus, 0, failure)
        h.context.advanceDialogue()
        assert.equal(h.partMenus, 1, failure)
        assert.equal(h.state.audio.speechPlayback, null, failure)
    }
})
