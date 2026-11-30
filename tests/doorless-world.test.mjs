import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const sandbox = { window: {} }
vm.createContext(sandbox)
for(const file of ['scene.js', 'world.js'])
{
    vm.runInContext(fs.readFileSync(new URL(`../private/dungeons/doorless-dungeon/src/${file}`, import.meta.url), 'utf8'), sandbox)
}
const scene = sandbox.window.DOORLESS_SCENE
function random(seed = 123)
{
    let value = seed >>> 0
    return () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296)
}
function create(seed = 123, options = {}) { return sandbox.window.DoorlessWorld.create(scene, { random: random(seed), ...options }) }
function pickupBombs(world)
{
    const pile = world.objects.find(object => object.kind === 'bomb-pickup')
    return world.enterCell(pile)
}
function blast(world, character, now = 0)
{
    return blastWall(world, character, 0, now)
}
function blastWall(world, character, rowOffset = 0, now = 0)
{
    world.update(now, world.spawn)
    const trigger = character.trigger
    const dir = character.entrance.x > trigger.x ? 0 : Math.PI
    const drop = world.dropBomb({ x: trigger.x + 0.5, y: trigger.y + rowOffset + 0.5, dir }, now)
    assert.ok(drop)
    assert.equal(Math.floor(drop.bomb.x), trigger.x)
    return world.update(now + scene.bomb.fuseMs, world.spawn)
}
function distanceTo(a, b) { return Math.abs(Math.floor(a.x) - Math.floor(b.x)) + Math.abs(Math.floor(a.y) - Math.floor(b.y)) }
function reachable(world, from, target)
{
    const queue = [{ x: Math.floor(from.x), y: Math.floor(from.y) }]
    const seen = new Set()
    for(let index = 0; index < queue.length; index += 1)
    {
        const position = queue[index]
        const key = `${position.x},${position.y}`
        if(seen.has(key)) continue
        seen.add(key)
        if(position.x === Math.floor(target.x) && position.y === Math.floor(target.y)) return true
        for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        {
            const x = position.x + dx
            const y = position.y + dy
            if(world.map[y]?.[x] === '.') queue.push({ x, y })
        }
    }
    return false
}

test('random hidden rooms preserve the same forty-tile hallway, bounds, and reachable rooms', () =>
{
    const first = create(1)
    const second = create(2)
    assert.notEqual(JSON.stringify(first.map), JSON.stringify(second.map))
    assert.equal(JSON.stringify(create(1).map), JSON.stringify(first.map))
    for(const world of [first, second])
    {
        assert.equal(world.map.length, 42)
        for(let y = 1; y <= 40; y += 1) assert.equal(world.isWalkable(scene.spawn.x, y + 0.5), true)
        assert.equal(world.isWalkable(-1, 10), false)
        assert.equal(world.isWalkable(99, 10), false)
        assert.equal(world.isWalkable(scene.spawn.x, -1), false)
        assert.equal(world.isWalkable(NaN, 10), false)
        assert.equal(world.isWalkable(scene.spawn.x, 0.5), false)
        assert.equal(new Set(world.characters.map(character => character.trigger.y)).size, 3)
        pickupBombs(world)
        for(const [index, character] of world.characters.entries())
        {
            assert.equal(reachable(world, world.spawn, character), false)
            assert.equal(blast(world, character, index * 6000).some(event => event.type === 'opening'), true)
            assert.equal(reachable(world, world.spawn, character), true)
            assert.equal(world.isWalkable(character.x, character.y), false)
        }
    }
})

test('bombs open both thin hallway walls into every visible side room, including the following Beholder\'s room', () =>
{
    for(let seed = 1; seed <= 12; seed++)
    for(const id of ['character-1', 'character-2', 'character-3', 'beholder'])
    for(const rowOffset of [0, -1])
    {
        const world = create(seed)
        pickupBombs(world)
        const character = id === 'beholder' ? world.beholder : world.characters.find(item => item.id === id)
        const wall = { x: character.entrance.x, y: character.entrance.y + rowOffset }
        assert.equal(world.map[wall.y][wall.x], '#')
        const events = blastWall(world, character, rowOffset)
        assert.equal(world.map[wall.y][wall.x], '.', `seed ${seed}, ${id}, wall ${wall.x},${wall.y}`)
        assert.ok(events.some(event => event.type === 'opening' && event.x === wall.x && event.y === wall.y))
        assert.equal(reachable(world, world.spawn, character.roomCells[0]), true)
        assert.equal(world.inventory.bombs, 4)
        assert.equal(world.beholderFollowing, true)
    }
})

test('bomb pile gives five bombs once and rejected or exhausted drops never spend inventory', () =>
{
    const world = create()
    const position = { ...world.objects.find(object => object.kind === 'bomb-pickup') }
    const events = pickupBombs(world)
    assert.equal(events[0].quantity, 5)
    assert.equal(world.inventory.bombs, 5)
    assert.equal(world.enterCell(position).length, 0)
    assert.equal(world.inventory.bombs, 5)
    assert.equal(world.dropBomb({ x: -3, y: -3, dir: 0 }, 0), null)
    assert.equal(world.inventory.bombs, 5)
    world.enterCell(world.objects.find(object => object.kind === 'door-supplies'))
    const player = { x: scene.spawn.x, y: 2.5, dir: 0 }
    assert.ok(world.dropBomb(player, 0))
    assert.equal(world.dropBomb(player, 100), null)
    assert.equal(world.inventory.bombs, 4)
    for(let y = 3; y <= 6; y += 1) assert.ok(world.dropBomb({ x: scene.spawn.x, y: y + 0.5, dir: Math.PI / 2 }, 0))
    assert.equal(world.inventory.bombs, 0)
    assert.equal(world.dropBomb({ x: scene.spawn.x, y: 20.5, dir: 0 }, 0), null)
    assert.equal(world.inventory.bombs, 0)
})

test('each fuse and explosion lifetime is independent, with one damage event per bomb', () =>
{
    const world = create()
    pickupBombs(world)
    const first = world.dropBomb({ x: scene.spawn.x, y: 3.5, dir: 0 }, 0).bomb
    const second = world.dropBomb({ x: scene.spawn.x, y: 4.5, dir: 0 }, 500).bomb
    assert.equal(world.update(scene.bomb.fuseMs - 1, first).length, 0)
    assert.ok([0, 1].includes(first.frame))
    let events = world.update(scene.bomb.fuseMs, first)
    assert.equal(events.filter(event => event.type === 'explode').length, 1)
    assert.equal(events.filter(event => event.type === 'damage').length, 1)
    assert.equal(world.hp, 4)
    assert.equal(first.phase, 'exploding')
    assert.equal(second.phase, 'lit')
    assert.equal(world.update(scene.bomb.fuseMs + 100, first).filter(event => event.type === 'damage').length, 0)
    events = world.update(scene.bomb.fuseMs + 500, second)
    assert.equal(events.filter(event => event.type === 'damage').length, 1)
    assert.equal(world.hp, 3)
    world.update(scene.bomb.fuseMs + 600, world.spawn)
    assert.equal(world.bombs.length, 1)
    world.update(scene.bomb.fuseMs + 1100, world.spawn)
    assert.equal(world.bombs.length, 0)
})

