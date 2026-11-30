import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

function setup() {
    const timers = new Map(), spoken = [], rates = []
    let sequence = 0, completed = 0
    class Element {
        children = []; dataset = {}; attributes = {}; handlers = {}; hidden = false
        style = { setProperty: (key, value) => { this.style[key] = value } }
        classList = { add() {}, remove() {} }
        setAttribute(key, value) { this.attributes[key] = value }
        removeAttribute(key) { delete this.attributes[key] }
        replaceChildren() { this.children = [] }
        append(...children) { for(const child of children) { child.parentElement = this; this.children.push(child) } }
        remove() { if(this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this) }
        addEventListener(type, callback) { this.handlers[type] = callback }
        focus() {}
        emit(type, values) { const event = { preventDefault() { this.prevented = true }, stopImmediatePropagation() { this.stopped = true }, ...values }; this.handlers[type]?.(event); return event }
    }
    const game = { getBoundingClientRect: () => ({ left: 150, bottom: 720, width: 760, height: 480 }) }
    const document = { createElement: () => new Element(), documentElement: new Element(), getElementById: () => game }
    const window = { document, innerHeight: 900, addEventListener() {}, DungeonStandards: { SPEECH_FAST_RATE: 2.6, speech: {
        say(text, speaker, options) { let resolve; const promise = new Promise(done => { resolve = done }); spoken.push({ text, speaker, resolve, start: info => options.onStart(info) }); return promise },
        stop() {}, accelerate: rate => rates.push(rate),
    } } }
    const context = vm.createContext({ window, document, Promise, setTimeout: callback => { timers.set(++sequence, callback); return sequence }, clearTimeout: id => timers.delete(id) })
    vm.runInContext(fs.readFileSync('private/dungeons/shared/interface.js', 'utf8'), context)
    const panel = new Element(), text = new Element(), actions = new Element(), controls = [new Element()]
    const presenter = window.DungeonUI.dialogue({ panel, text, actions, controls, onReady() { completed++ } })
    function tick(times = 1) { for(let n = 0; n < times; n++) { const jobs = [...timers]; timers.clear(); for(const [, callback] of jobs) callback() } }
    return { ui: window.DungeonUI, panel, text, actions, controls, presenter, spoken, rates, tick, Element, completed: () => completed }
}

test('Space accelerates speech and text, never dismissing the line; Continue waits for both', async () => {
    const h = setup()
    h.presenter.show('The hidden door is behind us.', 'beholder')
    assert.equal(h.actions.hidden, true)
    assert.equal(h.controls[0].inert, true)
    assert.equal(h.text.textContent, '')
    h.tick(30)
    assert.equal(h.text.textContent, '', 'text waits for actual playback, including slow synthesis')
    h.spoken[0].start()
    const firstCount = h.text.textContent.length
    const event = h.panel.emit('keydown', { key: ' ' })
    assert.equal(event.prevented, true)
    assert.equal(event.stopped, true)
    h.tick()
    assert.equal(h.text.textContent.length - firstCount, 3)
    assert.deepEqual(h.rates, [2.6])
    h.tick(30)
    assert.equal(h.actions.hidden, true, 'full text alone does not skip the audio')
    h.spoken[0].resolve({ status: 'ended' }); await Promise.resolve()
    assert.equal(h.presenter.ready, true)
    assert.equal(h.actions.hidden, false)
    assert.equal(h.completed(), 1)
    assert.equal(h.panel.emit('keydown', { key: ' ', repeat: true }).prevented, true, 'held key cannot activate Continue')
    h.panel.emit('keyup', { key: ' ' })
    assert.equal(h.panel.emit('keydown', { key: 'Enter' }).prevented, undefined)
})

test('cancelled or unavailable audio still allows the visible text to finish, and stale lines cannot unlock new choices', async () => {
    const h = setup()
    h.presenter.show('Old line', 'beholder')
    h.presenter.show('New line', 'vampire')
    h.spoken[0].resolve({ status: 'cancelled' }); await Promise.resolve(); h.tick(30)
    assert.equal(h.actions.hidden, true)
    h.spoken[1].resolve({ status: 'unavailable' }); await Promise.resolve()
    h.tick(30)
    assert.equal(h.actions.hidden, false)
    assert.equal(h.text.textContent, 'New line')
})

test('item pickups show the whole line and accept one dismissal key while narration is still playing', () => {
    const h = setup()
    h.presenter.show('You got 5 bombs', 'narrator', { instant: true })
    assert.equal(h.text.textContent, '')
    h.spoken[0].start()
    assert.equal(h.text.textContent, 'You got 5 bombs')
    assert.equal(h.presenter.ready, true)
    assert.equal(h.actions.hidden, false)
    for(const key of ['Enter', ' ']) assert.equal(h.panel.emit('keydown', { key }).prevented, undefined)
    assert.deepEqual(h.rates, [])
})

test('static controls are readable before the first audio gesture', () => {
    const h = setup()
    h.presenter.show('WASD / ARROWS TO MOVE\nM TO TOGGLE MAP', 'narrator', { instant: true, speak: false })
    assert.equal(h.text.textContent, 'WASD / ARROWS TO MOVE\nM TO TOGGLE MAP')
    assert.equal(h.presenter.ready, true)
    assert.equal(h.actions.hidden, false)
    assert.equal(h.spoken.length, 0)
})

