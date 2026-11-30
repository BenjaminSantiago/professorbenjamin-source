import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { installInstantDungeonUI } from './helpers/instant-dungeon-ui.mjs'

const dungeon = path.resolve('private/dungeons/roguelike')
const flush = () => new Promise(resolve => setImmediate(resolve))

// Execute the shipped controller, world, art manifest, and one real renderer
// frame with DOM/canvas doubles. This verifies protocol behavior, not layout.
function harness({ embedded = true, pathname = '/api/dungeon/assets/roguelike/index.html', reducedMotion = false } = {})
{
    const ids = new Map(), replies = [], requests = [], messages = [], worlds = [], seeds = [], frames = [], spoken = []
    let document, renderCalls = 0, actualFrames = 0, now = 200, callbacks = [], stops = 0, unlocks = 0
    class Events
    {
        listeners = new Map()
        addEventListener(type, callback)
        {
            if(!this.listeners.has(type)) this.listeners.set(type, [])
            this.listeners.get(type).push(callback)
        }
        emit(type, fields = {})
        {
            const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, ...fields }
            for(const callback of this.listeners.get(type) || []) callback(event)
            return event
        }
    }
    function matches(element, selector)
    {
        return selector.split(',').some(part =>
        {
            const value = part.trim()
            if(value === '[data-action]') return Boolean(element.dataset.action)
            if(value.startsWith('#')) return element.id === value.slice(1)
            if(value === 'button:not([hidden]):not(:disabled)') return element.tagName === 'BUTTON' && !element.hidden && !element.disabled
            return element.tagName === value.toUpperCase()
        })
    }
    class Element extends Events
    {
        constructor(tag = 'div', id = '')
        {
            super()
            Object.assign(this, { tagName: tag.toUpperCase(), id, children: [], dataset: {}, attributes: new Map(), hidden: false, disabled: false, open: false, textContent: '', width: 760, height: 480 })
            this.style = { setProperty: (key, value) => this.attributes.set(key, value) }
            const classes = new Set()
            this.classList = { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) }
            if(id) ids.set(id, this)
        }
        append(...children) { for(const child of children) { child.parentElement = this; this.children.push(child) } }
        replaceChildren(...children) { this.children = []; this.append(...children) }
        querySelectorAll(selector) { return this.children.flatMap(child => [...(matches(child, selector) ? [child] : []), ...child.querySelectorAll(selector)]) }
        querySelector(selector) { return this.querySelectorAll(selector)[0] || null }
        closest(selector) { return matches(this, selector) ? this : this.parentElement?.closest(selector) || null }
        focus() { document.activeElement = this }
        click() { if(!this.disabled) this.emit('click') }
        showModal() { this.open = true }
        close() { this.open = false }
        setAttribute(name, value) { this.attributes.set(name, String(value)) }
        getContext()
        {
            if(this.context) return this.context
            let pixels
            this.context = {
                createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
                putImageData: image => { pixels = image },
                getImageData: () => ({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
                drawImage: source => { if(source.getContext) pixels = source.getContext().snapshot() },
                snapshot: () => pixels,
                clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}, save() {}, restore() {},
                beginPath() {}, rect() {}, clip() {}, arc() {}, fill() {}, translate() {}, rotate() {},
                moveTo() {}, lineTo() {}, closePath() {},
            }
            return this.context
        }
    }
    document = new Events()
    document.body = new Element('body')
    document.documentElement = new Element('html')
    document.activeElement = document.body
    document.hidden = false
    document.createElement = tag => new Element(tag)
    document.getElementById = id => ids.get(id)
    document.querySelectorAll = selector => document.body.querySelectorAll(selector)
    const markup = fs.readFileSync(path.join(dungeon, 'index.html'), 'utf8')
    for(const match of markup.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g))
    {
        const element = new Element(match[1], match[2])
        element.hidden = /\bhidden\b/.test(match[0])
        const action = /data-action="([^"]+)"/.exec(match[0])
        if(action) element.dataset.action = action[1]
    }
    const element = id => ids.get(id)
    document.body.append(element('game'))
    const dialogChildren = new Set(['dialogueTitle', 'dialogueText', 'saveStatus', 'dialogueActions'])
    const dialogButtons = new Set(['start', 'resume', 'retrySave'])
    for(const [id, item] of ids)
    {
        if(id === 'game') continue
        const parent = dialogButtons.has(id) ? element('dialogueActions') : dialogChildren.has(id) ? element('dialogue') : element('game')
        parent.append(item)
    }
    for(const match of markup.matchAll(/<button\b[^>]*data-action="([^"]+)"[^>]*>/g))
    {
        if(/\bid="/.test(match[0])) continue
        const button = new Element('button')
        button.dataset.action = match[1]
        element('game').append(button)
    }
    const window = new Events()
    window.parent = embedded ? { postMessage: (data, origin) => messages.push({ data, origin }) } : window
    window.location = { origin: 'http://roguelike.test', pathname, href: `http://roguelike.test${pathname}` }
    window.setInterval = () => 1
    window.matchMedia = () => ({ matches: reducedMotion })
    document.currentScript = { src: 'http://roguelike.test/shared/runtime.js' }
    const context = vm.createContext({
        window, document, Element, console, Math, URL, Float32Array, Uint8Array, Uint8ClampedArray,
        performance: { now: () => now }, requestAnimationFrame: callback => callbacks.push(callback),
        Image: class { complete = false; naturalWidth = 0 },
        fetch: async (url, options) =>
        {
            requests.push({ url, method: options.method, body: JSON.parse(options.body) })
            const response = replies.shift()
            if(!response) throw new Error('Unexpected request: no test response supplied')
            if(response.error) throw response.error
            return { ok: response.status >= 200 && response.status < 300, json: async () => response.body }
        },
    })
    vm.runInContext(fs.readFileSync(path.resolve('private/dungeons/shared/runtime.js'), 'utf8'), context, { filename: 'shared/runtime.js' })
    window.DungeonStandards = { ...window.DungeonStandards, speech: {
        say: (text, speaker = 'narrator') => spoken.push({ text, speaker }),
        stop: () => { stops += 1 }, unlock: () => { unlocks += 1 },
    } }
    installInstantDungeonUI(context)
    for(const file of ['world.js', 'art.js', 'renderer.js']) vm.runInContext(fs.readFileSync(path.join(dungeon, 'src', file), 'utf8'), context, { filename: file })
    const createWorld = window.RoguelikeWorld.create
    window.RoguelikeWorld.create = seed =>
    {
        const world = createWorld(seed)
        worlds.push(world)
        seeds.push(seed)
        return world
    }
    const createRenderer = window.createRoguelikeRenderer
    window.createRoguelikeRenderer = (...args) =>
    {
        const renderer = createRenderer(...args)
        return { applyTheme: renderer.applyTheme, render(...values)
        {
            renderCalls += 1
            frames.push({ player: { ...values[0] }, bob: values[1] })
            if(actualFrames === 0) { renderer.render(...values); actualFrames += 1 }
        } }
    }
    vm.runInContext(fs.readFileSync(path.join(dungeon, 'src/app.js'), 'utf8'), context, { filename: 'app.js' })
    function send(type, data = {}, fields = {}) { return window.emit('message', { origin: window.location.origin, source: window.parent, data: { type, ...data }, ...fields }) }
    function access(role = 'student', campaignId = 71, fields = {})
    {
        send('professorbenjamin:dungeon-state', { state: { viewer: { role }, campaign: { id: campaignId, freePlayEnabled: true }, currentChamberId: 72, chambers: [{ id: 72, unlocked: true }] } }, fields)
    }
    function key(value) { return document.emit('keydown', { key: value, target: document.activeElement, repeat: false }) }
    return {
        element, document, window, requests, messages, worlds, seeds, frames, spoken, access, send, key,
        speech: () => ({ stops, unlocks }),
        advance(milliseconds) { now += milliseconds; const pending = callbacks; callbacks = []; for(const callback of pending) callback(now) },
        reply: (body, status = 200) => replies.push({ body, status }),
        fail: message => replies.push({ error: new Error(message) }),
        world: () => worlds.at(-1),
        action: name => document.querySelectorAll('[data-action]').find(button => button.dataset.action === name),
        rendering: () => ({ renderCalls, actualFrames }),
    }
}