test('explosion death clamps HP at zero; the marked exit opens but ordinary walls stay intact', () =>
{
    const world = create()
    pickupBombs(world)
    const farEnd = { x: scene.spawn.x, y: 1.5, dir: -Math.PI / 2 }
    world.hp = 1
    const bomb = world.dropBomb(farEnd, 0).bomb
    const events = world.update(scene.bomb.fuseMs, bomb)
    assert.equal(world.hp, 0)
    assert.equal(events.filter(event => event.type === 'death').length, 1)
    assert.equal(world.map[0][scene.exit.x], '.')
    assert.equal(world.exitBreached, true)
    assert.equal(world.isWalkable(scene.exit.x, 0), false)
    assert.equal(world.map[1][scene.exit.x - 1], '#')
    assert.equal(world.update(scene.bomb.fuseMs + 100, bomb).filter(event => event.type === 'death').length, 0)
    assert.equal(world.dropBomb(farEnd, scene.bomb.fuseMs + 200), null)
})

test('the named door-maker has the skill independently of recruitment order, and the exit costs supplies', () =>
{
    const world = create()
    assert.equal(world.followers.length, 1)
    assert.equal(world.recruit('missing'), null)
    assert.equal(world.attemptExit().reason, 'sealed-exit')
    pickupBombs(world)
    const exitPlayer = { x: scene.exit.x + 0.5, y: 1.5, dir: -Math.PI / 2 }
    world.dropBomb(exitPlayer, 0)
    world.update(scene.bomb.fuseMs, world.spawn)
    assert.equal(world.attemptExit().reason, 'companions')
    assert.equal(world.buildThreshold(exitPlayer).text, 'A force prevents me from making a door here.')
    assert.equal(world.construction, null)
    const builder = world.characters.find(character => character.skills?.includes('door-making'))
    assert.notEqual(world.monster.characterId, builder.id)
    world.recruit(builder.id)
    assert.equal(world.doorBuilderId, builder.id)
    assert.equal(world.buildThreshold(exitPlayer).text, 'A force prevents me from making a door here.')
    for(const character of world.characters) world.recruit(character.id)
    assert.equal(world.recruit(builder.id), null)
    assert.equal(world.doorBuilderId, builder.id)
    world.beholderFollowing = false
    assert.equal(world.buildThreshold(exitPlayer).text, 'A force prevents me from making a door here.')
    assert.equal(world.construction, null)
    world.beholderFollowing = true
    assert.equal(world.attemptExit().reason, 'no-supplies')
    world.enterCell(world.objects.find(object => object.kind === 'door-supplies'))
    assert.equal(world.attemptExit(0, exitPlayer).type, 'build-started')
    assert.equal(world.exitCreated, false)
    world.update(scene.door.buildMs, world.spawn)
    assert.equal(world.exitCreated, true)
    assert.equal(world.isWalkable(scene.exit.x, scene.exit.y), false)
    assert.equal(world.toggleDoor({ x: scene.exit.x + 0.5, y: 1.5, dir: -Math.PI / 2 }).type, 'door-opened')
    assert.equal(world.inventory.wood, 4)
    assert.equal(world.attemptExit(), null)
    assert.equal(world.enterCell({ x: scene.exit.x + 0.5, y: scene.exit.y + 0.5 }).some(event => event.type === 'completed'), true)
})

test('a skilled companion builds a closed door over time; opening and closing it are explicit', () => {
    const world = create()
    world.enterCell(world.objects.find(object => object.kind === 'door-supplies'))
    const player = { x: scene.spawn.x, y: 5.5, dir: Math.PI / 2 }
    assert.equal(world.buildThreshold(player).reason, 'door-making')
    world.recruit('character-1')
    assert.equal(world.buildThreshold(player, 100).type, 'build-started')
    assert.equal(world.inventory.wood, 4)
    assert.equal(world.buildThreshold(player, 100).reason, 'building')
    assert.equal(world.doorAhead(player), null)
    world.update(100 + scene.door.buildMs - 1, player)
    assert.equal(world.doorAhead(player), null)
    const events = world.update(100 + scene.door.buildMs, player)
    assert.ok(events.some(event => event.type === 'threshold-built'))
    const door = world.doorAhead(player)
    assert.equal(door.hp, 4)
    assert.equal(world.isWalkable(door.x, door.y), false)
    assert.equal(world.buildThreshold(player).reason, 'placement')
    assert.equal(world.toggleDoor(player).type, 'door-opened')
    assert.equal(world.isWalkable(door.x, door.y), true)
    assert.equal(world.toggleDoor(player).type, 'door-closed')
    assert.equal(world.inventory.wood, 4)
})

test('built doors play every opening and closing frame, hold endpoints, and reverse from the current frame', () => {
    const world = create();
    world.recruit('character-1');
    world.inventory.wood = 1;
    const player = { x: 8.5, y: 5.5, dir: Math.PI / 2 };
    world.buildThreshold(player, 0);
    let now = scene.door.buildMs;
    world.update(now, player);
    const door = world.doorAhead(player);
    assert.equal(door.frameIndex, 0);
    assert.equal(door.frames.length, 5);
    const tick = steps => { now += door.frameMs * steps; world.update(now, player); };
    world.toggleDoor(player, now);
    assert.equal(world.isWalkable(door.x, door.y), true, 'the animation does not lock player movement');
    for(const expected of [1, 2, 3, 4]) { tick(1); assert.equal(door.frameIndex, expected); }
    tick(10);
    assert.equal(door.frameIndex, 4);
    assert.equal(door.nextFrameAt, null);
    world.toggleDoor(player, now);
    assert.equal(world.isWalkable(door.x, door.y), false);
    for(const expected of [3, 2, 1, 0]) { tick(1); assert.equal(door.frameIndex, expected); }
    tick(10);
    assert.equal(door.frameIndex, 0);
    world.toggleDoor(player, now);
    tick(2);
    assert.equal(door.frameIndex, 2);
    world.toggleDoor(player, now);
    assert.equal(door.frameIndex, 2, 'reversing does not jump to an endpoint');
    world.update(now, player);
    assert.equal(door.frameIndex, 2, 'a paused game clock holds the current frame');
    tick(1); assert.equal(door.frameIndex, 1);
    tick(1); assert.equal(door.frameIndex, 0);
});

