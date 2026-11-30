import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { randomUUID } from 'node:crypto'
import * as settings from '../src/lib/dungeonAudioSettings.mjs'
import { read__JSON } from '../src/lib/apiValidationCore.mjs'

function audioHarness(clips = {}) {
    class Events {
        listeners = new Map()
        addEventListener(type, listener) { this.listeners.set(type, [...(this.listeners.get(type) || []), listener]) }
        emit(type, event = {}) { for(const listener of this.listeners.get(type) || []) listener(event) }
    }
    const sources = [], filters = [], media = [], timers = new Map()
    let timerId = 0, failPlayback = false
    function node() {
        return { connect() {}, disconnect() { this.disconnected = true }, start() { this.started = true }, stop() { this.stopped = true },
            frequency: { value: 0 }, Q: { value: 0 }, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } }
    }
    class AudioContext {
        state = 'suspended'; sampleRate = 16000; currentTime = 0; destination = {}
        resume() { this.state = 'running'; return Promise.resolve() }
        createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) } }
        createBufferSource() { const item = node(); sources.push(item); return item }
        createBiquadFilter() { const item = node(); filters.push(item); return item }
        createGain() { return node() }
        createOscillator() { const item = node(); sources.push(item); return item }
    }
    class Audio {
        constructor(url) { this.url = url; media.push(this) }
        play() { this.started = true; return failPlayback ? Promise.reject(new Error('gesture required')) : Promise.resolve() }
        pause() { this.paused = true }
        removeAttribute() {}
        load() {}
    }
    const document = new Events()
    document.getElementById = () => ({})
    const window = new Events()
    Object.assign(window, { AudioContext, document, location: { origin: 'http://test' }, localStorage: { getItem() {}, setItem() {} },
        DungeonStandards: { speech: { unlock() {}, stop() {}, say: () => Promise.resolve(), isSpeaking: false } } })
    window.parent = window
    vm.runInNewContext(fs.readFileSync('private/dungeons/shared/audio.js', 'utf8'), {
        window, document, Audio, Blob, FormData,
        fetch: async () => ({ ok: true, json: async () => ({ presets: {}, clips }) }),
        setTimeout: callback => { timers.set(++timerId, callback); return timerId }, clearTimeout: id => timers.delete(id),
    })
    return { audio: window.DungeonAudio, window, document, sources, filters, media, timers, setFailure: value => { failPlayback = value } }
}

test('shared footsteps change pitch near secrets; celebration and mystery use distinct melodies', async () => {
    const h = audioHarness()
    await h.audio.ready
    h.audio.step()
    assert.equal(h.sources.length, 0, 'no audio before a gesture')
    await h.audio.unlock()
    h.audio.step()
    h.audio.step(true)
    assert.ok(h.filters[1].frequency.value > h.filters[0].frequency.value * 3)
    h.audio.event('party')
    const celebration = h.sources.slice(-4).map(source => source.frequency.value)
    h.audio.event('opening')
    assert.notDeepEqual(h.sources.slice(-3).map(source => source.frequency.value), celebration.slice(0, 3))
    const count = h.sources.length
    h.audio.setPreset('party', { ...h.audio.getPresets().party, enabled: false })
    h.audio.event('party')
    assert.equal(h.sources.length, count)
})

test('fuse and construction loops do not stack and stop on pause or focus loss', async () => {
    const h = audioHarness()
    await h.audio.ready
    await h.audio.unlock()
    h.audio.sync({ fuse: true, building: true, ambient: true })
    assert.equal(h.sources.length, 2, 'ambient is silent without an upload')
    assert.equal(h.sources[0].loop, true)
    assert.equal(h.timers.size, 1)
    h.audio.sync({ fuse: true, building: true })
    assert.equal(h.sources.length, 2)
    h.audio.sync()
    assert.equal(h.sources[0].stopped, true)
    assert.equal(h.timers.size, 0)
    h.audio.sync({ fuse: true, building: true })
    h.window.emit('blur')
    assert.ok(h.sources.every(source => source.stopped))
    assert.equal(h.timers.size, 0)
    h.audio.sync({ fuse: true })
    assert.equal(h.sources.length, 4, 'blur cannot restart audio without a gesture')
})