test('actual bundle loads as an untracked local demo with working controls, map, and renderer', async () =>
{
    const h = harness({ embedded: false, pathname: '/index.html' })
    assert.equal(h.element('dialogue').open, true)
    assert.equal(h.element('start').disabled, false)
    assert.equal(h.action('forward').disabled, true)
    h.element('start').click()
    await flush()
    assert.equal(h.requests.length, 0)
    assert.equal(h.element('dialogue').open, false)
    assert.equal(h.action('forward').disabled, false)
    assert.match(h.element('runStatus').textContent, /LOCAL DEMO/)
    const direction = h.world().player.dir
    h.key('d')
    assert.equal(h.world().player.dir, direction + Math.PI / 2)
    h.key('m')
    assert.equal(h.element('map').hidden, false)
    assert.equal(h.rendering().actualFrames, 1)
    h.element('leave').click()
    await flush()
    assert.equal(h.world().outcome, 'abandoned')
    assert.equal(h.requests.length, 0)
    assert.match(h.element('saveStatus').textContent, /No extra credit awarded/)
})

test('walk interpolates and bounces without replaying turns; turning sways and costs no turn', async () =>
{
    const h = harness()
    h.access('admin')
    h.reply({ ok: true, tracked: false, seed: 420 })
    h.element('start').click()
    await flush()
    const world = h.world(), from = { ...world.player }
    h.key('w')
    const target = { ...world.player }
    assert.equal(world.turns, 1)
    assert.ok(target.x !== from.x || target.y !== from.y)
    assert.deepEqual(h.frames.at(-1).player, from, 'camera starts at the old tile')
    h.key('w')
    h.key('3')
    assert.equal(world.turns, 1, 'input during movement cannot add another gameplay turn')
    h.advance(125)
    for(const field of ['x', 'y']) assert.ok(Math.abs(h.frames.at(-1).player[field] - (from[field] + target[field]) / 2) < 0.001)
    assert.equal(h.frames.at(-1).bob, -12)
    assert.equal(world.turns, 1, 'render frames do not advance enemies')
    h.advance(125)
    assert.deepEqual(h.frames.at(-1).player, target)
    assert.equal(h.frames.at(-1).bob, 0)
    h.key('d')
    h.advance(47.5)
    assert.equal(h.frames.at(-1).bob, 2)
    assert.equal(world.turns, 1)
    h.window.emit('blur')
    assert.deepEqual(h.frames.at(-1).player, { ...world.player }, 'blur settles the committed turn without reverting gameplay')
    assert.equal(h.frames.at(-1).bob, 0)
})