test('blasts destroy open or closed doors once and leave wood to collect and rebuild with', () => {
    for(const open of [false, true]) {
        const world = create()
        world.recruit('character-1')
        world.inventory.wood = 1
        world.inventory.bombs = 2
        assert.deepEqual(Object.keys(world.inventory).sort(), ['bombs', 'wood'])
        const player = { x: 8.5, y: 5.5, dir: Math.PI / 2 }
        assert.equal(world.buildThreshold(player, 0).type, 'build-started')
        world.update(scene.door.buildMs, player)
        const door = world.doorAhead(player)
        if(open) world.toggleDoor(player)
        const distant = { id: 'distant-door', kind: 'threshold', x: 8.5, y: 10.5, open: false, solid: true, hp: 4 }
        world.objects.push(distant)
        const now = scene.door.buildMs
        assert.ok(world.dropBomb(player, now))
        assert.ok(world.dropBomb({ x: 8.5, y: 8.5, dir: -Math.PI / 2 }, now))
        const safe = { x: 8.5, y: 3.5 }
        const events = world.update(now + scene.bomb.fuseMs, safe)
        const destroyed = events.filter(event => event.type === 'door-destroyed')
        assert.equal(destroyed.length, 1, 'overlapping blasts cannot duplicate the wood')
        assert.equal(destroyed[0].cause, 'bomb')
        assert.equal(destroyed[0].door, door)
        assert.equal(world.objects.includes(door), false)
        assert.equal(distant.hp, 4, 'a door outside the blast radius survives')
        assert.equal(world.inventory.wood, 0, 'wood waits on the floor')
        const wood = destroyed[0].wood
        assert.equal(wood.quantity, 1)
        assert.equal(wood.label, 'WOOD')
        assert.equal(world.isWalkable(wood.x, wood.y), true)
        assert.equal(world.update(now + scene.bomb.fuseMs + 100, safe).some(event => event.type === 'door-destroyed'), false)
        const pickup = world.enterCell(wood).find(event => event.type === 'pickup')
        assert.equal(pickup.kind, 'wood')
        assert.equal(world.inventory.wood, 1)
        world.enterCell(wood)
        assert.equal(world.inventory.wood, 1, 'wood can only be collected once')
        assert.equal(world.buildThreshold(player, now + scene.bomb.fuseMs + 200).type, 'build-started')
        world.update(now + scene.bomb.fuseMs + 200 + scene.door.buildMs, safe)
        assert.ok(world.doorAhead(player), 'recovered wood can build another door')
        assert.equal(world.inventory.wood, 0)
    }
})

test('blasting the magic exit restores its force field and leaves recoverable wood on the hall side', () => {
    const world = create()
    pickupBombs(world)
    world.characters.forEach(character => world.recruit(character.id))
    world.monster.nextStepAt = 999999
    const player = { x: scene.exit.x + 0.5, y: 1.5, dir: -Math.PI / 2 }
    const safe = { x: scene.exit.x + 0.5, y: 3.5 }
    world.dropBomb(player, 0)
    world.update(scene.bomb.fuseMs, safe)
    world.inventory.wood = 1
    assert.equal(world.attemptExit(4001, player).type, 'build-started')
    world.update(4001 + scene.door.buildMs, safe)
    assert.equal(world.exitCreated, true)
    world.toggleDoor(player)
    const now = 4002 + scene.door.buildMs
    world.dropBomb(player, now)
    const events = world.update(now + scene.bomb.fuseMs, safe)
    assert.equal(world.exitCreated, false)
    assert.equal(world.completed, false)
    assert.equal(world.isWalkable(scene.exit.x, scene.exit.y), false)
    assert.equal(world.objects.filter(object => object.kind === 'force-field').length, 1)
    assert.ok(world.effects[0].y > scene.exit.y + 0.5, 'the restored field cannot hide the doorway blast')
    const wood = events.find(event => event.type === 'door-destroyed').wood
    assert.equal(wood.y, player.y)
    assert.equal(world.isWalkable(wood.x, wood.y), true)
    world.enterCell(wood)
    assert.equal(world.inventory.wood, 1)
    assert.equal(world.attemptExit(now + scene.bomb.fuseMs + 1, player).type, 'build-started')
    world.update(now + scene.bomb.fuseMs + 1 + scene.door.buildMs, safe)
    assert.equal(world.exitCreated, true)
})

function pursuitWorld(detour = false) {
    const corridor = scene.layout.corridorX
    const world = create()
    world.characters.forEach(character => world.recruit(character.id))
    world.followers.length = 0
    world.map.splice(0, world.map.length, ...Array.from({ length: 42 }, () => '#'.repeat(scene.layout.width)))
    const floor = (x, y) => { world.map[y] = world.map[y].slice(0, x) + '.' + world.map[y].slice(x + 1) }
    for(let y = 1; y <= 6; y++) floor(corridor, y)
    if(detour) for(let y = 2; y <= 4; y++) floor(corridor + 1, y)
    world.objects.splice(0, world.objects.length, world.monster, { id: 'test-door', kind: 'threshold', x: corridor + 0.5, y: 3.5, hp: 4, open: true, solid: false })
    Object.assign(world.monster, { x: corridor + 0.5, y: 4.5, nextStepAt: 0, nextTeleportAt: Infinity, nextWallAt: Infinity })
    return { world, player: { x: corridor + 0.5, y: 1.5 } }
}

test('blasting a holding door updates containment and releases the vampire', () => {
    const { world, player } = pursuitWorld()
    world.toggleDoor({ x: 8.5, y: 2.5, dir: Math.PI / 2 })
    assert.equal(world.monsterContained, true)
    world.monster.nextStepAt = 999999
    world.inventory.bombs = 1
    world.dropBomb({ ...player, dir: Math.PI / 2 }, 0)
    const events = world.update(scene.bomb.fuseMs, player)
    assert.equal(world.monsterContained, false)
    assert.equal(world.monsterLoose, true)
    assert.ok(events.some(event => event.type === 'monster-loose'))
    assert.ok(events.some(event => event.type === 'door-destroyed' && event.cause === 'bomb'))
})

test('a vampire attacks even an open threshold four times before crossing it', () => {
    const { world, player } = pursuitWorld()
    const door = world.objects.find(object => object.kind === 'threshold')
    for(let hit = 0; hit < 4; hit++) {
        const events = world.update(hit * scene.monster.attackMs, player)
        assert.equal(events.filter(event => event.type === 'door-attacked').length, 1)
        assert.equal(door.hp, 3 - hit)
        assert.equal(world.monster.y, 4.5)
        assert.equal(events.some(event => event.type === 'door-destroyed'), hit === 3)
        assert.equal(world.update(hit * scene.monster.attackMs + 100, player).some(event => event.type === 'door-attacked'), false)
    }
    assert.equal(world.objects.includes(door), false)
    assert.ok(world.update(4 * scene.monster.attackMs, player).some(event => event.type === 'monster-move'))
    assert.equal(world.monster.y, 4.5, 'movement starts here instead of jumping a tile')
    world.update(world.monster.nextStepAt, player)
    assert.equal(world.monster.y, 3.5)
})

test('a vampire replans around a door when an open detour is faster', () => {
    const { world, player } = pursuitWorld(true)
    const door = world.objects.find(object => object.kind === 'threshold')
    const events = world.update(0, player)
    assert.equal(door.hp, 4)
    assert.equal(events.some(event => event.type === 'door-attacked'), false)
    assert.equal(world.monster.travel.to.x, scene.spawn.x + 1)
    for(let step = 1; step <= 6; step++) world.update(step * scene.monster.stepMs, player)
    assert.equal(world.hp, 0)
    assert.equal(door.hp, 4)
})