test('uploaded music loops, ducks for speech, and retries blocked playback only after a gesture', async () => {
    const h = audioHarness({ ambient: { url: '/api/dungeon/audio?clip=ambient' }, footstep: { url: '/api/dungeon/audio?clip=footstep' } })
    await h.audio.ready
    await h.audio.unlock()
    h.setFailure(true)
    h.audio.sync({ ambient: true })
    await Promise.resolve()
    h.audio.sync({ ambient: true })
    assert.equal(h.media.length, 1)
    h.setFailure(false)
    await h.audio.unlock()
    h.audio.sync({ ambient: true })
    const track = h.media.at(-1)
    assert.equal(track.loop, true)
    h.audio.sync({ ambient: true, speaking: true })
    assert.equal(track.volume, h.audio.getPresets().ambient.gain * 0.3)
    h.audio.step(true)
    assert.ok(h.media.at(-1).playbackRate > 1)
    assert.equal(h.media.at(-1).preservesPitch, false)
    h.window.emit('pagehide')
    assert.ok(h.media.every(track => track.paused))
})

test('vampire reveal has its own stinger and replaces calm music with the escape track', async () => {
    const h = audioHarness({ ambient: { url: '/api/dungeon/audio?clip=ambient' }, vampire: { url: '/api/dungeon/audio?clip=vampire' } })
    await h.audio.ready; await h.audio.unlock()
    h.audio.sync({ ambient: true })
    const calm = h.media[0]
    h.audio.event('vampireAppearance')
    assert.equal(h.sources.length, 3)
    assert.ok(h.sources.every(source => source.type === 'sawtooth'))
    h.audio.sync({ ambient: true, vampire: true })
    assert.equal(calm.paused, true)
    assert.equal(h.media.length, 2)
    assert.equal(h.media[1].url, '/api/dungeon/audio?clip=vampire')
    h.audio.sync({ vampire: true, speaking: true })
    assert.equal(h.media[1].volume, h.audio.getPresets().vampire.gain * 0.3)
    h.audio.sync({ ambient: true })
    assert.equal(h.media[1].paused, true, 'restarting returns to the calm track')
})

test('door hits select far, nearer, and close versions at the proximity boundaries', async () => {
    const clips = Object.fromEntries(['doorAttackFar', 'doorAttackNear', 'doorAttack'].map(id => [id, { url: `/api/dungeon/audio?clip=${id}` }]))
    const h = audioHarness(clips)
    await h.audio.ready; await h.audio.unlock()
    for(const distance of [20, 10, 4]) h.audio.doorAttack(distance)
    assert.deepEqual(h.media.map(sound => sound.url), Object.values(clips).map(clip => clip.url))
})

test('bundled reveal, room opening, recruitment and pickup clips replace synths and play once in full', async () => {
    const clips = Object.fromEntries(Object.keys(settings.DUNGEON_AUDIO_DEFAULT_CLIPS).map(id => [id, { url: `/api/dungeon/audio?clip=${id}` }]))
    const h = audioHarness(clips)
    await h.audio.ready
    h.audio.event('pickup')
    assert.equal(h.media.length, 0, 'clips wait for a gesture')
    await h.audio.unlock()
    for(const id of ['vampireAppearance', 'opening', 'party', 'pickup']) h.audio.event(id)
    assert.equal(h.sources.length, 0, 'no generated sound accompanies the supplied clips')
    assert.deepEqual(h.media.map(sound => sound.url), ['vampireAppearance', 'opening', 'party', 'pickup'].map(id => clips[id].url))
    assert.ok(h.media.every(sound => sound.started && sound.loop === false && sound.playbackRate === 1))
    h.audio.sync({})
    assert.equal(h.timers.size, 0, 'the generated preset duration does not truncate a recording')
    assert.ok(h.media.every(sound => !sound.paused), 'dialogue stops continuous sounds without truncating the stingers')
    h.window.emit('blur')
    assert.ok(h.media.every(sound => sound.paused), 'focus loss still stops all audio')
})