test('reduced motion removes camera bounce without changing the expedition turn', async () =>
{
    const h = harness({ reducedMotion: true })
    h.access('admin')
    h.reply({ ok: true, tracked: false, seed: 420 })
    h.element('start').click()
    await flush()
    h.key('w')
    h.advance(1)
    assert.equal(h.world().turns, 1)
    assert.deepEqual(h.frames.at(-1).player, { ...h.world().player })
    assert.ok(h.frames.every(frame => frame.bob === 0))
})

test('dialogue and action narration speak, enemy inspections use distinct stable speakers, and hiding stops speech', async () =>
{
    const h = harness()
    assert.match(h.spoken[0].text, /Recover three relics/)
    assert.equal(h.spoken[0].speaker, 'narrator')
    h.access('admin')
    h.reply({ ok: true, tracked: false, seed: 420 })
    h.element('start').click()
    await flush()
    assert.ok(h.speech().unlocks > 0)
    const world = h.world()
    world.enemies.length = 0
    for(const [kind, label] of [['chaser', 'PROWLER'], ['guard', 'WARDEN'], ['ranged', 'HEXER']])
    {
        world.enemies.splice(0, world.enemies.length, {
            kind, label, id: `test-${kind}`, hp: 3, description: `${label} description.`,
            x: world.player.x + Math.round(Math.cos(world.player.dir)),
            y: world.player.y + Math.round(Math.sin(world.player.dir)),
        })
        h.key('e')
        assert.equal(h.spoken.at(-1).speaker, label.toLowerCase())
        assert.match(h.spoken.at(-1).text, /description/)
    }
    world.enemies.length = 0
    h.key('3')
    assert.equal(h.spoken.at(-1).speaker, 'narrator')
    assert.match(h.spoken.at(-1).text, /Guard/)
    h.element('help').click()
    assert.equal(h.spoken.at(-1).speaker, 'narrator')
    const beforeClose = h.speech().stops
    h.element('resume').click()
    assert.ok(h.speech().stops > beforeClose)
    const beforeHidden = h.speech().stops
    h.document.hidden = true
    h.document.emit('visibilitychange')
    assert.ok(h.speech().stops > beforeHidden)
})