test('later attacks break doors faster and play a doorway-sized destruction effect once', () => {
    const { world, player } = pursuitWorld()
    Object.assign(world.monster, { chaseStartedAt: 0, revealUntil: 0 })
    const door = world.objects.find(object => object.kind === 'threshold')
    let now = scene.monster.strongAfterMs
    let events = world.update(now, player)
    assert.equal(door.hp, 2)
    assert.ok(world.monster.nextStepAt - now < scene.monster.attackMs)
    now = world.monster.nextStepAt
    events = world.update(now, player)
    assert.ok(events.some(event => event.type === 'door-destroyed' && event.cause === 'vampire'))
    assert.equal(world.objects.includes(door), false)
    assert.equal(world.effects.length, 1)
    const effect = world.effects[0]
    assert.equal(effect.phase, 'exploding')
    assert.equal(effect.x, door.x)
    assert.equal(effect.y, door.y)
    assert.ok(effect.height * effect.explosionScale > 1)
    world.update(now + scene.bomb.explosionMs, player)
    assert.equal(world.effects.length, 0)
})

test('the Vampire Mason never attacks or tunnels through walls, even late in a chase', () => {
    const { world, player } = pursuitWorld()
    world.objects.splice(0, world.objects.length, world.monster)
    world.map[3] = '#'.repeat(scene.layout.width)
    Object.assign(world.monster, { chaseStartedAt: 0, revealUntil: 0 })
    const map = [...world.map]
    for(const now of [0, 45000, 90000, 240000]) {
        world.monster.nextStepAt = 0
        const events = world.update(now, player)
        assert.equal(events.some(event => ['wall-attacked', 'wall-destroyed', 'monster-move'].includes(event.type)), false)
        assert.deepEqual([...world.map], map)
    }
    world.reset()
    assert.equal(world.effects.length, 0)
    assert.equal(world.masonWalls.length, 0)
    assert.equal(world.monster.captureBoost || 0, 0)
})

function teleportWorld() {
    const { world } = pursuitWorld()
    world.objects.splice(0, world.objects.length, world.monster)
    for(let y = 1; y <= 15; y++) world.map[y] = world.map[y].slice(0, 8) + '.' + world.map[y].slice(9)
    Object.assign(world.monster, { x: 8.5, y: 10.5, chaseStartedAt: 0, revealUntil: 0, nextStepAt: 0, nextTeleportAt: 0 })
    return { world, player: { x: 8.5, y: 1.5 }, now: scene.monster.teleportAfterMs }
}

function masonryWorld(side = false) {
    const { world } = pursuitWorld()
    world.objects.splice(0, world.objects.length, world.monster)
    for(let y = 1; y <= 25; y++) world.map[y] = world.map[y].slice(0, 8) + '.' + world.map[y].slice(9)
    if(side) world.map[6] = world.map[6].slice(0, 9) + '..' + world.map[6].slice(11)
    const player = { x: 8.5, y: 15.5, dir: -Math.PI / 2 }
    world.enterCell(player)
    world.followers.length = 0
    Object.assign(world.monster, { x: side ? 10.5 : 8.5, y: 6.5, nextStepAt: 0, nextWallAt: 0, revealUntil: 0, chaseStartedAt: 0 })
    return { world, player }
}

test('the Vampire Mason builds ahead in 75% of door time, resumes pursuit, and bombs reopen the route', () => {
    const { world, player } = masonryWorld()
    const initial = world.update(0, player)
    assert.ok(initial.some(event => event.intent === 'cutoff'))
    const build = world.monster.building
    assert.ok(build.wall.y < player.y)
    assert.equal(build.finishesAt - build.startedAt, scene.door.buildMs * 0.75)
    assert.equal(build.finishesAt, 1500)
    assert.equal(world.isWalkable(build.wall.x, build.wall.y), true)
    assert.equal(world.update(1499, player).some(event => event.type === 'mason-wall-built'), false)
    const finished = world.update(1500, player)
    assert.equal(world.isWalkable(build.wall.x, build.wall.y), false)
    assert.equal(world.masonWalls.length, 1)
    assert.ok(finished.some(event => event.type === 'mason-wall-built'))
    assert.ok(finished.some(event => event.type === 'monster-move'))
    const near = { x: build.wall.x + 0.5, y: build.wall.y - 0.5, dir: Math.PI / 2 }
    assert.equal(world.nearBreakableWall(near), true)
    Object.assign(world.monster, { nextStepAt: Infinity, travel: null })
    world.inventory.bombs = 1
    assert.ok(world.dropBomb(near, 2000))
    const blastEvents = world.update(2000 + scene.bomb.fuseMs, player)
    assert.ok(blastEvents.some(event => event.type === 'mason-wall-destroyed'))
    assert.equal(world.masonWalls.length, 0)
    assert.equal(world.isWalkable(build.wall.x, build.wall.y), true)
    assert.ok(world.effects.some(effect => effect.kind === 'destruction'))
})

test('an interception uses the direction of travel and is abandoned when the player reverses', () => {
    const { world, player } = masonryWorld(true)
    world.update(0, player)
    assert.ok(world.monster.cutoff)
    assert.ok(world.monster.travel)
    assert.equal(world.monster.building, undefined)
    player.y += 1 // Walk backwards while still looking north.
    world.enterCell(player)
    world.followers.length = 0
    const events = world.update(world.monster.nextStepAt, player)
    assert.equal(world.monster.cutoff, null)
    assert.equal(events.some(event => event.type === 'mason-build-started'), false)
    assert.equal(world.masonWalls.length, 0)
})

test('finishing a wall never buries the player, a pickup, or a player-built door', () => {
    for(const obstruction of ['player', 'pickup', 'door']) {
        const { world, player } = masonryWorld()
        world.update(0, player)
        const wall = world.monster.building.wall
        if(obstruction === 'player') Object.assign(player, { x: wall.x + 0.5, y: wall.y + 0.5 })
        else if(obstruction === 'pickup') world.objects.push({ id: 'test-wood', kind: 'door-supplies', x: wall.x + 0.5, y: wall.y + 0.5, quantity: 1 })
        else world.construction = { ...wall, startedAt: 1000, finishesAt: 3000 }
        const events = world.update(1500, player)
        assert.equal(world.map[wall.y][wall.x], '.')
        assert.equal(world.masonWalls.length, 0)
        assert.ok(events.some(event => event.type === 'mason-build-stopped'))
    }
})

test('a nearby bomb interrupts masonry and stuns the Vampire Mason for two seconds', () => {
    const { world, player } = masonryWorld()
    world.update(0, player)
    const build = world.monster.building
    world.inventory.bombs = 1
    world.dropBomb({ x: world.monster.x, y: world.monster.y + 1, dir: -Math.PI / 2 }, -scene.bomb.fuseMs + 100)
    const events = world.update(100, player)
    assert.ok(events.some(event => event.type === 'mason-build-stopped'))
    assert.ok(events.some(event => event.type === 'monster-knockback'))
    assert.equal(world.monster.building, null)
    assert.equal(world.monster.stunnedUntil, 2100)
    const stunned = world.update(2099, player)
    assert.equal(stunned.some(event => ['monster-move', 'monster-teleport', 'mason-build-started', 'capture'].includes(event.type)), false)
    assert.equal(world.map[build.wall.y][build.wall.x], '.')
    assert.ok(world.update(2100, player).some(event => event.type === 'monster-move'))
})