function routeHarness(files = new Map()) {
    let role = null
    const filesystem = {
        async readFile(file, encoding) {
            if(!files.has(file)) throw Object.assign(new Error('missing'), { code: 'ENOENT' })
            return encoding ? files.get(file).toString(encoding) : files.get(file)
        },
        async mkdir() {},
        async writeFile(file, bytes) { files.set(file, Buffer.from(bytes)) },
        async rename(from, to) { files.set(to, files.get(from)); files.delete(from) },
    }
    const source = fs.readFileSync('src/app/api/dungeon/audio/route.js', 'utf8').replace(/^import .+\r?\n/gm, '').replace(/^export /gm, '')
    const context = vm.createContext({ fs: filesystem, path, randomUUID, Buffer, Response, URL, process: { cwd: () => path.resolve('audio-test') },
        ...settings, read__JSON, get__SERVERsession: async () => role ? { role } : null,
        admin__APIguard: async () => role === 'admin' ? null : Response.json({ error: 'Unauthorized' }, { status: 401 }),
    })
    vm.runInContext(source + '\nglobalThis.route = { GET, POST, PUT };', context)
    return { route: context.route, files, login: next => { role = next } }
}

test('audio routes restrict editing to teachers, persist settings and stream uploaded audio to players', async () => {
    const h = routeHarness()
    const url = 'http://test/api/dungeon/audio'
    assert.equal((await h.route.GET(new Request(url))).status, 401)
    h.login('student')
    const defaults = await (await h.route.GET(new Request(url))).json()
    assert.deepEqual(defaults.presets, {})
    assert.deepEqual(Object.keys(defaults.clips).sort(), ['opening', 'party', 'pickup', 'vampireAppearance'])
    for(const method of ['POST', 'PUT']) assert.equal((await h.route[method](new Request(url, { method, body: '{}' }))).status, 401)
    assert.equal(h.files.size, 0)
    h.login('admin')
    const preset = { duration: 1, attack: 0, decay: 0.5, curve: 2, gain: 0.12, frequency: 1000, filterType: 'bandpass', enabled: false }
    const save = value => h.route.POST(new Request(url, { method: 'POST', body: JSON.stringify(value), headers: { 'Content-Type': 'application/json' } }))
    assert.equal((await save({ event: 'party', preset: { ...preset, gain: 99 } })).status, 400)
    assert.equal(h.files.size, 0)
    assert.equal((await save({ event: 'party', preset })).status, 200)
    const invalid = new FormData()
    invalid.set('event', 'ambient'); invalid.set('file', new Blob(['<html>bad</html>']), 'bad.mp3')
    assert.equal((await h.route.PUT(new Request(url, { method: 'PUT', body: invalid }))).status, 400)
    const wav = Buffer.alloc(46)
    wav.write('RIFF', 0); wav.write('WAVE', 8)
    const form = new FormData()
    form.set('event', 'ambient'); form.set('file', new Blob([wav], { type: 'audio/wav' }), 'class-music.wav')
    const uploaded = await h.route.PUT(new Request(url, { method: 'PUT', body: form }))
    assert.equal(uploaded.status, 200)
    h.login('student')
    const config = await (await h.route.GET(new Request(url))).json()
    assert.equal(config.presets.party.enabled, false)
    assert.equal(config.clips.ambient.name, 'class-music.wav')
    assert.equal(config.clips.ambient.file, undefined)
    const clipUrl = 'http://test' + config.clips.ambient.url
    assert.deepEqual(Buffer.from(await (await h.route.GET(new Request(clipUrl))).arrayBuffer()), wav)
    const partial = await h.route.GET(new Request(clipUrl, { headers: { range: 'bytes=8-11' } }))
    assert.equal(partial.status, 206)
    assert.equal(partial.headers.get('content-range'), 'bytes 8-11/46')
    assert.equal(await partial.text(), 'WAVE')
    assert.equal((await h.route.GET(new Request(clipUrl, { headers: { range: 'bytes=99-' } }))).status, 416)
    assert.equal((await h.route.GET(new Request(url + '?clip=../../audio.json'))).status, 404)
    h.login('admin')
    await save({ event: 'ambient', preset, removeClip: true })
    assert.equal((await h.route.GET(new Request(clipUrl))).status, 404)
})