test('dialogue is placed within the raycast frame, not at the browser window bottom', () => {
    const h = setup(); h.presenter.show('A line')
    assert.ok(Math.abs(parseFloat(h.panel.style.left) - 180.4) < 0.001)
    assert.equal(h.panel.style.bottom, '204px')
    assert.equal(h.panel.style.width, '699.2px')
    assert.equal(h.panel.style.maxHeight, '336px')
    h.panel.dataset.dialogueSize = 'compact'
    h.presenter.show('You got 5 bombs')
    assert.equal(h.panel.style.width, '420px')
    assert.equal(h.panel.style.left, '320px')
})

test('centered notices use the game frame and the following NPC dialogue returns to the bottom', () => {
    const h = setup()
    h.panel.dataset.dialoguePosition = 'center'
    h.panel.dataset.dialogueSize = 'compact'
    h.presenter.show('It seems blastable.')
    assert.equal(h.panel.style.top, '480px')
    assert.equal(h.panel.style.left, '320px')
    assert.equal(h.panel.style.bottom, 'auto')
    assert.equal(h.panel.style.transform, 'translateY(-50%)')
    h.panel.dataset.dialoguePosition = 'bottom'
    h.panel.dataset.dialogueSize = 'full'
    h.presenter.show('I can make doors.', 'character-1')
    assert.equal(h.panel.style.top, 'auto')
    assert.equal(h.panel.style.bottom, '204px')
    assert.equal(h.panel.style.transform, 'none')
})

test('health shows only remaining solid hearts on every health scale', () => {
    const h = setup(), element = new h.Element()
    h.ui.health(element, 7, 14)
    assert.equal(element.children[0].textContent, 'HP')
    assert.equal(element.children[1].children.map(heart => heart.textContent).join(''), '\u2665'.repeat(3))
    assert.equal(element.attributes['aria-label'], 'Health: 7 of 14')
    h.ui.health(element, 0, 5)
    assert.equal(element.children[1].children.length, 0)
    h.ui.health(element, 4, 5)
    assert.equal(element.children[1].children.length, 4)
})

test('RGB text selects blue on white and CMYK selects a readable palette color on black', () => {
    const { ui } = setup()
    assert.equal(ui.readableColor({ background: '#fff', foreground: '#000', colors: ['#ff0000', '#00ff00', '#0000ff'] }), '#0000ff')
    assert.equal(ui.readableColor({ background: '#000', foreground: '#fff', colors: ['#00ffff', '#ff00ff', '#ffff00'] }), '#ffff00')
})

test('Enter reveals the complete line without dismissing dialogue or skipping the speech gate', async () => {
    const h = setup()
    const line = 'This entire message is readable immediately when Enter is pressed.'
    h.presenter.show(line, 'character-1')
    const event = h.panel.emit('keydown', { key: 'Enter' })
    assert.equal(event.prevented, true)
    assert.equal(h.text.textContent, line, 'also works while waiting for speech synthesis')
    assert.equal(h.actions.hidden, true)
    h.spoken[0].start(); h.tick()
    assert.equal(h.text.textContent, line, 'late speech startup cannot erase revealed text')
    h.spoken[0].resolve({ status: 'ended' }); await Promise.resolve()
    assert.equal(h.presenter.ready, true)
    assert.equal(h.panel.emit('keydown', { key: 'Enter', repeat: true }).prevented, true)
    h.panel.emit('keyup', { key: 'Enter' })
    assert.equal(h.panel.emit('keydown', { key: 'Enter' }).prevented, undefined)
})

test('passive statuses stack in arrival order, keep separate titles, and give queued messages their full display time', () => {
    const h = setup(), container = new h.Element()
    const queue = h.ui.statusQueue({ container, maximum: 2 })
    queue.push('Walk', { title: 'Controls', duration: 1000 })
    queue.push('Turn', { title: 'Controls', duration: 2000 })
    queue.push('You got 3 bombs', { duration: 1000 })
    const texts = () => container.children.map(entry => entry.children[1].textContent)
    assert.deepEqual(texts(), ['Walk', 'Turn'])
    assert.equal(container.children[0].children[0].hidden, false)
    assert.equal(container.children[1].children[0].hidden, true)
    assert.equal(h.spoken.length, 0)
    queue.update(1000)
    assert.deepEqual(texts(), ['Turn', 'You got 3 bombs'])
    assert.equal(container.children[0].children[0].hidden, false)
    queue.update(1999)
    assert.equal(container.children.length, 2)
    queue.update(2000)
    assert.equal(container.hidden, true)
    queue.push('Building', { key: 'building', duration: Infinity })
    queue.push('Building 50%', { key: 'building', duration: Infinity })
    assert.deepEqual(texts(), ['Building 50%'])
    queue.remove('building')
    assert.equal(container.hidden, true)
    queue.push('Old message'); queue.clear(); queue.update(99999)
    assert.equal(container.hidden, true)
    assert.deepEqual(texts(), [])
})