test('bomb knockback checks all three tiles and applies its stun even when cornered', () => {
    for(const blockedAt of [0, 1, 2, 3]) {
        const { world, player } = teleportWorld()
        world.monster.nextStepAt = Infinity
        if(blockedAt) world.map[10 + blockedAt] = '#'.repeat(scene.layout.width)
        world.inventory.bombs = 1
        world.dropBomb({ x: 8.5, y: 8.5, dir: Math.PI / 2 }, 0)
        const event = world.update(scene.bomb.fuseMs, player).find(event => event.type === 'monster-knockback')
        assert.equal(event.spaces, blockedAt ? blockedAt - 1 : 3)
        assert.equal(event.stunnedUntil, scene.bomb.fuseMs + 2000)
        world.update(scene.bomb.fuseMs + 180, player)
        assert.equal(world.monster.y, 10.5 + event.spaces)
        assert.equal(world.hp, 5)
        const waiting = world.update(scene.bomb.fuseMs + 1999, player)
        assert.equal(waiting.some(event => ['monster-move', 'monster-teleport', 'capture'].includes(event.type)), false)
    }
})

test('bombing a prison wall frees its captive; an early rescue cancels remaining construction', () => {
    for(const rescueEarly of [false, true]) {
        const world = create(), player = { x: 8.5, y: 6.5, dir: -Math.PI / 2 }
        world.characters.forEach(character => world.recruit(character.id))
        world.enterCell(player)
        const last = world.followers.at(-1)
        Object.assign(world.monster, { x: last.x, y: last.y, nextStepAt: 0, revealUntil: 0 })
        const captured = world.update(20000, player).find(event => event.type === 'capture').character
        world.update(world.monster.building.finishesAt, player)
        const finish = world.monster.building.finishesAt
        if(!rescueEarly) {
            world.update(finish, player)
            assert.equal(reachable(world, player, captured), false)
            const wall = world.masonWalls[1]
            const dx = wall.x - Math.floor(captured.x), dy = wall.y - Math.floor(captured.y)
            const outside = { x: wall.x + dx + 0.5, y: wall.y + dy + 0.5, dir: Math.atan2(-dy, -dx) }
            Object.assign(world.monster, { x: 8.5, y: 20.5, travel: null, nextStepAt: Infinity })
            world.inventory.bombs = 1
            assert.ok(world.dropBomb(outside, finish + 1))
            world.update(finish + 1 + scene.bomb.fuseMs, player)
            assert.equal(reachable(world, player, captured), true)
        }
        world.recruit(captured.id, finish)
        world.update(finish + scene.bomb.fuseMs + 1, player)
        assert.equal(world.monster.building, null)
        assert.equal(world.monster.prison, null)
        assert.equal(world.masonWalls.length, 1)
        world.reset()
        assert.equal(world.masonWalls.length, 0)
    }
})

test('teleporting is available from the start and advances three tiles after a windup, then respects its cooldown', () => {
    const { world, player, now } = teleportWorld()
    assert.equal(world.update(now - 1, player).some(event => event.type === 'monster-teleport'), false)
    Object.assign(world.monster, { travel: null, nextStepAt: 0 })
    let events = world.update(now, player)
    const jump = world.monster.teleport
    assert.ok(events.some(event => event.type === 'monster-teleport'))
    assert.equal(jump.to.y, 7.5)
    assert.equal(world.monster.y, 10.5)
    world.update(jump.arrivesAt - 1, player)
    assert.equal(world.monster.y, 10.5)
    events = world.update(jump.arrivesAt, player)
    assert.equal(world.monster.y, 7.5)
    assert.ok(events.some(event => event.type === 'monster-teleported'))
    assert.equal(world.monster.teleport, null)
    assert.equal(world.hp, 5)
    assert.equal(world.bombs.length, 0, 'teleport visuals are not damaging bombs')
    const cooldown = world.monster.nextTeleportAt
    Object.assign(world.monster, { x: 8.5, y: 10.5, nextStepAt: 0 })
    assert.equal(world.update(cooldown - 1, player).some(event => event.type === 'monster-teleport'), false)
    Object.assign(world.monster, { x: 8.5, y: 10.5, nextStepAt: 0, travel: null })
    assert.ok(world.update(cooldown, player).some(event => event.type === 'monster-teleport'))
})

test('teleports cross an interior obstacle but never land on the party or a newly built door', () => {
    const { world, player, now } = teleportWorld()
    world.map[8] = '#'.repeat(scene.layout.width)
    world.update(now, player)
    assert.equal(world.monster.teleport.to.y, 7.5)
    world.objects.push({ id: 'new-door', kind: 'threshold', x: 8.5, y: 7.5, solid: true, hp: 4 })
    world.update(world.monster.teleport.arrivesAt, player)
    assert.equal(world.monster.y, 10.5, 'landing is checked again after the windup')
    const other = teleportWorld()
    other.world.followers.push({ id: 'beholder', x: 8.5, y: 7.5 })
    other.world.update(other.now, other.player)
    assert.equal(other.world.monster.teleport.to.y, 8.5, 'an occupied far tile shortens the jump')
})

test('bomb knockback interrupts teleporting without damaging the vampire', () => {
    const { world, player, now } = teleportWorld()
    world.update(now, player)
    world.inventory.bombs = 1
    world.dropBomb({ x: 8.5, y: 8.5, dir: Math.PI / 2 }, now - scene.bomb.fuseMs + 10)
    const events = world.update(now + 10, player)
    assert.ok(events.some(event => event.type === 'monster-knockback'))
    assert.equal(world.monster.teleport, null)
    assert.equal(world.monster.travel.knockback, true)
    assert.equal(world.monster.travel.to.y, 13.5)
    assert.equal(world.hp, 5)
})

test('captures enclose companions in side passages without resetting the difficulty clock', () => {
    for(let seed = 1; seed <= 12; seed++) {
        const world = create(seed), player = { x: 8.5, y: 6.5, dir: -Math.PI / 2 }
        world.characters.forEach(character => world.recruit(character.id))
        world.enterCell(player)
        const last = world.followers.at(-1), started = world.monster.chaseStartedAt
        Object.assign(world.monster, { x: last.x, y: last.y, nextStepAt: 0, revealUntil: 0 })
        const map = [...world.map]
        const events = world.update(20000, player)
        const captured = events.find(event => event.type === 'capture').character
        assert.ok(captured.y >= 28, 'the companion is carried toward the entrance')
        assert.ok(Math.abs(captured.x - player.x) + Math.abs(captured.y - player.y) >= 12)
        assert.equal(reachable(world, player, captured), true)
        assert.deepEqual([...world.map], map, 'walls take time to build after capture')
        assert.notEqual(Math.floor(captured.x), scene.layout.corridorX, 'prefer a narrow side passage')
        assert.equal(world.monster.chaseStartedAt, started)
        assert.equal(world.monster.captureBoost, 1)
        assert.equal(world.monsterContained, false)
        assert.ok(world.monster.building)
        world.update(world.monster.building.finishesAt, player)
        assert.equal(world.masonWalls.length, 1)
        assert.ok(world.monster.building)
        const resumed = world.update(world.monster.building.finishesAt, player)
        assert.equal(world.masonWalls.length, 2)
        assert.equal(reachable(world, player, captured), false, 'two brick walls enclose the captive')
        assert.ok(world.masonWalls.every(wall => distanceTo(wall, captured) === 1))
        assert.ok(resumed.some(event => event.type === 'monster-move'))
    }
})