test('players can stream the named bundled clips with range requests but cannot request other shared files', async () => {
    const h = routeHarness()
    const url = 'http://test/api/dungeon/audio'
    const names = { vampireAppearance: 'vampire-mason-reveal.mp3', opening: 'wall-room-open.mp3', party: 'party-member-join.mp3', pickup: 'item-pickup.mp3' }
    for(const name of Object.values(names)) h.files.set(path.resolve('audio-test/private/dungeons/shared/audio', name), fs.readFileSync(path.join('private/dungeons/shared/audio', name)))
    assert.equal((await h.route.GET(new Request(url + '?clip=pickup'))).status, 401)
    h.login('student')
    const { clips } = await (await h.route.GET(new Request(url))).json()
    for(const [event, name] of Object.entries(names)) {
        assert.equal(clips[event].name, name)
        const response = await h.route.GET(new Request('http://test' + clips[event].url))
        assert.equal(response.status, 200)
        assert.equal(response.headers.get('content-type'), 'audio/mpeg')
        const bytes = Buffer.from(await response.arrayBuffer())
        assert.equal(settings.dungeonAudioFileType(bytes).mime, 'audio/mpeg')
        assert.deepEqual(bytes, h.files.get(path.resolve('audio-test/private/dungeons/shared/audio', name)))
        const range = await h.route.GET(new Request(url + '?clip=' + event, { headers: { range: 'bytes=0-9' } }))
        assert.equal(range.status, 206)
        assert.equal(range.headers.get('content-range'), `bytes 0-9/${bytes.length}`)
        assert.deepEqual(Buffer.from(await range.arrayBuffer()), bytes.subarray(0, 10))
    }
    for(const value of ['source/item-pickup.wav', '../source/item-pickup.wav', 'item-pickup.mp3', '__proto__']) {
        assert.equal((await h.route.GET(new Request(url + '?clip=' + value))).status, 404)
    }
    assert.equal(h.files.size, 4, 'fetching defaults never writes teacher settings')
})

test('teachers can override a bundled clip or keep generated sound selected after restarting', async () => {
    let h = routeHarness()
    h.login('admin')
    const url = 'http://test/api/dungeon/audio'
    const preset = { duration: 1, attack: 0, decay: 0.5, curve: 2, gain: 0.12, frequency: 1000, filterType: 'bandpass' }
    const upload = async () => {
        const form = new FormData()
        form.set('event', 'party'); form.set('file', new Blob(['ID3new recording']), 'custom-party.mp3')
        const response = await h.route.PUT(new Request(url, { method: 'PUT', body: form }))
        assert.equal(response.status, 200)
        assert.equal((await response.json()).clips.party.name, 'custom-party.mp3')
        assert.equal(await (await h.route.GET(new Request(url + '?clip=party'))).text(), 'ID3new recording')
    }
    await upload()
    const removed = await h.route.POST(new Request(url, { method: 'POST', body: JSON.stringify({ event: 'party', preset, removeClip: true }), headers: { 'Content-Type': 'application/json' } }))
    assert.equal((await removed.json()).clips.party, undefined)
    h = routeHarness(h.files)
    h.login('admin')
    assert.equal((await h.route.GET(new Request(url + '?clip=party'))).status, 404)
    const config = await (await h.route.GET(new Request(url))).json()
    assert.equal(config.clips.party, undefined)
    assert.equal(config.clips.pickup.name, 'item-pickup.mp3', 'other bundled defaults remain enabled')
    await upload()
})

test('audio uploads accept supported formats and validate suffix ranges', () => {
    for(const [header, mime] of [['ID3payload', 'audio/mpeg'], ['OggSpayload', 'audio/ogg'], ['0000ftypM4A ', 'audio/mp4']]) assert.equal(settings.dungeonAudioFileType(Buffer.from(header)).mime, mime)
    assert.equal(settings.dungeonAudioFileType(Buffer.from('not audio')), null)
    assert.deepEqual(settings.dungeonAudioRange('bytes=-8', 20), { start: 12, end: 19 })
    assert.deepEqual(settings.dungeonAudioRange('bytes=8-', 20), { start: 8, end: 19 })
    assert.equal(settings.dungeonAudioRange('bytes=-0', 20), false)
    assert.equal(settings.dungeonAudioRange('bytes=2-1', 20), false)
})
