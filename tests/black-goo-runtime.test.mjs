import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { installInstantDungeonUI } from './helpers/instant-dungeon-ui.mjs'

const dungeon = path.resolve('private/dungeons/black-goo-universe')

// Runs the shipped controller/world and real renderer with minimal DOM doubles.
// This covers behavior, not browser layout or the fidelity of canvas output.
function harness({ embedded = false, responses = [], reducedMotion = true } = {}) {
    const ids = new Map(), requests = [], messages = [], fills = [], frames = [], spoken = []
    let stops = 0, unlocks = 0
    let document, nextFrame, now = 0, rendered = 0, renderNext = false
    class Events {
        listeners = new Map()
        addEventListener(type, callback) {
            if (!this.listeners.has(type)) this.listeners.set(type, [])
            this.listeners.get(type).push(callback)
        }
        emit(type, fields = {}) {
            const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, ...fields }
            for (const callback of this.listeners.get(type) || []) callback(event)
            return event
        }
    }
    class Element extends Events {
        constructor(tag = 'div', id = '') {
            super()
            Object.assign(this, { tagName: tag.toUpperCase(), id, children: [], dataset: {}, attributes: new Map(), hidden: false, disabled: false, open: false, value: '', textContent: '' })
            this.style = { setProperty: (key, value) => this.attributes.set(key, value) }
            if (id) ids.set(id, this)
        }
        append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child) } }
        replaceChildren(...children) { this.children = []; this.append(...children) }
        setAttribute(key, value) { this.attributes.set(key, String(value)) }
        querySelectorAll(selector) { return this.children.flatMap(child => [...(child.tagName === selector.toUpperCase() ? [child] : []), ...child.querySelectorAll(selector)]) }
        querySelector(selector) { return this.querySelectorAll(selector)[0] || null }
        closest(selector) {
            if (selector === 'button[data-white]' && this.tagName === 'BUTTON' && this.dataset.white) return this
            if (selector === 'button[data-action]' && this.tagName === 'BUTTON' && this.dataset.action) return this
            return this.parentElement?.closest(selector) || null
        }
        focus() { if (document.activeElement !== this) { document.activeElement = this; this.emit('focus') } }
        click() { if (!this.disabled) { this.emit('click'); this.parentElement?.emit('click', { target: this }) } }
        showModal() { this.open = true }
        close() { this.open = false }
        getContext() {
            if (this.context) return this.context
            let pixels
            const context = {
                createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
                putImageData: image => { pixels = image },
                getImageData: () => ({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
                drawImage: source => { if (source.getContext) pixels = source.getContext().snapshot() },
                snapshot: () => pixels,
                fill() { fills.push(this.fillStyle) },
                clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}, save() {}, restore() {},
                beginPath() {}, rect() {}, clip() {}, translate() {}, scale() {}, stroke() {},
                moveTo() {}, bezierCurveTo() {}, closePath() {},
            }
            this.context = context
            return context
        }
    }
    document = new Events()
    document.body = new Element('body')
    document.documentElement = new Element('html')
    document.activeElement = document.body
    document.hasFocus = () => true
    document.createElement = tag => new Element(tag)
    document.getElementById = id => ids.get(id)
    const markup = fs.readFileSync(path.join(dungeon, 'index.html'), 'utf8')
    for (const match of markup.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)) {
        const element = new Element(match[1], match[2])
        element.hidden = /\bhidden\b/.test(match[0])
    }
    const element = id => ids.get(id)
    document.body.append(element('game'), element('panel'))
    const dialogIds = new Set(['panelTitle', 'panelText', 'terminalPanel', 'terminalLog', 'terminalForm', 'spellInput', 'whitePanel', 'whiteStats', 'whiteLog', 'notebook', 'spellList', 'panelActions'])
    for (const [id, item] of ids) if (!['game', 'panel'].includes(id)) (dialogIds.has(id) ? element('panel') : element('game')).append(item)
    for (const action of ['block', 'calm', 'cast']) {
        const button = new Element('button'); button.dataset.white = action; element('whitePanel').append(button)
    }
    for (const action of ['forward', 'backward', 'left', 'right']) {
        const button = new Element('button'); button.dataset.action = action; element('movement').append(button)
    }
    const window = new Events()
    window.parent = embedded ? { postMessage: (data, origin) => messages.push({ data, origin }) } : window
    window.location = { origin: 'http://goo.test', href: 'http://goo.test/index.html', reload() {} }
    window.matchMedia = () => ({ matches: reducedMotion })
    document.currentScript = { src: 'http://goo.test/shared/runtime.js' }
    const context = vm.createContext({ window, document, console, Math, URL, Float32Array, Uint8Array, Uint8ClampedArray,
        Image: class { complete = false; naturalWidth = 0 },
        performance: { now: () => now }, requestAnimationFrame: callback => { nextFrame = callback },
        fetch: async (url, options) => { requests.push({ url, options }); return { ok: responses.length ? responses.shift() : true } },
    })
    vm.runInContext(fs.readFileSync(path.resolve('private/dungeons/shared/runtime.js'), 'utf8'), context, { filename: 'shared/runtime.js' })
    window.DungeonStandards = { ...window.DungeonStandards, speech: {
        say: (text, speaker = 'narrator') => spoken.push({ text, speaker }),
        stop: () => { stops += 1 }, unlock: () => { unlocks += 1 },
    } }
    installInstantDungeonUI(context)
    for (const file of ['assets.js', 'world.js', 'renderer.js']) vm.runInContext(fs.readFileSync(path.join(dungeon, 'src', file), 'utf8'), context, { filename: file })
    const createRenderer = window.createGooRenderer
    window.createGooRenderer = (...args) => {
        const renderer = createRenderer(...args)
        return { applyTheme: renderer.applyTheme, render(...values) {
            frames.push({ player: { ...values[0] }, bob: values[4] })
            if (rendered === 0 || renderNext) { renderer.render(...values); rendered++; renderNext = false }
        } }
    }
    const app = fs.readFileSync(path.join(dungeon, 'src/app.js'), 'utf8').replace('    const held = new Set();', '    window.__test = { state, world };\n    const held = new Set();')
    vm.runInContext(app, context, { filename: 'app.js' })
    const { state, world } = window.__test
    function advance(milliseconds = 40) {
        for (let elapsed = 0; elapsed < milliseconds; elapsed += 20) { now += 20; const callback = nextFrame; nextFrame = null; callback(now) }
    }
    function key(value, type = 'keydown') { return window.emit(type, { key: value, repeat: false }) }
    function press(value) {
        const event = key(value)
        // Browser default activation is not implemented by the DOM double.
        if (!event.defaultPrevented && value === 'Enter' && document.activeElement.tagName === 'BUTTON') document.activeElement.click()
        key(value, 'keyup')
        return event
    }
    function step(value) { key(value); advance(20); key(value, 'keyup'); advance(20) }
    function dismiss() { element('panelActions').querySelector('button').click() }
    function send(type, data = {}, fields = {}) { return window.emit('message', { source: window.parent, origin: window.location.origin, data: { type, ...data }, ...fields }) }
    function access(unlocked = true, role = 'student') { send('professorbenjamin:dungeon-state', { state: { viewer: { role }, campaign: { id: 31 }, currentChamberId: 48, chambers: [{ id: 48, unlocked }] } }) }
    function face(direction) {
        let turns = ((Math.round((direction - state.player.dir) / (Math.PI / 2)) % 4) + 4) % 4
        while (turns-- > 0) step('d')
    }
    function approach(id) {
        const object = world.objects.find(item => item.id === id)
        const start = [Math.floor(state.player.x), Math.floor(state.player.y)]
        const targets = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => [Math.floor(object.x) + dx, Math.floor(object.y) + dy]).filter(([x, y]) => world.canWalk(x + 0.5, y + 0.5))
        const queue = [{ point: start, path: [] }], seen = new Set()
        let found
        for (let index = 0; index < queue.length; index++) {
            const current = queue[index], [x, y] = current.point, cell = `${x},${y}`
            if (seen.has(cell)) continue
            seen.add(cell)
            if (targets.some(([tx, ty]) => tx === x && ty === y)) { found = current; break }
            for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
                if (world.canWalk(x + dx + 0.5, y + dy + 0.5)) queue.push({ point: [x + dx, y + dy], path: [...current.path, Math.atan2(dy, dx)] })
            }
        }
        assert.ok(found, `reachable: ${id}`)
        for (const direction of found.path) { face(direction); step('w') }
        face(Math.atan2(object.y - state.player.y, object.x - state.player.x))
        assert.equal(element('interactButton').hidden, false, `interaction appears for ${id}`)
        press('Enter')
    }
    function spell(text) { element('spellInput').value = text; element('terminalForm').emit('submit') }
    function white(action) { element('whitePanel').querySelectorAll('button').find(button => button.dataset.white === action).click() }
    return { window, document, element, state, world, requests, messages, fills, frames, spoken, speech: () => ({ stops, unlocks }), advance, key, press, step, dismiss, send, access, approach, spell, white,
        renderAgain() { renderNext = true; state.dirty = true; advance(20) } }
}