test('teacher preview requires successful start but never sends a student finish', async () =>
{
    const h = harness()
    h.access('admin')
    h.reply({ ok: true, preview: true, tracked: false, run: null, seed: 420 })
    h.element('start').click()
    await flush()
    assert.deepEqual(h.requests[0], { url: '/api/dungeon/play', method: 'POST', body: { action: 'start', campaignId: 71, mode: 'roguelike' } })
    assert.equal(h.world().seed, 420)
    assert.match(h.element('runStatus').textContent, /TEACHER PREVIEW/)
    h.key('w')
    assert.equal(h.world().turns, 1)
    h.element('leave').click()
    await flush()
    assert.equal(h.requests.length, 1)
    assert.equal(h.messages.length, 1)
    assert.equal(h.messages[0].data.type, 'professorbenjamin:dungeon-close')
    assert.equal(h.messages[0].origin, h.window.location.origin)
})

test('inactive and failed student starts leave the game disabled even when parent state claims activation', async () =>
{
    const h = harness()
    h.access('student')
    h.reply({ error: 'Free play has not been enabled for this class.' }, 403)
    h.element('start').click()
    await flush()
    assert.equal(h.worlds.length, 0)
    assert.equal(h.element('dialogue').open, true)
    assert.equal(h.action('forward').disabled, true)
    assert.match(h.element('dialogueText').textContent, /not been enabled/)
    h.key('w')
    h.action('forward').click()
    assert.equal(h.worlds.length, 0)
    h.fail('Connection lost')
    h.element('start').click()
    await flush()
    assert.equal(h.worlds.length, 0)
    assert.equal(h.action('attack').disabled, true)
    assert.match(h.element('dialogueText').textContent, /Connection lost/)
})

test('only messages from the same-origin parent can bind campaign access or change theme', async () =>
{
    const h = harness()
    h.access('admin', 999, { origin: 'https://other.example' })
    h.access('admin', 998, { source: {} })
    h.send('professorbenjamin:theme', { theme: { background: '#ff0000' } }, { origin: 'https://other.example' })
    assert.equal(h.element('start').disabled, true)
    assert.equal(h.document.documentElement.attributes.has('--bg'), false)
    h.element('start').click()
    assert.equal(h.requests.length, 0)
    h.access('student', 71)
    h.send('professorbenjamin:theme', { theme: { background: '#123456', foreground: '#ffffff', colors: ['#00ffff', '#ff00ff', '#ffff00'] } })
    assert.equal(h.document.documentElement.attributes.get('--bg'), '#123456')
    h.reply({ ok: true, tracked: true, run: { id: 901, startedAt: '2026-10-03T12:00:00Z' }, seed: 12345 })
    h.element('start').click()
    await flush()
    assert.equal(h.requests[0].body.campaignId, 71)
    assert.deepEqual(h.seeds, [12345])
    assert.match(h.element('runStatus').textContent, /CLASS EXPEDITION/)
    const position = { ...h.world().player }
    h.key('w')
    assert.notEqual(JSON.stringify(h.world().player), JSON.stringify(position))
    assert.equal(h.world().turns, 1)
})

