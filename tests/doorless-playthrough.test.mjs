import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { window: {} };
vm.createContext(sandbox);
for (const file of ["scene.js", "world.js"]) {
    vm.runInContext(fs.readFileSync(new URL(`../private/dungeons/doorless-dungeon/src/${file}`, import.meta.url), "utf8"), sandbox);
}

function play(seed) {
    let value = seed >>> 0;
    const random = () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
    const scene = sandbox.window.DOORLESS_SCENE;
    const world = sandbox.window.DoorlessWorld.create(scene, { random });
    const player = { ...world.spawn };
    const events = [];
    let now = 0;
    function advance(milliseconds) {
        for (let elapsed = 0; elapsed < milliseconds;) {
            const interval = Math.min(50, milliseconds - elapsed);
            now += interval;
            elapsed += interval;
            events.push(...world.update(now, player).map(event => event.type === "capture" ? { ...event, at: now, player: { ...player } } : event));
            assert.ok(world.hp > 0, `seed ${seed}: player died at ${now}; player ${player.x},${player.y}; vampire ${world.monster.x},${world.monster.y}; last events ${JSON.stringify(events.slice(-5))}`);
        }
    }
    function face(direction) {
        let difference = direction - player.dir;
        while (difference > Math.PI) difference -= Math.PI * 2;
        while (difference < -Math.PI) difference += Math.PI * 2;
        while (Math.abs(difference) > 0.01) {
            const turn = Math.sign(difference) * Math.PI / 2;
            advance(190);
            player.dir += turn;
            difference -= turn;
        }
    }
    function step(x, y) {
        const dx = x + 0.5 - player.x, dy = y + 0.5 - player.y;
        assert.equal(Math.abs(dx) + Math.abs(dy), 1, "walk only adjacent cells");
        const direction = Math.atan2(dy, dx);
        // S walks backward without a 180-degree turn, as in the real controller.
        if (Math.abs(Math.cos(direction - player.dir) + 1) > 0.001) face(direction);
        if(!world.isWalkable(x + 0.5, y + 0.5)) face(direction);
        const door = world.doorAhead(player);
        if(door && !door.open) { assert.equal(world.toggleDoor(player)?.type, 'door-opened'); }
        assert.ok(world.isWalkable(x + 0.5, y + 0.5), `blocked cell ${x},${y}`);
        advance(250);
        player.x = x + 0.5;
        player.y = y + 0.5;
        events.push(...world.enterCell(player));
    }
    function walk(target) {
        const goal = { x: Math.floor(target.x), y: Math.floor(target.y) };
        const start = { x: Math.floor(player.x), y: Math.floor(player.y), path: [] };
        const queue = [start], seen = new Set([`${start.x},${start.y}`]);
        let route;
        for (let index = 0; index < queue.length; index++) {
            const current = queue[index];
            if (current.x === goal.x && current.y === goal.y) { route = current.path; break; }
            for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
                const x = current.x + dx, y = current.y + dy, key = `${x},${y}`;
                if (seen.has(key) || (!world.isWalkable(x + 0.5, y + 0.5) && !world.objects.some(door => ['threshold', 'magic-door'].includes(door.kind) && Math.floor(door.x) === x && Math.floor(door.y) === y))) continue;
                seen.add(key);
                queue.push({ x, y, path: [...current.path, { x, y }] });
            }
        }
        assert.ok(route, `seed ${seed}: no path to ${goal.x},${goal.y}`);
        for (const point of route) step(point.x, point.y);
    }
    function open(character, standOnBomb = false) {
        walk(character.trigger);
        face(character.entrance.x > character.trigger.x ? 0 : Math.PI);
        const result = world.dropBomb(player, now);
        assert.ok(result);
        advance(700); // The real casting animation blocks walking for 700 ms.
        if (!standOnBomb) step(character.trigger.x, character.trigger.y - 1);
        advance(Math.max(0, result.bomb.createdAt + scene.bomb.fuseMs - now));
        assert.equal(world.map[character.entrance.y][character.entrance.x], ".");
    }
    function recruit(character) {
        walk(character.entrance);
        face(Math.atan2(character.y - player.y, character.x - player.x));
        assert.ok(Math.hypot(character.x - player.x, character.y - player.y) <= 1.01);
        assert.equal(world.recruit(character.id, now)?.type, "recruit");
        // Reading dialogue consumes no simulation time, matching the controller.
    }

    walk(world.objects.find(object => object.kind === "bomb-pickup"));
    assert.equal(world.inventory.bombs, 11);
    // The corridor supplies were collected on the way to the bombs.
    assert.equal(world.inventory.wood, 11);
    const doorMaker = world.characters.find(character => character.skills?.includes("door-making"));
    open(doorMaker);
    recruit(doorMaker);
    walk(doorMaker.trigger);
    for(const character of world.characters) {
        if(character.recruited || character.id === world.monster.characterId) continue;
        open(character); recruit(character); walk(character.trigger);
    }
    // Explore either doorless rear route while the dungeon is still calm.
    const bypass = scene.layout.bypasses[seed % 2];
    walk({ x: scene.layout.corridorX, y: bypass.bottom });
    walk({ x: bypass.x, y: bypass.bottom });
    walk({ x: bypass.x, y: bypass.top });
    walk({ x: scene.layout.corridorX, y: bypass.top });
    const resident = world.characters.find(character => character.id === world.monster.characterId);
    open(resident);
    recruit(resident);
    assert.equal(world.monsterAwake, true);
    assert.equal(world.monster.x, resident.reveal.x);
    assert.equal(world.monster.y, resident.reveal.y);
    walk(resident.trigger);
    walk({ x: scene.layout.corridorX, y: 3 });
    // Buy time for the exit bomb and construction with a door behind the party.
    face(Math.PI / 2);
    const protection = world.buildThreshold(player, now);
    assert.equal(protection?.type, "build-started", `seed ${seed}: ${JSON.stringify(protection)}; party ${world.party}; vampire ${world.monster.x},${world.monster.y}; captures ${JSON.stringify(events.filter(event => event.type === "capture").map(event => ({ id: event.character.id, at: event.at, player: event.player })))}`);
    advance(scene.door.buildMs);
    walk({ x: scene.layout.corridorX, y: 1 });
    face(-Math.PI / 2);
    const exitBomb = world.dropBomb(player, now);
    assert.ok(exitBomb);
    advance(700);
    step(scene.exit.x, 2);
    advance(Math.max(0, exitBomb.bomb.createdAt + scene.bomb.fuseMs - now));
    assert.equal(world.exitBreached, true);
    assert.equal(world.isWalkable(scene.exit.x + 0.5, scene.exit.y + 0.5), false);
    walk({ x: scene.exit.x, y: 1 });
    face(-Math.PI / 2);
    assert.equal(world.party.length, 3, `seed ${seed}: party after escape route; captures ${JSON.stringify(events.filter(event => event.type === "capture").map(event => ({id:event.character.id,text:event.text,at:event.at,player:event.player})))}`);
    assert.equal(world.beholderFollowing, true);
    assert.equal(world.buildThreshold(player, now)?.type, "build-started");
    advance(scene.door.buildMs);
    walk(scene.exit);
    assert.equal(world.completed, true);
    assert.equal(events.filter(event => event.type === "capture").length, 0);
    assert.ok(events.some(event => event.type === "monster-move"));
    return { world, events };
}

test("a timed walking route explores both rear tunnels across layouts, recruits the party and escapes through the force field under pursuit", () => {
    for (const seed of Array.from({ length: 100 }, (_, index) => index + 1)) play(seed);
});