function solve(h) {
    for (const id of ['clue-0', 'clue-1', 'clue-2']) { h.approach(id); h.dismiss() }
    h.approach('black')
    for (const spell of ['INSPECT BLACK_GOO', 'OPEN BLACK_GOO', 'RELEASE BLACK_GOO']) h.spell(spell)
    h.dismiss()
    h.approach('white')
    for (let index = 0; index < 3; index++) { h.white('block'); h.white('cast') }
    h.dismiss()
}
const settle = () => new Promise(resolve => setImmediate(resolve))

test('standalone controller supports keyboard exploration, both interfaces, rendering, and exit', () => {
    const h = harness()
    assert.equal(h.element('panel').open, true)
    assert.match(h.element('panelTitle').textContent, /Black Gooey/)
    h.advance()
    const spawn = { ...h.state.player }
    h.step('w')
    assert.deepEqual({ ...h.state.player }, spawn, 'opening modal prevents walking')
    h.press('Enter')
    assert.equal(h.element('panel').open, false)
    h.step('w')
    assert.equal(h.state.player.y, spawn.y - 1)
    for (const id of ['clue-0', 'clue-1', 'clue-2']) { h.approach(id); h.dismiss() }
    assert.equal(h.world.discovered.length, 3, 'all clues were reached and read using keyboard input')
    h.approach('black')
    h.renderAgain()
    assert.ok(h.fills.includes('#050505'), 'actual renderer draws black goo')
    const frozen = { ...h.state.player }
    assert.equal(h.press('w').defaultPrevented, false, 'terminal preserves normal letter input')
    assert.equal(h.press(' ').defaultPrevented, false, 'terminal preserves spaces')
    h.advance(200)
    assert.deepEqual({ ...h.state.player }, frozen)
    h.spell('open black goo')
    assert.match(h.element('terminalLog').textContent, /ERROR:.*Spell not recognized/)
    h.spell('HELP')
    assert.match(h.element('terminalLog').textContent, /Syntax: VERB BLACK_GOO/)
    for (const text of ['INSPECT BLACK_GOO', 'OPEN BLACK_GOO', 'RELEASE BLACK_GOO']) h.spell(text)
    assert.equal(h.world.blackResolved, true)
    h.dismiss()
    h.approach('white')
    h.renderAgain()
    assert.ok(h.fills.includes('#ffffff'), 'actual renderer draws white goo')
    h.white('cast')
    assert.match(h.element('whiteStats').textContent, /stability: 2\/3/)
    h.white('calm')
    for (let index = 0; index < 2; index++) { h.white('block'); h.white('cast') }
    assert.equal(h.world.whiteResolved, true)
    h.dismiss()
    h.approach('exit')
    assert.equal(h.world.completed, true)
    assert.equal(h.element('panelActions').querySelector('button').textContent, 'PLAY AGAIN')
    assert.equal(h.requests.length, 0, 'standalone completion never writes class progress')
})