test('a tracked defeat saves the real outcome and blocks another run until a failed save succeeds', async () =>
{
    const h = harness()
    h.access('student')
    h.reply({ ok: true, tracked: true, run: { id: 902 }, seed: 6 })
    h.element('start').click()
    await flush()
    const world = h.world()
    world.hp = 1
    world.enemies.splice(0, world.enemies.length, {
        id: 'nearby-guard', kind: 'guard', label: 'WARDEN', hp: 5, damage: 2, alert: true,
        x: world.player.x + 1, y: world.player.y, height: 0.8,
    })
    h.fail('Temporary connection failure')
    h.key('1')
    await flush()
    assert.equal(world.outcome, 'defeated')
    assert.equal(h.requests[1].body.runId, 902)
    assert.equal(h.requests[1].body.outcome, 'defeated')
    assert.deepEqual(h.requests[1].body.stats, { turns: 1, kills: 0, relics: 0 })
    assert.equal(h.requests[1].body.score, world.score)
    assert.equal(Object.hasOwn(h.requests[1].body, 'extraCreditPoints'), false)
    assert.equal(h.element('retrySave').hidden, false)
    assert.equal(h.element('start').disabled, true)
    assert.equal(h.action('attack').disabled, true)
    h.element('start').click()
    h.element('start').emit('click') // Even forced dispatch must respect the controller guard.
    await flush()
    assert.equal(h.requests.length, 2)
    assert.equal(h.worlds.length, 1)
    h.reply({ ok: true, note: 'Extra credit remains pending teacher review.' })
    h.element('retrySave').click()
    await flush()
    assert.deepEqual(h.requests[2].body, h.requests[1].body)
    assert.equal(h.element('retrySave').hidden, true)
    assert.equal(h.element('start').disabled, false)
    assert.match(h.element('saveStatus').textContent, /pending teacher review/)
    h.reply({ ok: true, tracked: true, run: { id: 903 }, seed: 7 })
    h.element('start').click()
    await flush()
    assert.equal(h.requests[3].body.action, 'start')
    assert.deepEqual(h.seeds, [6, 7])
    assert.equal(h.world().outcome, null)
})

test('walking onto the stairs with three relics finishes and saves an escaped tracked run once', async () =>
{
    const h = harness()
    h.access()
    h.reply({ ok: true, tracked: true, run: { id: 904 }, seed: 12 })
    h.element('start').click()
    await flush()
    const world = h.world(), stairs = world.objects.find(object => object.kind === 'exit')
    world.relics = 3
    world.enemies.length = 0
    Object.assign(world.player, { x: stairs.x + 1, y: stairs.y, dir: Math.PI })
    h.reply({ ok: true, note: 'Extra credit remains pending teacher review.' })
    h.key('w')
    await flush()
    assert.equal(world.outcome, 'escaped')
    assert.equal(h.requests[1].body.outcome, 'escaped')
    assert.equal(h.requests[1].body.stats.relics, 3)
    assert.equal(h.element('dialogueTitle').textContent, 'Expedition complete')
    assert.equal(h.element('start').disabled, false)
    h.key('w')
    await flush()
    assert.equal(h.requests.length, 2)
})

test('opening a campaign URL directly still enforces activation before play', async () =>
{
    const h = harness({ embedded: false, pathname: '/api/dungeon/assets/campaigns/88/roguelike/index.html' })
    assert.equal(h.element('start').disabled, false)
    h.reply({ error: 'Free play has not been enabled for this class.' }, 403)
    h.element('start').click()
    await flush()
    assert.equal(h.requests[0].body.campaignId, 88)
    assert.equal(h.worlds.length, 0)
    assert.equal(h.action('forward').disabled, true)
})
