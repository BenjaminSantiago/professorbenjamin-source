import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const sandbox = { window: {} }
vm.createContext(sandbox)
vm.runInContext(fs.readFileSync(new URL('../private/dungeons/black-goo-universe/src/world.js', import.meta.url), 'utf8'), sandbox)
const { create, spells } = sandbox.window.GooWorld

test('terminal accepts only discovered exact spells and the correct sequence', () => {
    const world = create()
    assert.equal(world.command(spells[0]).ok, false)
    assert.equal(world.command('HELP').ok, true)
    for (let index = 0; index < 3; index += 1) world.discover(index)
    for (const invalid of ['inspect BLACK_GOO', 'INSPECT  BLACK_GOO', 'INSPECT BLACK_GOO;', '<script>alert(1)</script>', 'process.exit()', '', 'x'.repeat(81)]) {
        assert.equal(world.command(invalid).ok, false)
    }
    assert.equal(world.blackStage, 0)
    assert.equal(world.command(spells[2]).ok, false)
    for (const spell of spells) assert.equal(world.command(spell).ok, true)
    assert.equal(world.blackResolved, true)
    assert.equal(world.command(spells[0]).ok, true)
    assert.equal(world.blackStage, 3)
})

test('white goo visible actions give predictable protected casts and recovery', () => {
    const world = create()
    world.act('cast')
    assert.equal(world.white.stability, 2)
    world.act('calm')
    assert.equal(world.white.stability, 3)
    world.act('block')
    world.act('cast')
    assert.equal(world.white.stability, 3)
    assert.equal(world.white.guarded, false)
    assert.equal(world.act('unrecognized').ok, false)
    world.act('block')
    world.act('cast')
    assert.equal(world.whiteResolved, true)
})

test('exit cannot complete until both independent encounters are resolved', () => {
    const world = create()
    assert.equal(world.leave().ok, false)
    for (let index = 0; index < 3; index += 1) { world.discover(index); world.command(spells[index]) }
    assert.equal(world.leave().ok, false)
    for (let index = 0; index < 3; index += 1) { world.act('block'); world.act('cast') }
    assert.equal(world.leave().ok, true)
    assert.equal(world.completed, true)
    assert.equal(world.objects.find(object => object.id === 'exit').label, 'EXIT OPEN')
})

test('each encounter, clue, and exit has a reachable adjacent interaction cell', () => {
    const world = create()
    const queue = [{ x: Math.floor(world.spawn.x), y: Math.floor(world.spawn.y) }]
    const seen = new Set()
    for (let index = 0; index < queue.length; index += 1) {
        const point = queue[index]
        const key = `${point.x},${point.y}`
        if (seen.has(key)) continue
        seen.add(key)
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
            const next = { x: point.x + dx, y: point.y + dy }
            if (world.canWalk(next.x + 0.5, next.y + 0.5) && !seen.has(`${next.x},${next.y}`)) queue.push(next)
        }
    }
    for (const object of world.objects) {
        const x = Math.floor(object.x), y = Math.floor(object.y)
        assert.ok([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`)), object.id)
    }
})