test('walk and turn use the first dungeon timing and camera bounce while reduced motion stays still', () => {
    const h = harness({ reducedMotion: false })
    h.dismiss()
    const spawn = { ...h.state.player }
    h.key('w')
    h.advance(20)
    h.key('w', 'keyup')
    assert.equal(h.state.motion.duration, 250)
    h.advance(120)
    const frame = h.frames.at(-1)
    assert.ok(frame.player.y < spawn.y && frame.player.y > spawn.y - 1)
    assert.ok(frame.bob < -11, 'camera rises almost twelve pixels halfway through the step')
    h.advance(140)
    assert.equal(h.state.player.y, spawn.y - 1)
    assert.equal(h.frames.at(-1).bob, 0)
    h.key('d')
    h.advance(20)
    h.key('d', 'keyup')
    assert.equal(h.state.motion.duration, 190)
    h.advance(40)
    assert.ok(h.frames.at(-1).bob > 1.8, 'turn has the original gentle sway')
    h.window.emit('blur')
    assert.equal(h.state.motion, null)
    assert.equal(h.state.cameraBob, 0)

    const reduced = harness()
    reduced.dismiss()
    reduced.step('w')
    assert.equal(reduced.state.player.y, reduced.world.spawn.y - 1)
    assert.ok(reduced.frames.every(item => item.bob === 0))
})