test('the vampire slides continuously and cannot catch the player before arriving', () => {
    const { world } = pursuitWorld()
    world.objects.splice(0, world.objects.length, world.monster)
    Object.assign(world.monster, { revealUntil: 0, chaseStartedAt: 0 })
    const player = { x: world.monster.x, y: 3.5 }
    world.update(0, player)
    assert.equal(world.monster.y, 4.5)
    assert.equal(world.hp, 5)
    for(const [at, y] of [[90, 4.4], [225, 4.25], [450, 4]]) {
        world.update(at, player)
        assert.equal(world.monster.y, y)
        assert.equal(world.hp, 5)
    }
    world.update(600, player)
    assert.equal(world.hp, 0)
    assert.equal(world.monster.travel, null)
})

test('a capture carries a random companion toward the entrance and resumes pursuit with a speed boost', () =>
{
    const world = create()
    pickupBombs(world)
    const resident = world.characters.find(character => character.id === world.monster.characterId)
    blast(world, resident)
    for(const character of world.characters) if(character !== resident) world.recruit(character.id)
    world.recruit(resident.id, scene.bomb.fuseMs)
    const follower = world.followers.at(-1)
    follower.x = world.monster.x
    follower.y = world.monster.y
    let events = world.update(scene.bomb.fuseMs + scene.monster.revealDelayMs, world.spawn)
    const captured = events.find(event => event.type === 'capture')?.character
    assert.ok(captured)
    assert.equal(captured.recruited, false)
    assert.equal(world.map[resident.entrance.y][resident.entrance.x], '.')
    assert.equal(reachable(world, world.spawn, captured), true)
    assert.ok(Math.abs(captured.x - world.spawn.x) + Math.abs(captured.y - world.spawn.y) >= 12)
    assert.equal(world.monsterLoose, true)
    assert.equal(world.monster.captureBoost, 1)
    assert.ok(events.some(event => event.type === 'monster-faster' && event.reason === 'capture'))
    assert.equal(world.hp, 5)
    assert.equal(world.update(scene.bomb.fuseMs + scene.monster.revealDelayMs + 50, world.spawn).some(event => event.type === 'capture'), false)

    const initialPosition = { x: world.monster.x, y: world.monster.y }
    world.update(world.monster.building.finishesAt, world.spawn)
    events = world.update(world.monster.building.finishesAt, world.spawn)
    assert.equal(world.masonWalls.length, 2)
    assert.equal(events.some(event => event.type === 'monster-move'), true)
    assert.ok(world.monster.travel.duration < scene.monster.stepMs)
    world.update(world.monster.nextStepAt, world.spawn)
    assert.equal(Math.abs(world.monster.x - initialPosition.x) + Math.abs(world.monster.y - initialPosition.y), 1)
    assert.equal(world.isWalkable(world.monster.x, world.monster.y), true)
    assert.equal(world.recruit(captured.id).type, 'recruit', 'a freed companion can rejoin')
    assert.equal(captured.captured, false)
    assert.equal(world.followers[0].id, captured.id, 'a rescued companion rejoins closest to the player')
})

test('random captures can choose every party member and never choose someone already taken', () =>
{
    for(const [choice, firstId] of [[0, 'character-3'], [0.25, 'character-2'], [0.5, 'character-1'], [0.999, 'beholder']]) {
        let captureChoice = null
        const seeded = random()
        const world = create(123, { random: () => captureChoice ?? seeded() })
        const player = { x: 8.5, y: 6.5, dir: -Math.PI / 2 }
        world.characters.forEach(character => world.recruit(character.id))
        world.enterCell(player)
        captureChoice = choice
        const capturedIds = new Set()
        for(let index = 0; index < 4; index++) {
            const present = world.followers.map(follower => follower.id)
            const rear = world.followers.at(-1)
            Object.assign(world.monster, { x: rear.x, y: rear.y, nextStepAt: 0, revealUntil: 0,
                travel: null, teleport: null, building: null, prison: null, cutoff: null })
            const captures = world.update(20000 + index * 5000, player).filter(event => event.type === 'capture')
            assert.equal(captures.length, 1)
            const captured = captures[0].character
            if(index === 0) assert.equal(captured.id, firstId, 'contact at the rear can take any member of the party')
            assert.ok(present.includes(captured.id))
            assert.equal(capturedIds.has(captured.id), false)
            capturedIds.add(captured.id)
            assert.equal(captured.recruited, false)
            assert.equal(captured.captured, true)
            assert.equal(world.followers.length, present.length - 1)
            assert.equal(world.followers.some(follower => follower.id === captured.id), false)
            assert.equal(world.doorBuilderId, capturedIds.has('character-1') ? null : 'character-1')
            assert.equal(world.mapRevealed, !capturedIds.has('character-2'))
            assert.equal(world.hp, 5)
        }
        assert.equal(capturedIds.size, 4)
        Object.assign(world.monster, { x: player.x, y: player.y, nextStepAt: 0,
            travel: null, teleport: null, building: null, prison: null, cutoff: null })
        assert.ok(world.update(40000, player).some(event => event.type === 'death' && event.reason === 'eaten'))
        assert.equal(world.hp, 0)
    }
})

test('the Beholder can be captured and rescued without changing the three-NPC goal', () =>
{
    const world = create(123, { random: () => 0.999 })
    pickupBombs(world)
    for(const character of world.characters) world.recruit(character.id)
    // The oldest party member, the Beholder, is now at the back.
    assert.equal(world.followers.at(-1).id, 'beholder')
    world.monster.nextStepAt = 0
    world.followers.at(-1).x = world.monster.x
    world.followers.at(-1).y = world.monster.y
    const events = world.update(scene.bomb.fuseMs + scene.monster.stepMs, world.spawn)
    assert.equal(events.some(event => event.type === 'capture' && event.character.id === 'beholder'), true)
    assert.equal(world.beholderFollowing, false)
    assert.equal(world.followers.length, 3)
    assert.equal(world.hp, 5)
    assert.equal(world.characters.length, 3)
    assert.equal(reachable(world, world.spawn, world.beholder), true)
    for(let count = 0; count < 3; count++) {
        const last = world.followers.at(-1)
        Object.assign(world.monster, { x: last.x, y: last.y, nextStepAt: 0, travel: null, building: null, prison: null, cutoff: null })
        world.update((count + 2) * 5000, world.spawn)
    }
    assert.equal(world.recruit('beholder').type, 'recruit')
    assert.equal(world.beholderFollowing, true)
    assert.equal(world.party.length, 0)
    assert.equal(world.doorBuilderId, null)
})

