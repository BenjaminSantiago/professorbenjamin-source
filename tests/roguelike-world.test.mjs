import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const sandbox = { window: {} }
vm.createContext(sandbox)
vm.runInContext(fs.readFileSync(new URL('../private/dungeons/roguelike/src/world.js', import.meta.url), 'utf8'), sandbox)
const { create, enemyTypes } = sandbox.window.RoguelikeWorld
function arena()
{
    const world = create(1)
    world.map = ['#########', ...Array(7).fill('#.......#'), '#########']
    world.player = { x: 2.5, y: 4.5, dir: 0 }
    world.enemies.length = 0
    world.objects.length = 0
    return world
}
function enemy(kind, x, y)
{
    return { ...enemyTypes[kind], id: `test-${kind}`, kind, x: x + 0.5, y: y + 0.5, alert: false, charging: false }
}
function connected(world)
{
    const queue = [[Math.floor(world.player.x), Math.floor(world.player.y)]]
    const seen = new Set()
    for(let index = 0; index < queue.length; index += 1)
    {
        const [x, y] = queue[index]
        if(seen.has(`${x},${y}`)) continue
        seen.add(`${x},${y}`)
        for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if(world.map[y + dy]?.[x + dx] === '.') queue.push([x + dx, y + dy])
    }
    return seen
}

test('seeded rooms and corridors are connected and every enemy, supply, relic, and exit is reachable', () =>
{
    assert.equal(JSON.stringify(create(25).map), JSON.stringify(create(25).map))
    assert.notEqual(JSON.stringify(create(25).map), JSON.stringify(create(26).map))
    for(let seed = 0; seed < 40; seed += 1)
    {
        const world = create(seed), seen = connected(world)
        assert.equal(world.rooms.length, 9)
        assert.equal(world.enemies.length, 8)
        assert.equal(world.objects.filter(object => object.kind === 'relic').length, 3)
        for(const item of [...world.enemies, ...world.objects]) assert.ok(seen.has(`${Math.floor(item.x)},${Math.floor(item.y)}`))
        assert.equal(world.map[0].includes('.'), false)
        assert.equal(world.map.at(-1).includes('.'), false)
        assert.equal(world.isWalkable(-1, -1), false)
        assert.equal(world.isWalkable(NaN, 1), false)
    }
})

test('blocked moves and inspecting do not spend turns; rotation is free', () =>
{
    const world = arena()
    world.player.x = 1.5
    world.player.dir = Math.PI
    assert.equal(world.act('forward')[0].type, 'blocked')
    assert.equal(world.turns, 0)
    world.inspect()
    world.act('left')
    assert.equal(world.turns, 0)
    assert.equal(world.act('unknown').length, 0)
    world.act('forward')
    assert.equal(world.turns, 1)
})

test('sword and bolt use range, walls, and resources; defeats score only once', () =>
{
    const world = arena()
    world.enemies.push(enemy('chaser', 3, 4))
    assert.equal(world.isWalkable(3.5, 4.5), false)
    world.act('attack')
    assert.equal(world.enemies[0].hp, 1)
    assert.equal(world.hp, 13)
    world.act('attack')
    assert.equal(world.enemies.length, 0)
    assert.equal(world.kills, 1)
    assert.equal(world.score, 25)
    assert.equal(world.act('attack')[0].type, 'blocked')
    assert.equal(world.kills, 1)
    world.enemies.push(enemy('chaser', 5, 4))
    world.map[4] = '#...#...#'
    assert.equal(world.act('spell')[0].type, 'blocked')
    assert.equal(world.mana, 6)
    world.map[4] = '#.......#'
    world.act('spell')
    assert.equal(world.enemies.length, 0)
    assert.equal(world.mana, 4)
    assert.equal(world.kills, 2)
})

test('guard restores mana and absorbs damage; potions clamp health and do not become negative', () =>
{
    const world = arena()
    world.mana = 0
    world.enemies.push(enemy('guard', 3, 4))
    world.act('guard')
    assert.equal(world.hp, 14)
    assert.equal(world.mana, 1)
    assert.equal(world.act('spell')[0].type, 'blocked')
    world.enemies.length = 0
    assert.equal(world.act('heal')[0].type, 'blocked')
    assert.equal(world.potions, 2)
    world.hp = 11
    world.act('heal')
    assert.equal(world.hp, 14)
    assert.equal(world.potions, 1)
    world.hp = 1
    world.act('heal')
    assert.equal(world.hp, 7)
    assert.equal(world.potions, 0)
    assert.equal(world.act('heal')[0].type, 'blocked')
    assert.equal(world.potions, 0)
})

test('ranged enemies telegraph before firing and cannot shoot through walls', () =>
{
    const world = arena()
    const hexer = enemy('ranged', 6, 4)
    world.enemies.push(hexer)
    let events = world.act('guard')
    assert.equal(events.some(event => event.type === 'warning'), true)
    assert.equal(hexer.charging, true)
    world.hp = 10
    world.act('heal')
    assert.equal(world.hp, 13)
    world.map[4] = '#...#...#'
    events = world.act('guard')
    assert.equal(events.some(event => event.type === 'damage'), false)
    assert.equal(hexer.charging, false)
})

test('three relics are needed to escape, pickups happen once, and finishing freezes the run', () =>
{
    const world = arena()
    world.objects.push({ id: 'stairs', kind: 'exit', x: 2.5, y: 4.5 })
    for(let index = 0; index < 3; index += 1) world.objects.push({ id: `relic-${index}`, kind: 'relic', x: 3.5 + index, y: 4.5 })
    world.act('forward')
    world.act('backward')
    assert.equal(world.relics, 1)
    assert.equal(world.outcome, null)
    world.act('forward')
    assert.equal(world.relics, 1)
    world.act('forward')
    world.act('forward')
    assert.equal(world.relics, 3)
    world.act('backward')
    world.act('backward')
    const events = world.act('backward')
    assert.equal(world.outcome, 'escaped')
    assert.equal(events.some(event => event.type === 'end'), true)
    const turns = world.turns
    assert.equal(world.act('guard').length, 0)
    assert.equal(world.turns, turns)
    assert.ok(world.score >= 425)
})

test('death clamps HP and abandonment preserves a reviewable score without awarding credit', () =>
{
    const world = arena()
    world.hp = 1
    world.enemies.push(enemy('guard', 3, 4))
    const events = world.act('attack')
    assert.equal(world.hp, 0)
    assert.equal(world.outcome, 'defeated')
    assert.equal(events.filter(event => event.type === 'end').length, 1)
    assert.equal(world.act('attack').length, 0)
    const abandoned = arena()
    abandoned.kills = 2
    abandoned.relics = 1
    abandoned.abandon()
    assert.equal(abandoned.outcome, 'abandoned')
    assert.equal(abandoned.score, 125)
    assert.equal(abandoned.extraCreditPoints, undefined)
})
