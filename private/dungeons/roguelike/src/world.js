"use strict";

(function(root) {
    const TYPES = {
        chaser: { label: "PROWLER", hp: 3, damage: 1, height: 0.65, description: "Closes the distance when you approach. A sword deals two damage; a bolt deals three." },
        guard: { label: "WARDEN", hp: 5, damage: 2, height: 0.85, description: "A slow, armored guardian. Moves every other turn; strikes hard up close. Guard absorbs two damage." },
        ranged: { label: "HEXER", hp: 2, damage: 1, height: 0.65, description: "Raises a spell before firing along a clear row or column. Move out of its line or guard." }
    };
    function seeded(seed) {
        let value = Number(seed) >>> 0;
        return () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
    }
    function tile(point) { return { x: Math.floor(point.x), y: Math.floor(point.y) }; }
    function same(a, b) { return Math.floor(a.x) === Math.floor(b.x) && Math.floor(a.y) === Math.floor(b.y); }
    function distance(a, b) { return Math.abs(Math.floor(a.x) - Math.floor(b.x)) + Math.abs(Math.floor(a.y) - Math.floor(b.y)); }

    function create(seed = Date.now()) {
        const random = seeded(seed);
        const cells = Array.from({ length: 23 }, () => Array(23).fill("#"));
        const rooms = [];
        for(let row = 0; row < 3; row += 1) for(let column = 0; column < 3; column += 1) {
            const x = 4 + column * 7, y = 4 + row * 7;
            const radiusX = random() < 0.5 ? 1 : 2, radiusY = random() < 0.5 ? 1 : 2;
            for(let dy = -radiusY; dy <= radiusY; dy += 1) for(let dx = -radiusX; dx <= radiusX; dx += 1) cells[y + dy][x + dx] = ".";
            rooms.push({ x, y });
        }
        function connect(a, b) {
            let x = a.x, y = a.y;
            const horizontalFirst = random() < 0.5;
            for(const axis of horizontalFirst ? ["x", "y"] : ["y", "x"]) {
                while((axis === "x" ? x : y) !== b[axis]) {
                    if(axis === "x") x += Math.sign(b.x - x); else y += Math.sign(b.y - y);
                    cells[y][x] = ".";
                }
            }
        }
        // Every room connects to an earlier neighbor, guaranteeing one connected dungeon.
        for(let index = 1; index < rooms.length; index += 1) {
            const choices = [];
            if(index % 3 > 0) choices.push(index - 1);
            if(index >= 3) choices.push(index - 3);
            connect(rooms[index], rooms[choices[Math.floor(random() * choices.length)]]);
            if(choices.length > 1 && random() < 0.45) connect(rooms[index], rooms[choices[1]]);
        }
        const world = {
            seed: Number(seed) >>> 0, map: cells.map(row => row.join("")), rooms,
            player: { x: rooms[0].x + 0.5, y: rooms[0].y + 0.5, dir: 0 },
            hp: 14, maxHp: 14, mana: 6, maxMana: 6, potions: 2,
            relics: 0, kills: 0, turns: 0, score: 0, outcome: null,
            enemies: [], objects: [], visited: new Set(),
            act, inspect, isWalkable, renderObjects, abandon
        };
        const kinds = Object.keys(TYPES);
        for(let index = 1; index < rooms.length; index += 1) {
            const kind = kinds[Math.floor(random() * kinds.length)];
            world.enemies.push({ ...TYPES[kind], id: `enemy-${index}`, kind, x: rooms[index].x + 0.5, y: rooms[index].y + 0.5, image: null, alert: false, charging: false });
        }
        for(const index of [2, 6, 8]) world.objects.push({ id: `relic-${index}`, kind: "relic", label: "RELIC", x: rooms[index].x + 1.5, y: rooms[index].y + 0.5, height: 0.4, image: null });
        for(const [index, kind] of [[1, "potion"], [3, "mana"], [5, "potion"], [7, "mana"]]) world.objects.push({ id: `${kind}-${index}`, kind, label: kind === "potion" ? "POTION" : "MANA", x: rooms[index].x + 0.5, y: rooms[index].y + 1.5, height: 0.3, image: null });
        world.objects.push({ id: "stairs", kind: "exit", label: "STAIRS", ...world.player, height: 0.9, image: null });
        reveal();

        function wall(x, y) { return world.map[Math.floor(y)]?.[Math.floor(x)] !== "."; }
        function enemyAt(position) { return world.enemies.find(enemy => same(enemy, position)); }
        function isWalkable(x, y) { return Number.isFinite(x) && Number.isFinite(y) && !wall(x, y) && !enemyAt({ x, y }); }
        function facing(range = 1) {
            return { x: world.player.x + Math.round(Math.cos(world.player.dir)) * range, y: world.player.y + Math.round(Math.sin(world.player.dir)) * range };
        }
        function reveal() {
            const position = tile(world.player);
            for(let y = position.y - 2; y <= position.y + 2; y += 1) for(let x = position.x - 2; x <= position.x + 2; x += 1) {
                if(world.map[y]?.[x]) world.visited.add(`${x},${y}`);
            }
        }
        function lineClear(a, b, maximum) {
            const from = tile(a), to = tile(b);
            if(from.x !== to.x && from.y !== to.y) return false;
            if(distance(from, to) > maximum) return false;
            const dx = Math.sign(to.x - from.x), dy = Math.sign(to.y - from.y);
            for(let x = from.x + dx, y = from.y + dy; x !== to.x || y !== to.y; x += dx, y += dy) if(wall(x, y)) return false;
            return true;
        }
        function harm(enemy, amount, events) {
            enemy.hp -= amount;
            enemy.alert = true;
            events.push({ type: "hit", text: `${enemy.label}: ${amount} damage.`, enemy });
            if(enemy.hp <= 0) {
                world.enemies.splice(world.enemies.indexOf(enemy), 1);
                world.kills += 1;
                events.push({ type: "kill", text: `${enemy.label} defeated.` });
            }
        }
        function pickup(events) {
            for(let index = world.objects.length - 1; index >= 0; index -= 1) {
                const object = world.objects[index];
                if(!same(object, world.player)) continue;
                if(object.kind === "exit") {
                    if(world.relics === 3) {
                        world.outcome = "escaped";
                        events.push({ type: "end", text: "Three relics recovered. You escaped." });
                    }
                    continue;
                }
                world.objects.splice(index, 1);
                if(object.kind === "relic") world.relics += 1;
                if(object.kind === "potion") world.potions += 1;
                if(object.kind === "mana") world.mana = world.maxMana;
                events.push({ type: "pickup", text: object.kind === "relic" ? `Relic ${world.relics} of 3 recovered.` : object.kind === "potion" ? "Healing potion collected." : "Mana restored." });
            }
        }
        function pathStep(from, to) {
            const queue = [{ ...tile(from), first: null }], seen = new Set();
            for(let index = 0; index < queue.length; index += 1) {
                const current = queue[index], key = `${current.x},${current.y}`;
                if(seen.has(key)) continue;
                seen.add(key);
                if(same(current, to)) return current.first;
                for(const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
                    const next = { x: current.x + dx, y: current.y + dy };
                    if(!wall(next.x, next.y) && (!enemyAt(next) || same(next, from))) queue.push({ ...next, first: current.first || next });
                }
            }
            return null;
        }
        function enemyTurn(guarding, events) {
            for(const enemy of world.enemies) {
                if(world.hp <= 0) break;
                const near = distance(enemy, world.player);
                if(near <= 6) enemy.alert = true;
                if(!enemy.alert) continue;
                let damage = 0;
                if(near <= 1) damage = enemy.damage;
                else if(enemy.kind === "ranged" && lineClear(enemy, world.player, 6)) {
                    if(enemy.charging) { damage = enemy.damage; enemy.charging = false; }
                    else { enemy.charging = true; events.push({ type: "warning", text: `${enemy.label} is preparing a bolt. Move out of its line or guard.` }); }
                } else {
                    enemy.charging = false;
                    if(enemy.kind === "guard" && world.turns % 2 === 1) continue;
                    const next = pathStep(enemy, world.player);
                    if(next && !same(next, world.player)) Object.assign(enemy, { x: next.x + 0.5, y: next.y + 0.5 });
                }
                damage = Math.max(0, damage - (guarding ? 2 : 0));
                if(damage > 0) {
                    world.hp = Math.max(0, world.hp - damage);
                    events.push({ type: "damage", text: `${enemy.label} hits for ${damage}.`, amount: damage });
                }
            }
            if(world.hp === 0) { world.outcome = "defeated"; events.push({ type: "end", text: "Your expedition ends here. Try a new dungeon." }); }
        }
        function tally() { world.score = world.kills * 25 + world.relics * 75 + (world.outcome === "escaped" ? 200 + world.hp * 5 : 0); }
        function act(action) {
            const events = [];
            if(world.outcome) return events;
            if(action === "left" || action === "right") {
                world.player.dir += action === "left" ? -Math.PI / 2 : Math.PI / 2;
                return [{ type: "turn", text: "" }];
            }
            if(action === "forward" || action === "backward") {
                const target = facing(action === "forward" ? 1 : -1);
                if(!isWalkable(target.x, target.y)) return [{ type: "blocked", text: enemyAt(target) ? "An enemy blocks the way. Attack or cast a bolt." : "A wall blocks the way." }];
                Object.assign(world.player, target);
                reveal();
                pickup(events);
            } else if(action === "attack") {
                const enemy = enemyAt(facing());
                if(!enemy) return [{ type: "blocked", text: "Face an adjacent enemy to strike." }];
                harm(enemy, 2, events);
            } else if(action === "spell") {
                if(world.mana < 2) return [{ type: "blocked", text: "A bolt costs 2 mana. Guard to recover 1 mana." }];
                let target = null;
                for(let range = 1; range <= 5; range += 1) {
                    const position = facing(range);
                    if(wall(position.x, position.y)) break;
                    target = enemyAt(position);
                    if(target) break;
                }
                if(!target) return [{ type: "blocked", text: "No enemy in a clear line ahead." }];
                world.mana -= 2;
                harm(target, 3, events);
            } else if(action === "heal") {
                if(world.potions < 1 || world.hp === world.maxHp) return [{ type: "blocked", text: world.potions < 1 ? "No healing potions remain." : "Your health is already full." }];
                world.potions -= 1;
                world.hp = Math.min(world.maxHp, world.hp + 6);
                events.push({ type: "heal", text: "Potion restores up to 6 health." });
            } else if(action === "guard") {
                world.mana = Math.min(world.maxMana, world.mana + 1);
                events.push({ type: "guard", text: "Guard: absorb 2 damage from each attack and recover 1 mana." });
            } else return events;
            world.turns += 1;
            if(!world.outcome) enemyTurn(action === "guard", events);
            tally();
            return events;
        }
        function inspect() {
            for(let range = 1; range <= 5; range += 1) {
                const position = facing(range);
                if(wall(position.x, position.y)) return "A solid dungeon wall.";
                const enemy = enemyAt(position);
                if(enemy) return `${enemy.label} · ${enemy.hp} HP. ${enemy.description}`;
                const object = world.objects.find(entry => same(entry, position));
                if(object) return object.kind === "exit" ? "Return here with all three relics to escape." : `${object.label}: walk onto its tile to collect it.`;
            }
            return "An empty passage. Your map records the places you explore.";
        }
        function renderObjects() { return [...world.objects, ...world.enemies.map(enemy => ({ ...enemy, label: `${enemy.label}${enemy.charging ? " !" : ""} ${enemy.hp}` }))]; }
        function abandon() { if(!world.outcome) { world.outcome = "abandoned"; tally(); } }
        return world;
    }
    root.RoguelikeWorld = { create, seeded, enemyTypes: TYPES };
})(typeof window !== "undefined" ? window : globalThis);