test('an unblasted exit stays sealed and restart resets the escape and reveal state', () =>
{
    const world = create()
    const mapReference = world.map
    pickupBombs(world)
    world.enterCell(world.objects.find(object => object.kind === 'door-supplies'))
    const resident = world.characters.find(character => character.id === world.monster.characterId)
    blast(world, resident)
    world.characters.filter(character => character !== resident).forEach(character => world.recruit(character.id))
    world.recruit(resident.id)
    assert.equal(world.attemptExit().reason, 'sealed-exit')
    assert.equal(world.party.length, 3)
    assert.equal(world.exitCreated, false)
    assert.equal(world.inventory.wood, 5)
    world.reset()
    assert.equal(world.map, mapReference)
    assert.equal(world.hp, 5)
    assert.equal(world.inventory.bombs, 0)
    assert.equal(world.inventory.wood, 0)
    assert.equal(world.party.length, 0)
    assert.equal(world.followers.length, 1)
    assert.equal(world.bombs.length, 0)
    assert.equal(world.monsterLoose, false)
    assert.equal(world.beholderFollowing, true)
    assert.equal(world.objects.some(object => object.kind === 'door-supplies'), true)
    assert.equal(world.objects.filter(object => object.kind === 'threshold').length, 0, 'every door must be built during play')
    assert.equal(world.map[scene.exit.y][scene.exit.x], '#')
})

test('every secret room has a bombable rear wall onto a doorless bypass', () => {
    for(let seed = 1; seed <= 20; seed++) {
        const world = create(seed)
        for(const resident of [...world.characters, world.beholder]) {
            const bypass = scene.layout.bypasses.find(path => (path.x < scene.layout.corridorX) === (resident.x < scene.layout.corridorX))
            const rearX = Math.floor(resident.reveal.x) + Math.sign(bypass.x - resident.x)
            assert.ok(resident.entrances.some(wall => wall.x === rearX && wall.y === Math.floor(resident.y)))
            assert.equal(world.isDiscovered(resident), false)
            assert.equal(world.isVisible(resident), false)
        }
        assert.ok(world.objects.filter(object => object.kind === 'bomb-pickup').length >= 5)
        assert.ok(world.objects.filter(object => object.kind === 'door-supplies').length >= 5)
    }
})

test('exploration reveals a room through its opening and keeps it discovered afterward', () => {
    const world = create()
    pickupBombs(world)
    const resident = world.characters[0]
    world.observe(resident.trigger)
    assert.equal(world.isDiscovered(resident), false)
    assert.equal(world.nearBreakableWall(resident.trigger), true)
    blast(world, resident)
    world.observe(resident.trigger)
    assert.equal(world.isDiscovered(resident), true)
    world.observe(world.spawn)
    assert.equal(world.isDiscovered(resident), true)
    assert.equal(world.isVisible(resident), false)
    world.reset()
    assert.equal(world.isDiscovered(resident), false)
})

test('hidden voices are occasional and cannot spam while standing beside a wall', () => {
    const world = sandbox.window.DoorlessWorld.create(scene, { random: () => 0.25 })
    const resident = world.characters[0]
    const first = world.enterCell(resident.trigger).find(event => event.type === 'call')
    assert.ok(resident.calls.includes(first.text))
    assert.equal(world.enterCell(resident.trigger).some(event => event.type === 'call'), false)
    const calls = []
    for(let step = 0; step < 40; step++) calls.push(...world.enterCell({ x: scene.spawn.x, y: resident.trigger.y + (step % 2 ? 0.5 : 1.5) }).filter(event => event.type === 'call' && event.character.id === resident.id))
    assert.ok(calls.length >= 3)
    let previous = first.text
    for(const call of calls) { assert.notEqual(call.text, previous); previous = call.text }
    assert.ok(scene.characters.every(character => character.calls.length >= 3 && character.dialogue.length === 1))
    assert.ok(world.nearBreakableWall(resident.trigger))
    const quiet = sandbox.window.DoorlessWorld.create(scene, { random: () => 0.9 })
    assert.equal(quiet.enterCell(quiet.characters[0].trigger).some(event => event.type === 'call'), false)
})

test('hidden wall calls stop as soon as any entrance into that room is opened', () => {
    const world = sandbox.window.DoorlessWorld.create(scene, { random: () => 0.25 })
    const [resident, other] = world.characters
    assert.ok(world.enterCell(resident.trigger).some(event => event.type === 'call' && event.character.id === resident.id))
    world.inventory.bombs = 1
    assert.ok(blast(world, resident).some(event => event.type === 'opening' && event.characterId === resident.id))
    assert.ok(resident.entrances.some(entrance => world.map[entrance.y][entrance.x] === '#'), 'other weak wall cells remain sealed')
    const calls = []
    for(let step = 0; step < 80; step++) {
        const room = step < 40 ? resident : other
        calls.push(...world.enterCell({ x: room.trigger.x, y: room.trigger.y + (step % 2) }).filter(event => event.type === 'call'))
    }
    assert.equal(calls.some(event => event.character.id === resident.id), false)
    assert.ok(calls.some(event => event.character.id === other.id), 'other sealed rooms can still call')
})

test('vampire speed increases every minute with one notice and retains its straight-hall boost', () => {
    const { world } = pursuitWorld()
    world.objects.splice(0, world.objects.length, world.monster)
    for(let y = 1; y <= 38; y++) world.map[y] = world.map[y].slice(0, 8) + '.' + world.map[y].slice(9)
    const player = { x: 8.5, y: 1.5 }
    Object.assign(world.monster, { x: 8.5, y: 37.5, chaseStartedAt: 0, revealUntil: 0, nextStepAt: 0, direction: null, straightRun: 0 })
    let now = 0
    const delays = []
    for(let step = 0; step < 3; step++) {
        world.update(now, player)
        delays.push(world.monster.nextStepAt - now)
        now = world.monster.nextStepAt
    }
    assert.ok(delays[2] < delays[1] * 0.92, 'third straight step receives the small corridor boost')
    world.update(now, { x: 8.5, y: 38.5 })
    assert.ok(world.monster.nextStepAt - now > delays[2], 'turning breaks the straight run')
    function delayAt(time) {
        Object.assign(world.monster, { x: 8.5, y: 37.5, nextStepAt: 0, nextTeleportAt: Infinity, direction: null, straightRun: 0, travel: null })
        const events = world.update(time, player)
        assert.equal(events.filter(event => event.type === 'monster-faster').length, time % 60000 === 0 ? 1 : 0)
        return world.monster.nextStepAt - time
    }
    assert.equal(delayAt(59999), 900)
    assert.equal(delayAt(60000), 720)
    assert.equal(delayAt(60001), 720)
    assert.equal(delayAt(120000), 594)
    assert.ok(delayAt(240000) < 643)
    const late = delayAt(1200000)
    assert.ok(late >= scene.monster.minStepMs && late < 310, 'speed approaches its lower duration bound')
})

test('the first reveal pauses, then crosses the first room more slowly', () => {
    const world = create()
    pickupBombs(world)
    const resident = world.characters[2]
    blast(world, resident)
    world.characters.forEach(character => world.recruit(character.id, 10000))
    const monster = world.monster
    monster.nextTeleportAt = Infinity
    assert.equal(monster.nextStepAt, 12200)
    assert.equal(world.update(12199, world.spawn).some(event => event.type === 'monster-move'), false)
    assert.equal(world.update(12200, world.spawn).some(event => event.type === 'monster-move'), true)
    assert.equal(monster.nextStepAt, 13600)
})