test('opening, creature responses, and clues speak with their stable character identities and stop on dismissal', () => {
    const h = harness()
    assert.match(h.spoken[0].text, /Two goo creatures/)
    assert.equal(h.spoken[0].speaker, 'narrator')
    h.press('Enter')
    assert.ok(h.speech().unlocks > 0, 'real keyboard entry unlocks speech')
    h.approach('black')
    assert.equal(h.spoken.at(-1).speaker, 'black-goo')
    h.spell('HELP')
    assert.match(h.spoken.at(-1).text, /Syntax: VERB BLACK_GOO/)
    assert.equal(h.spoken.at(-1).speaker, 'black-goo')
    const beforeClose = h.speech().stops
    h.dismiss()
    assert.ok(h.speech().stops > beforeClose)
    h.approach('white')
    assert.equal(h.spoken.at(-1).speaker, 'white-goo')
    h.white('block')
    assert.equal(h.spoken.at(-1).text, h.element('whiteLog').textContent)
    assert.equal(h.spoken.at(-1).speaker, 'white-goo')
    const beforeHidden = h.speech().stops
    h.document.hidden = true
    h.document.emit('visibilitychange')
    assert.ok(h.speech().stops > beforeHidden)
})

test('embedded bridge ignores untrusted messages, gates play, and retries a failed completion once', async () => {
    const h = harness({ embedded: true, responses: [false, true] })
    h.advance()
    assert.equal(h.state.locked, true)
    assert.equal(h.element('panel').open, false)
    h.element('view').focus()
    h.step('w')
    assert.equal(h.state.player.y, h.world.spawn.y)
    assert.equal(h.requests.length, 0)
    h.send('professorbenjamin:focus')
    h.send('professorbenjamin:theme', { theme: { background: '#123456' } }, { origin: 'http://untrusted.test' })
    h.send('professorbenjamin:theme', { theme: { background: '#123456' } }, { source: {} })
    assert.equal(h.document.documentElement.attributes.get('--d-bg'), undefined)
    h.send('professorbenjamin:theme', { theme: { background: '#123456' } })
    assert.equal(h.document.documentElement.attributes.get('--d-bg'), '#123456')
    h.access(false)
    assert.equal(h.state.locked, true)
    h.access(true)
    assert.equal(h.element('panel').open, true)
    h.dismiss()
    solve(h)
    h.approach('exit')
    await settle()
    assert.equal(h.requests.length, 1)
    assert.match(h.element('panelText').textContent, /could not be saved/)
    h.element('panelActions').querySelector('button').click()
    // Repeated activation during the in-flight request must not duplicate it.
    h.press('Enter')
    await settle()
    assert.equal(h.requests.length, 2)
    assert.equal(h.requests[1].url, '/api/dungeon/state')
    assert.deepEqual(JSON.parse(h.requests[1].options.body), { action: 'complete', campaignId: 31, chamberId: 48 })
    assert.match(h.element('panelText').textContent, /progress is saved/)
    h.element('panelActions').querySelector('button').click()
    assert.equal(h.messages.length, 1)
    assert.equal(h.messages[0].data.reason, 'complete')
    assert.equal(h.messages[0].origin, 'http://goo.test')
})