test('the vampire stays dormant until the third recruit, then appears three tiles behind that companion', () => {
    for(const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
        const world = create()
        pickupBombs(world)
        for(const [index, character] of world.characters.entries()) {
            assert.equal(character.roomCells.length, 16)
            assert.equal(new Set(character.roomCells.map(point => point.x)).size, 4)
            assert.equal(new Set(character.roomCells.map(point => point.y)).size, 4)
            blast(world, character, index * 6000)
        }
        assert.equal(world.monsterAwake, false)
        assert.equal(world.monsterLoose, false)
        for(const [index, slot] of order.entries()) {
            const character = world.characters[slot]
            const event = world.recruit(character.id, 20000)
            assert.equal(event.monsterAppeared, index === 2)
            assert.equal(world.monsterAwake, index === 2)
            if(index === 2) {
                assert.equal(Math.abs(world.monster.x - character.x), 3)
                assert.equal(world.monster.y, character.y)
                assert.equal(world.update(20000, world.spawn).some(event => event.type === 'monster-move'), false)
                assert.equal(world.monster.nextStepAt, 20000 + scene.monster.revealDelayMs)
            }
        }
        world.reset()
        assert.equal(world.monsterAwake, false)
    }
})

test('the map-maker reveals all rooms and restarting hides them again', () => {
    const world = create()
    const secret = world.characters[2]
    assert.equal(world.isDiscovered(secret), false)
    world.recruit('character-1')
    assert.equal(world.mapRevealed, false)
    world.recruit('character-2')
    assert.equal(world.mapRevealed, true)
    assert.equal(world.isDiscovered(secret), true)
    assert.equal(world.isVisible(secret), false, 'map knowledge does not grant live sight of the vampire')
    world.reset()
    assert.equal(world.mapRevealed, false)
})

test('companions regroup behind the view after reversing and cross thresholds together', () => {
    const world = create()
    world.characters.forEach(character => world.recruit(character.id))
    world.enterCell({ x: 8.5, y: 10.5, dir: -Math.PI / 2 })
    assert.deepEqual(Array.from(world.followers, follower => follower.id), ['character-3', 'character-2', 'character-1', 'beholder'])
    assert.deepEqual(Array.from(world.followers, follower => follower.y), [11.5, 12.5, 13.5, 14.5], 'newest companions occupy the closest available spaces')
    const door = { id: 'crossing', kind: 'threshold', x: 8.5, y: 6.5, open: true, solid: false }
    world.objects.push(door)
    world.enterCell({ x: 8.5, y: 6.5, dir: -Math.PI / 2 })
    world.enterCell({ x: 8.5, y: 5.5, dir: -Math.PI / 2 })
    assert.ok(world.followers.every(follower => follower.y < 6))
    assert.equal(world.toggleDoor({ x: 8.5, y: 5.5, dir: Math.PI / 2 }).type, 'door-closed')
    assert.ok(world.followers.every(follower => follower.y < 6))
    for(const player of [{ x: 8.5, y: 4.5, dir: Math.PI / 2 }, { x: 8.5, y: 5.5, dir: -Math.PI / 2 }]) {
        world.enterCell(player)
        assert.ok(world.followers.every(follower => (follower.y - player.y) * Math.sin(player.dir) <= 0))
    }
})

test('pickups use only 1, 3 or 5, with one occupied room holding a central stash and no overlaps', () => {
    const stockedResidents = new Set()
    for(let seed = 1; seed <= 100; seed++) {
        const world = create(seed)
        const validate = () => {
            const allItems = world.objects.filter(object => ['bomb-pickup', 'door-supplies'].includes(object.kind))
            assert.ok(allItems.every(item => [1, 3, 5].includes(item.quantity)))
            assert.equal(new Set(allItems.map(item => `${item.x},${item.y}`)).size, allItems.length)
            const stocked = world.characters.filter(resident => allItems.filter(item => item.roomId === resident.id).length > 2)
            assert.equal(stocked.length, 1, 'exactly one of the three occupied rooms has the extra stash')
            stockedResidents.add(stocked[0].id)
            for(const resident of [...world.characters, world.beholder]) {
                const items = world.objects.filter(object => object.roomId === resident.id)
                assert.equal(items.length, resident === stocked[0] ? 6 : 2)
                for(const kind of ['bomb-pickup', 'door-supplies']) {
                    const amounts = [...items].filter(item => item.kind === kind).map(item => item.quantity).sort((a, b) => a - b)
                    assert.deepEqual(amounts, resident === stocked[0] ? [1, 3, 5] : [kind === 'bomb-pickup' ? 3 : 1])
                }
                const xs = resident.roomCells.map(point => point.x), ys = resident.roomCells.map(point => point.y)
                const center = { x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y: (Math.min(...ys) + Math.max(...ys) + 1) / 2 }
                const central = item => (item.x - center.x) ** 2 + (item.y - center.y) ** 2 <= 0.5
                assert.equal(items.filter(central).length, resident === stocked[0] ? 4 : 2, 'the center cells fill before the outer ring')
                for(const item of items) {
                    assert.ok(resident.roomCells.some(point => point.x === Math.floor(item.x) && point.y === Math.floor(item.y)))
                    assert.ok(world.isWalkable(item.x, item.y))
                    assert.notEqual(`${item.x},${item.y}`, `${resident.reveal.x},${resident.reveal.y}`)
                    assert.ok(world.enterCell(item).some(event => event.type === 'pickup'))
                    assert.equal(world.enterCell(item).some(event => event.type === 'pickup'), false)
                }
            }
        }
        validate()
        world.reset()
        validate()
    }
    assert.equal(stockedResidents.size, 3, 'the larger stash can belong to any of the three companions')
})

test('a bomb knocks the vampire away without damage, and cannot push him through walls or thresholds', () => {
    for(const obstacle of [null, 'wall', 'open-door', 'closed-door']) {
        const { world, player } = pursuitWorld()
        world.objects.splice(0, world.objects.length, world.monster)
        world.monster.nextStepAt = 99999
        if(obstacle === 'wall') world.map[5] = '#'.repeat(scene.layout.width)
        if(obstacle?.endsWith('door')) world.objects.push({ kind: 'threshold', x: 8.5, y: 5.5, open: obstacle === 'open-door', solid: obstacle === 'closed-door', hp: 4 })
        world.inventory.bombs = 1
        assert.ok(world.dropBomb({ x: 8.5, y: 2.5, dir: Math.PI / 2 }, 0))
        const original = world.monster
        const events = world.update(scene.bomb.fuseMs, player)
        assert.equal(events.some(event => event.type === 'monster-knockback'), true)
        assert.equal(world.monster.stunnedUntil, scene.bomb.fuseMs + 2000)
        assert.equal(events.some(event => event.type === 'damage'), false)
        assert.equal(world.monster, original)
        assert.equal(world.monsterAwake, true)
        world.update(scene.bomb.fuseMs + 90, player)
        assert.equal(world.monster.y, obstacle ? 4.5 : 5.5)
        world.update(scene.bomb.fuseMs + 180, player)
        assert.equal(world.monster.y, obstacle ? 4.5 : 6.5)
    }
})
