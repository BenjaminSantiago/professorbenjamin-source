"use strict";

(function (root) {
    function clone(value) { return JSON.parse(JSON.stringify(value)); }
    function cell(point) { return { x: Math.floor(point.x), y: Math.floor(point.y) }; }
    function sameCell(left, right) {
        return Math.floor(left.x) === Math.floor(right.x) && Math.floor(left.y) === Math.floor(right.y);
    }
    function distance(left, right) {
        return Math.abs(Math.floor(left.x) - Math.floor(right.x)) + Math.abs(Math.floor(left.y) - Math.floor(right.y));
    }

    function create(scene, options = {}) {
        const initial = clone(scene);
        const random = typeof options.random === "function" ? options.random : Math.random;
        const called = new Map();
        const previousCalls = new Map();
        const trail = [];
        const partyAnchor = { ...initial.spawn };
        let playerHeading = { x: Math.round(Math.cos(initial.spawn.dir)), y: Math.round(Math.sin(initial.spawn.dir)) };
        const doorHits = Math.max(1, Number(initial.door?.hitsToBreak) || 4);
        let sequence = 0;
        let joinSequence = 0;
        let steps = 0;
        let observationStamp = "";
        const world = {
            map: [], objects: [], characters: [], bombs: [], effects: [], party: [], followers: [], masonWalls: [],
            inventory: { bombs: 0, wood: 0 },
            hp: 5, monsterAwake: false, monsterLoose: false, monsterContained: true,
            doorBuilderId: null, exitBreached: false, exitCreated: false, completed: false,
            monsterEntrance: initial.monster?.entrance || null,
            monster: null, spawn: { ...initial.spawn },
            beholder: null, beholderFollowing: true, mapRevealed: false, discovered: new Set(), visible: new Set(), construction: null,
            reset, isWalkable, enterCell, dropBomb, update, recruit, buildThreshold, attemptExit,
            doorAhead, toggleDoor, nearBreakableWall, observe, isDiscovered, isVisible
        };

        function reset() {
            world.map.splice(0, world.map.length, ...initial.map);
            world.objects.splice(0, world.objects.length, ...clone(initial.objects || []));
            world.characters.splice(0, world.characters.length, ...clone(initial.characters || []).map(character => ({ ...character, recruited: false })));
            world.bombs.length = 0;
            world.effects.length = 0;
            world.masonWalls.length = 0;
            playerHeading = { x: Math.round(Math.cos(initial.spawn.dir)), y: Math.round(Math.sin(initial.spawn.dir)) };
            world.party.length = 0;
            world.followers.length = 0;
            world.inventory.bombs = 0;
            world.inventory.wood = 0;
            world.hp = 5;
            world.monsterAwake = false;
            world.monsterLoose = false;
            world.monsterContained = true;
            world.doorBuilderId = null;
            world.exitBreached = false;
            world.exitCreated = false;
            world.completed = false;
            world.construction = null;
            world.beholderFollowing = true;
            world.mapRevealed = false;
            world.beholder = {
                id: "beholder", label: "BEHOLDER OF IGOE", kind: "character", image: null,
                height: 0.7, solid: true, recruited: true, call: "Hey.",
                dialogue: ["Let us continue our journey together."],
                x: world.spawn.x, y: world.spawn.y
            };
            called.clear();
            previousCalls.clear();
            world.discovered.clear();
            world.visible.clear();
            observationStamp = "";
            steps = 0;
            trail.length = 0;
            trail.push({ x: world.spawn.x, y: world.spawn.y });
            sequence = 0;
            joinSequence = 0;
            prepareLayout();
            Object.assign(partyAnchor, world.spawn);
            const behind = {
                x: world.spawn.x - Math.round(Math.cos(world.spawn.dir)),
                y: world.spawn.y - Math.round(Math.sin(world.spawn.dir))
            };
            trail.push(isWalkable(behind.x, behind.y) ? behind : { x: world.spawn.x, y: world.spawn.y });
            refreshFollowers();
            observe(world.spawn);
            return world;
        }

        function roll(length) { return Math.min(length - 1, Math.max(0, Math.floor(random() * length))); }

        function prepareLayout() {
            const layout = initial.layout;
            if(layout?.randomize) {
                const rows = [...layout.branchRows];
                for(let index = rows.length - 1; index > 0; index -= 1) {
                    const other = roll(index + 1);
                    [rows[index], rows[other]] = [rows[other], rows[index]];
                }
                world.map.splice(0, world.map.length, ...Array.from({ length: layout.height }, () => "#".repeat(layout.width)));
                for(let y = 1; y <= 40; y += 1) setTile({ x: layout.corridorX, y }, ".");
                [...world.characters, world.beholder].forEach((character, index) => {
                    const y = rows[index];
                    const direction = roll(2) === 0 ? -1 : 1;
                    const x = layout.corridorX;
                    character.trigger = { x, y };
                    character.entrance = { x: x + direction, y };
                    character.roomCells = Array.from({ length: 4 }, (_, depth) =>
                        Array.from({ length: 4 }, (_, row) => ({ x: x + direction * (depth + 2), y: y + row - 1 }))).flat();
                    character.roomCells.forEach(point => setTile(point, "."));
                    character.x = x + direction * 2 + 0.5;
                    character.y = y + 0.5;
                    character.reveal = { x: x + direction * 5 + 0.5, y: y + 0.5 };
                });
                // A parallel passage joins the front and back of the main hall.
                // All doors must be built by the party; secret rooms stay sealed.
                for(const { x, top, bottom } of layout.bypasses || (layout.bypass ? [layout.bypass] : [])) {
                    for(let y = top; y <= bottom; y++) setTile({ x, y }, ".");
                    for(const y of [top, bottom]) for(let column = Math.min(layout.corridorX, x); column <= Math.max(layout.corridorX, x); column++) setTile({ x: column, y }, ".");
                }
            }
            const occupiedRooms = world.characters.filter(character => !character.recruited && character.roomCells?.length);
            const stockedRoom = initial.stockedRoomItems?.length && occupiedRooms.length ? occupiedRooms[roll(occupiedRooms.length)] : null;
            // Every one-tile barrier between a room and another passage can be
            // blasted, regardless of the resident's current party membership.
            for(const character of [...world.characters, world.beholder]) {
                const entrances = new Map();
                if(character.entrance) entrances.set(`${character.entrance.x},${character.entrance.y}`, { ...character.entrance });
                for(const point of character.roomCells || []) for(const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
                    const wall = { x: point.x + dx, y: point.y + dy };
                    const outside = { x: point.x + dx * 2, y: point.y + dy * 2 };
                    if(tileAt(wall.x, wall.y) !== "#" || tileAt(outside.x, outside.y) === "#") continue;
                    if(wall.x <= 0 || wall.y <= 0 || wall.y >= world.map.length - 1 || wall.x >= world.map[wall.y].length - 1 || sameCell(wall, initial.exit)) continue;
                    entrances.set(`${wall.x},${wall.y}`, wall);
                }
                character.entrances = [...entrances.values()];
                const roomCells = character.roomCells || [];
                const center = roomCells.reduce((total, point) => ({ x: total.x + point.x / roomCells.length, y: total.y + point.y / roomCells.length }), { x: 0, y: 0 });
                const centrality = point => (point.x - center.x) ** 2 + (point.y - center.y) ** 2;
                const freeCells = roomCells.filter(point => tileAt(point.x, point.y) !== "#" &&
                    !sameCell(point, character) && (!character.reveal || !sameCell(point, character.reveal)) &&
                    !world.objects.some(object => object.kind !== "monster" && sameCell(object, point)))
                    .sort((a, b) => centrality(a) - centrality(b));
                const roomItems = character === stockedRoom ? initial.stockedRoomItems : initial.roomItems || [];
                for(const [index, item] of roomItems.entries()) {
                    const point = freeCells.shift();
                    if(!point) break;
                    const template = initial.objects.find(object => object.kind === item.kind) || {};
                    world.objects.push({ ...clone(template), ...item, id: `${character.id}-room-item-${index}`, roomId: character.id,
                        x: point.x + 0.5, y: point.y + 0.5, solid: false });
                }
            }
            const monsterObject = world.objects.find(object => object.kind === "monster");
            if(!monsterObject || !world.characters.length) {
                world.monster = null;
                return;
            }
            // The Vampire Mason stays dormant and hidden until the third recruit.
            const residents = world.characters.filter(character => !character.skills?.includes("door-making"));
            const monsterRoom = layout?.randomize ? residents[roll(residents.length)] : world.characters.find(character => character.id === initial.monster?.characterId) || residents[0];
            const spawnCell = monsterRoom.roomCells?.[1] || { x: Math.floor(monsterObject.x), y: Math.floor(monsterObject.y) };
            Object.assign(monsterObject, {
                x: spawnCell.x + 0.5, y: spawnCell.y + 0.5,
                spawnX: spawnCell.x + 0.5, spawnY: spawnCell.y + 0.5,
                entrance: { ...monsterRoom.entrance }, outside: { ...monsterRoom.trigger },
                characterId: monsterRoom.id, roomCells: clone(monsterRoom.roomCells || []), nextStepAt: 0
            });
            world.monster = monsterObject;
            world.monsterEntrance = monsterObject.entrance;
        }

        function tileAt(x, y) {
            return world.map[Math.floor(y)]?.[Math.floor(x)] ?? "#";
        }

        function setTile(point, value) {
            const { x, y } = cell(point);
            const row = world.map[y];
            if(!row || x < 0 || x >= row.length) return false;
            world.map[y] = row.slice(0, x) + value + row.slice(x + 1);
            return true;
        }

        function isWalkable(x, y) {
            if(!Number.isFinite(x) || !Number.isFinite(y) || tileAt(x, y) === "#") return false;
            const position = { x, y };
            return !world.objects.some(object => object.solid && sameCell(object, position)) &&
                ![...world.characters, world.beholder].some(character => !character.recruited && character.solid && sameCell(character, position));
        }

        function nearBreakableWall(position) {
            return world.masonWalls.some(wall => distance(position, wall) === 1) ||
                [...world.characters, world.beholder].some(character => character.entrances.some(entrance => tileAt(entrance.x, entrance.y) === "#" && distance(position, entrance) === 1));
        }

        function isDiscovered(position) { return world.mapRevealed || world.discovered.has(`${Math.floor(position.x)},${Math.floor(position.y)}`); }
        function isVisible(position) { return world.visible.has(`${Math.floor(position.x)},${Math.floor(position.y)}`); }
        function observe(player) {
            const center = cell(player);
            const stamp = JSON.stringify([center, world.map, world.objects.filter(isDoor).map(door => [door.x, door.y, door.open])]);
            if(stamp === observationStamp) return;
            observationStamp = stamp;
            world.visible.clear();
            for(let y = center.y - 4; y <= center.y + 4; y++) for(let x = center.x - 4; x <= center.x + 4; x++) {
                if(!world.map[y] || x < 0 || x >= world.map[y].length || Math.hypot(x - center.x, y - center.y) > 4) continue;
                const samples = Math.max(1, Math.ceil(Math.hypot(x - center.x, y - center.y) * 8));
                let visible = true;
                for(let index = 1; index < samples; index++) {
                    const point = { x: center.x + 0.5 + (x - center.x) * index / samples, y: center.y + 0.5 + (y - center.y) * index / samples };
                    if(sameCell(point, { x, y })) break;
                    if(tileAt(point.x, point.y) === "#" || world.objects.some(object => isDoor(object) && !object.open && sameCell(object, point))) { visible = false; break; }
                }
                if(visible) { const key = `${x},${y}`; world.visible.add(key); world.discovered.add(key); }
            }
        }

        function enterCell(player) {
            const events = [];
            if(world.hp <= 0 || world.completed || !isWalkable(player.x, player.y)) return events;
            const dx = Math.floor(player.x) - Math.floor(partyAnchor.x), dy = Math.floor(player.y) - Math.floor(partyAnchor.y);
            if(dx || dy) playerHeading = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
            Object.assign(partyAnchor, { x: player.x, y: player.y });
            if(Number.isFinite(player.dir)) partyAnchor.dir = player.dir;
            const position = { x: Math.floor(player.x) + 0.5, y: Math.floor(player.y) + 0.5 };
            if(!trail.length || !sameCell(trail[0], position)) {
                steps++;
                trail.unshift(position);
                if(trail.length > 64) trail.length = 64;
            }
            refreshFollowers();
            for(let index = world.objects.length - 1; index >= 0; index -= 1) {
                const object = world.objects[index];
                if(!sameCell(object, player)) continue;
                const kind = object.kind === "bomb-pickup" ? "bombs" : object.kind === "door-supplies" ? "wood" : null;
                if(!kind) continue;
                const quantity = Math.max(0, Math.floor(Number(object.quantity) || 0));
                world.inventory[kind] += quantity;
                world.objects.splice(index, 1);
                events.push({ type: "pickup", kind, quantity, object });
            }
            for(const character of [...world.characters, world.beholder]) {
                if(character.recruited || steps - (called.get(character.id) ?? -8) < 8) continue;
                if(!character.captured && character.entrances.some(entrance => tileAt(entrance.x, entrance.y) !== "#")) continue;
                const nearby = character.captured ? distance(player, character) <= 3 : character.entrances.some(entrance => tileAt(entrance.x, entrance.y) === "#" && distance(player, entrance) === 1);
                if(!nearby || random() >= 0.45) continue;
                called.set(character.id, steps);
                const callLines = character.captured ? initial.rescueDialogue : character.calls;
                const lines = callLines?.length ? callLines : [character.call || "Is someone there?"];
                const choices = lines.filter(line => line !== previousCalls.get(character.id));
                const text = (choices.length ? choices : lines)[roll(choices.length || lines.length)];
                previousCalls.set(character.id, text);
                events.push({ type: "call", character, text });
            }
            observe(player);
            if(world.exitCreated && initial.exit && sameCell(initial.exit, player) && world.party.length === world.characters.length && world.beholderFollowing) {
                world.completed = true;
                events.push({ type: "completed" });
            }
            return events;
        }

        function freeBombCell(position) {
            return isWalkable(position.x, position.y) &&
                !world.objects.some(object => sameCell(object, position)) &&
                ![...world.characters, world.beholder].some(character => !character.recruited && sameCell(character, position)) &&
                !world.bombs.some(bomb => sameCell(bomb, position));
        }

        function dropBomb(player, now) {
            if(world.hp <= 0 || world.completed || world.inventory.bombs < 1 || !Number.isFinite(now)) return null;
            const origin = { x: Math.floor(player.x) + 0.5, y: Math.floor(player.y) + 0.5 };
            const direction = Number.isFinite(player.dir) ? player.dir : -Math.PI / 2;
            const forward = { x: origin.x + Math.round(Math.cos(direction)), y: origin.y + Math.round(Math.sin(direction)) };
            const target = freeBombCell(forward) ? forward : freeBombCell(origin) ? origin : null;
            if(!target) return null;
            const bomb = {
                id: `dropped-bomb-${++sequence}`, kind: "dropped-bomb", label: "BOMB",
                ...target, height: initial.bomb?.height ?? 0.3, image: initial.bomb?.image || null,
                solid: false, phase: "lit", createdAt: now, explodedAt: null, frame: 0
            };
            world.inventory.bombs -= 1;
            world.bombs.push(bomb);
            return { type: "drop", bomb };
        }

        function update(now, player) {
            const events = [];
            if(!Number.isFinite(now)) return events;
            for(const door of world.objects.filter(isDoor)) advanceDoor(door, now);
            const fuseMs = Math.max(1, Number(initial.bomb?.fuseMs) || 2000);
            const explosionMs = Math.max(1, Number(initial.bomb?.explosionMs) || 600);
            const frameMs = Math.max(1, Number(initial.bomb?.litFrameMs) || 180);
            for(const bomb of world.bombs) {
                if(bomb.phase !== "lit") continue;
                bomb.frame = Math.floor(Math.max(0, now - bomb.createdAt) / frameMs) % 2;
                if(now < bomb.createdAt + fuseMs) continue;
                bomb.phase = "exploding";
                bomb.explodedAt = bomb.createdAt + fuseMs;
                bomb.frame = 0;
                events.push({ type: "explode", bomb });
                if(world.hp > 0 && !world.completed && sameCell(bomb, player)) {
                    world.hp = Math.max(0, world.hp - 1);
                    events.push({ type: "damage", amount: 1, hp: world.hp });
                    if(world.hp === 0) events.push({ type: "death", reason: "explosion" });
                }
                let opened = false, openedMonsterRoom = false;
                const wasContained = world.monsterContained;
                for(const wall of [...world.masonWalls]) {
                    if(distance(bomb, wall) > 1) continue;
                    world.masonWalls.splice(world.masonWalls.indexOf(wall), 1);
                    setTile(wall, ".");
                    destructionEffect({ x: wall.x + 0.5, y: wall.y + 0.5 }, now);
                    events.push({ type: "mason-wall-destroyed", wall });
                    if(wall.captiveId) events.push({ type: "opening", characterId: wall.captiveId, ...cell(wall) });
                    opened = true;
                }
                if(world.monster?.building && distance(bomb, world.monster.building.wall) <= 1) cancelMasonry(now, events);
                const doors = world.objects.filter(object => isDoor(object) && distance(bomb, object) <= 1);
                for(const door of doors) {
                    destroyDoor(door, bomb.explodedAt, "bomb", events);
                    opened = true;
                }
                if(!world.exitBreached && initial.exit && distance(bomb, initial.exit) <= 1) {
                    world.exitBreached = true;
                    setTile(initial.exit, ".");
                    restoreForceField();
                    events.push({ type: "exit-breached" });
                    opened = true;
                }
                for(const character of [...world.characters, world.beholder]) for(const entrance of character.entrances) {
                    if(distance(bomb, entrance) > 1 || tileAt(entrance.x, entrance.y) !== "#" || !setTile(entrance, ".")) continue;
                    opened = true;
                    openedMonsterRoom ||= character.id === world.monster?.characterId;
                    events.push({ type: "opening", ...cell(entrance), characterId: character.id });
                }
                if(opened) {
                    refreshContainment();
                    observe(player);
                    if(world.monsterAwake && (openedMonsterRoom || wasContained !== world.monsterContained)) {
                        if(!world.monster.travel) world.monster.nextStepAt = now + (Number(initial.monster?.stepMs) || 850);
                        events.push({ type: world.monsterContained ? "monster-contained" : "monster-loose" });
                    }
                }
                knockBackMonster(bomb, now, player, events);
            }
            for(let index = world.bombs.length - 1; index >= 0; index -= 1) {
                const bomb = world.bombs[index];
                if(bomb.phase === "exploding" && now >= bomb.explodedAt + explosionMs) world.bombs.splice(index, 1);
            }
            for(let index = world.effects.length - 1; index >= 0; index -= 1) {
                if(now >= world.effects[index].expiresAt) world.effects.splice(index, 1);
            }
            if(world.construction && now >= world.construction.finishesAt) {
                const build = world.construction;
                world.construction = null;
                const monsterOccupies = world.monster && (sameCell(world.monster, build) || (world.monster.travel && sameCell(world.monster.travel.to, build)));
                if(world.doorBuilderId && world.hp > 0 && !monsterOccupies) {
                    const door = { id: `${build.exit ? "magic-door" : "threshold"}-${++sequence}`, kind: build.exit ? "magic-door" : "threshold", label: "DOOR", x: build.x + 0.5, y: build.y + 0.5, normal: build.normal, height: 1, open: false, solid: true, hp: doorHits, image: build.exit ? initial.exit?.image : null,
                        frames: initial.door?.frames || [], frameMs: Math.max(1, Number(initial.door?.frameMs) || 100), frameIndex: 0, nextFrameAt: null };
                    world.objects.push(door);
                    if(build.exit) {
                        const field = world.objects.findIndex(object => object.kind === "force-field");
                        if(field >= 0) world.objects.splice(field, 1);
                        setTile(build, "."); world.exitCreated = true;
                    }
                    refreshContainment();
                    observe(player);
                    events.push({ type: build.exit ? "exit-created" : "threshold-built", threshold: door, trapped: world.monsterContained });
                } else {
                    world.inventory.wood++;
                    events.push({ type: "build-cancelled", text: "The doorway is no longer safe to finish. Your wood has been returned." });
                }
            }
            updateMonster(now, player, events);
            return events;
        }

        function destructionEffect(point, now) {
            world.effects.push({ id: `destruction-${++sequence}`, kind: "destruction", ...point,
                height: 1.3, centerHeight: 0.5, explosionScale: 1, phase: "exploding", explodedAt: now,
                expiresAt: now + (Number(initial.bomb?.explosionMs) || 600), solid: false });
        }

        function destroyDoor(door, now, cause, events) {
            world.objects.splice(world.objects.indexOf(door), 1);
            door.hp = 0;
            const exitDoor = door.kind === "magic-door";
            if(exitDoor) { world.exitCreated = false; restoreForceField(); }
            const event = { type: "door-destroyed", cause, door };
            if(cause === "bomb") {
                const template = initial.objects.find(object => object.kind === "door-supplies");
                // Exit wood falls into the hall, where the restored field cannot block it.
                event.wood = { id: `salvaged-wood-${++sequence}`, kind: "door-supplies", label: "WOOD", quantity: 1,
                    x: door.x, y: door.y + (exitDoor ? 1 : 0), height: 0.3, image: template?.image || null, solid: false };
                world.objects.push(event.wood);
            }
            // Keep the exit blast visible in front of its restored force field.
            destructionEffect({ x: door.x, y: door.y + (exitDoor ? 0.12 : 0) }, now);
            events.push(event);
        }

        function refreshFollowers() {
            const ids = [...(world.beholderFollowing ? ["beholder"] : []), ...world.party];
            const members = ids.map(id => id === "beholder" ? world.beholder : world.characters.find(entry => entry.id === id))
                .sort((left, right) => (right.joinedOrder || 0) - (left.joinedOrder || 0));
            const dx = -Math.round(Math.cos(partyAnchor.dir)), dy = -Math.round(Math.sin(partyAnchor.dir));
            let position = { x: partyAnchor.x, y: partyAnchor.y };
            const inDoorway = world.objects.some(object => isDoor(object) && sameCell(object, partyAnchor));
            world.followers.splice(0, world.followers.length, ...members.map(character => {
                const behind = { x: position.x + dx, y: position.y + dy };
                // The whole party travels through a threshold with the player.
                // Never leave a tail on the Vampire Mason's side, even when it is open.
                if(!inDoorway && isWalkable(behind.x, behind.y) && !world.objects.some(object => isDoor(object) && sameCell(object, behind))) position = behind;
                return { ...character, ...position, kind: "companion", solid: false };
            }));
        }

        function nextStep(from, to) {
            const start = cell(from);
            const target = cell(to);
            const key = point => `${point.x},${point.y}`;
            const queue = [{ ...start, first: null }];
            const seen = new Set([key(start)]);
            for(let index = 0; index < queue.length; index += 1) {
                const current = queue[index];
                if(current.x === target.x && current.y === target.y) return current.first || start;
                for(const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
                    const next = { x: current.x + dx, y: current.y + dy };
                    if(seen.has(key(next)) || !isWalkable(next.x, next.y) || world.objects.some(object => object.kind === "threshold" && sameCell(object, next))) continue;
                    seen.add(key(next));
                    queue.push({ ...next, first: current.first || next });
                }
            }
            return null;
        }

        function wallBuildMs() {
            return Math.max(1, (Number(initial.door?.buildMs) || 2000) * (Number(initial.monster?.wallBuildRatio) || 0.75));
        }

        function corridorAxis(point) {
            if(tileAt(point.x, point.y) === "#") return null;
            if(tileAt(point.x - 1, point.y) === "#" && tileAt(point.x + 1, point.y) === "#" &&
                tileAt(point.x, point.y - 1) !== "#" && tileAt(point.x, point.y + 1) !== "#") return "y";
            if(tileAt(point.x, point.y - 1) === "#" && tileAt(point.x, point.y + 1) === "#" &&
                tileAt(point.x - 1, point.y) !== "#" && tileAt(point.x + 1, point.y) !== "#") return "x";
            return null;
        }

        function canBuildWall(point, player) {
            return interiorCell(point) && tileAt(point.x, point.y) !== "#" && distance(point, world.spawn) > 1 &&
                !sameCell(point, player) && !sameCell(point, world.monster) &&
                !world.followers.some(follower => sameCell(point, follower)) &&
                !world.objects.some(object => sameCell(point, object)) &&
                ![...world.characters, world.beholder].some(character => !character.recruited && sameCell(point, character)) &&
                !world.bombs.some(bomb => sameCell(point, bomb)) &&
                (!world.construction || !sameCell(point, world.construction));
        }

        function wallAhead(point, player) {
            const dx = point.x - Math.floor(player.x), dy = point.y - Math.floor(player.y);
            return dx * playerHeading.x + dy * playerHeading.y >= 2 && dx * playerHeading.y - dy * playerHeading.x === 0;
        }

        function planCutoff(now, player) {
            const monster = world.monster, choices = [];
            const limit = Number(initial.monster?.cutoffLookahead) || 12;
            for(let lead = 1; lead <= limit; lead++) {
                const wall = { x: Math.floor(player.x) + playerHeading.x * lead, y: Math.floor(player.y) + playerHeading.y * lead };
                if(tileAt(wall.x, wall.y) === "#") break;
                if(lead < 3 || !corridorAxis(wall) || !canBuildWall(wall, player) || distance(monster, wall) >= lead) continue;
                for(const side of [-1, 1]) {
                    const stand = { x: wall.x + playerHeading.x * side, y: wall.y + playerHeading.y * side };
                    if(!teleportLanding(stand, player) && !sameCell(stand, monster)) continue;
                    const route = pursuitStep(monster, stand, now);
                    if(!route) continue;
                    const estimate = route.cost * movementDelay(now, false) + wallBuildMs();
                    // Attempt an interception only when already well placed ahead
                    // or on a nearby side passage; otherwise keep pursuing.
                    if(estimate > lead * 500) continue;
                    choices.push({ wall, stand, expiresAt: now + 8000, score: estimate - lead * 250 });
                }
            }
            return choices.sort((a, b) => a.score - b.score)[0] || null;
        }

        function beginMasonry(wall, now, events, captiveId = null) {
            const monster = world.monster;
            monster.building = { wall: { ...cell(wall), captiveId }, startedAt: now, finishesAt: now + wallBuildMs() };
            monster.cutoff = null;
            monster.travel = null;
            monster.straightRun = 0;
            monster.direction = null;
            monster.nextStepAt = monster.building.finishesAt;
            monster.nextWallAt = monster.building.finishesAt + (Number(initial.monster?.wallCooldownMs) || 6000);
            events.push({ type: "mason-build-started", wall: monster.building.wall });
        }

        function cancelMasonry(now, events) {
            const monster = world.monster;
            if(!monster) return;
            if(monster.building) events.push({ type: "mason-build-stopped", wall: monster.building.wall });
            monster.building = null;
            monster.cutoff = null;
            monster.prison = null;
            monster.nextWallAt = now + (Number(initial.monster?.wallCooldownMs) || 6000);
        }

        function buildPrison(now, player, events) {
            const monster = world.monster, prison = monster.prison;
            if(!prison) return false;
            const captive = prison.captiveId === "beholder" ? world.beholder : world.characters.find(character => character.id === prison.captiveId);
            if(captive?.captured) while(prison.walls.length) {
                const wall = prison.walls.shift();
                if(!canBuildWall(wall, player)) continue;
                beginMasonry(wall, now, events, prison.captiveId);
                return true;
            }
            monster.prison = null;
            return false;
        }

        function updateMonster(now, player, events) {
            const monster = world.monster;
            if(!monster || !world.monsterAwake || world.hp <= 0 || world.completed) return;
            const minute = Math.floor(chaseElapsed(now) / (Number(initial.monster?.speedupEveryMs) || 60000));
            if(minute > (monster.speedMinute || 0)) {
                monster.speedMinute = minute;
                events.push({ type: "monster-faster", reason: "time" });
            }
            if(monster.teleport) {
                const jump = monster.teleport;
                if(now < jump.arrivesAt) return;
                monster.teleport = null;
                // Recheck after the windup: the party may have moved or built a door.
                if(teleportLanding(jump.to, player)) {
                    monster.x = jump.to.x; monster.y = jump.to.y;
                    teleportEffect(jump.to, now);
                    refreshContainment();
                    events.push({ type: "monster-teleported", from: jump.from, to: jump.to });
                }
                monster.nextStepAt = now + (Number(initial.monster?.teleportRecoveryMs) || 500);
                return;
            }
            if(monster.travel) {
                const travel = monster.travel;
                const amount = now >= travel.start + travel.duration ? 1 : Math.max(0, (now - travel.start) / travel.duration);
                monster.x = travel.from.x + (travel.to.x - travel.from.x) * amount;
                monster.y = travel.from.y + (travel.to.y - travel.from.y) * amount;
                if(!travel.knockback && now >= (monster.stunnedUntil || 0) && monsterContact(now, player, events)) return;
                if(amount < 1) return;
                monster.travel = null;
                if(travel.knockback) refreshContainment();
            }
            if(now < (monster.stunnedUntil || 0)) return;
            if(monster.building) {
                const build = monster.building;
                const captive = build.wall.captiveId === "beholder" ? world.beholder : world.characters.find(character => character.id === build.wall.captiveId);
                if(build.wall.captiveId && !captive?.captured) cancelMasonry(now, events);
                else if(now < build.finishesAt) return;
                else {
                    monster.building = null;
                    if(canBuildWall(build.wall, player)) {
                        setTile(build.wall, "#");
                        world.masonWalls.push(build.wall);
                        refreshContainment();
                        observe(player);
                        events.push({ type: "mason-wall-built", wall: build.wall });
                    } else events.push({ type: "mason-build-stopped", wall: build.wall });
                    monster.nextStepAt = now;
                }
            }
            if(buildPrison(now, player, events)) return;
            if(now < monster.nextStepAt) return;
            const intent = (id, text) => {
                if(monster.intent === id) return;
                monster.intent = id;
                events.push({ type: "monster-intent", intent: id, text });
            };
            monster.nextStepAt = now + movementDelay(now, false);
            if(monsterContact(now, player, events)) return;
            if(monster.cutoff && (now > monster.cutoff.expiresAt || !wallAhead(monster.cutoff.wall, player) || !canBuildWall(monster.cutoff.wall, player))) monster.cutoff = null;
            if(!monster.cutoff && now >= (monster.nextWallAt || 0)) {
                monster.nextWallAt = now + (Number(initial.monster?.wallCooldownMs) || 6000);
                monster.cutoff = planCutoff(now, player);
                if(monster.cutoff) intent("cutoff", "The Vampire Mason is cutting you off!");
            }
            if(monster.cutoff && sameCell(monster, monster.cutoff.stand)) { beginMasonry(monster.cutoff.wall, now, events); return; }
            let goal = monster.cutoff?.stand || player;
            let next = pursuitStep(monster, goal, now);
            if(!next && monster.cutoff) { monster.cutoff = null; goal = player; next = pursuitStep(monster, goal, now); }
            if(beginTeleport(next?.path || [], now, player, events, goal)) return;
            if(!next) { monster.straightRun = 0; monster.direction = null; intent("trapped", "The Vampire Mason is trapped"); return; }
            const door = world.objects.find(object => isDoor(object) && sameCell(object, next));
            if(door) {
                monster.straightRun = 0;
                monster.direction = null;
                intent("door", "The Vampire Mason is breaking a door");
                door.hp = Math.max(0, (door.hp ?? doorHits) - attackDamage(now));
                monster.nextStepAt = now + attackDelay(now);
                events.push({ type: "door-attacked", door, remaining: door.hp });
                if(door.hp === 0) {
                    destroyDoor(door, now, "vampire", events);
                    refreshContainment();
                    observe(player);
                }
                return;
            }
            if(!monster.cutoff) {
                if(next.detour) intent("detour", "The Vampire Mason is finding another way");
                else intent("chase", "The Vampire Mason is following you");
            }
            const dx = next.x - Math.floor(monster.x), dy = next.y - Math.floor(monster.y);
            const direction = `${dx},${dy}`;
            const corridor = tileAt(next.x + dy, next.y + dx) === "#" && tileAt(next.x - dy, next.y - dx) === "#";
            monster.straightRun = corridor ? (monster.direction === direction ? (monster.straightRun || 0) + 1 : 1) : 0;
            monster.direction = direction;
            const duration = movementDelay(now, monster.straightRun >= (Number(initial.monster?.straightSteps) || 3));
            monster.travel = { from: { x: monster.x, y: monster.y }, to: { x: next.x + 0.5, y: next.y + 0.5 }, start: now, duration };
            monster.nextStepAt = now + duration;
            events.push({ type: "monster-move", x: monster.travel.to.x, y: monster.travel.to.y });
        }

        function knockBackMonster(bomb, now, player, events) {
            const monster = world.monster;
            if(!monster || !world.monsterAwake || world.completed || distance(bomb, monster) > 1) return;
            let dx = monster.x - bomb.x, dy = monster.y - bomb.y;
            if(Math.hypot(dx, dy) < 0.05) { dx = monster.x - player.x; dy = monster.y - player.y; }
            if(Math.hypot(dx, dy) < 0.05) { dx = -Math.round(Math.cos(player.dir || 0)); dy = -Math.round(Math.sin(player.dir || 0)); }
            const origin = cell(monster);
            const vacant = point => isWalkable(point.x, point.y) &&
                !world.objects.some(object => isDoor(object) && sameCell(object, point)) &&
                (!world.construction || !sameCell(world.construction, point)) &&
                !sameCell(player, point) && !world.followers.some(follower => sameCell(follower, point));
            const targets = [[0, -1], [1, 0], [0, 1], [-1, 0]]
                .map(([x, y]) => ({ x: origin.x + x + 0.5, y: origin.y + y + 0.5, dx: x, dy: y, force: x * dx + y * dy }))
                .filter(point => point.force > 0 && vacant(point))
                .sort((a, b) => b.force - a.force);
            const direction = targets[0];
            let target = null, spaces = 0;
            if(direction) for(let step = 1; step <= (Number(initial.monster?.knockbackDistance) || 3); step++) {
                const point = { x: origin.x + direction.dx * step + 0.5, y: origin.y + direction.dy * step + 0.5 };
                if(!vacant(point)) break;
                target = point; spaces = step;
            }
            cancelMasonry(now, events);
            monster.travel = target ? { from: { x: monster.x, y: monster.y }, to: target, start: now, duration: 180, knockback: true } : null;
            monster.teleport = null;
            monster.stunnedUntil = now + (Number(initial.monster?.stunMs) || 2000);
            monster.nextStepAt = monster.stunnedUntil;
            monster.nextTeleportAt = now + (Number(initial.monster?.teleportCooldownMs) || 18000);
            monster.straightRun = 0;
            monster.direction = null;
            events.push({ type: "monster-knockback", x: target?.x ?? monster.x, y: target?.y ?? monster.y, spaces, stunnedUntil: monster.stunnedUntil });
        }

        function monsterContact(now, player, events) {
            const monster = world.monster;
            const touching = point => Math.hypot(monster.x - point.x, monster.y - point.y) <= 0.45;
            const companion = world.followers.at(-1);
            if(companion && touching(companion)) {
                events.push(captureCompanion(now, player), { type: "monster-faster", reason: "capture" });
                buildPrison(now, player, events);
                return true;
            }
            if(touching(player)) {
                world.hp = 0;
                monster.travel = null;
                events.push({ type: "death", reason: "eaten" });
                return true;
            }
            return false;
        }

        function chaseElapsed(now) {
            return Math.max(0, now - (world.monster.chaseStartedAt ?? now));
        }

        function chaseRamp(now) {
            return Math.min(1, chaseElapsed(now) / Math.max(1, Number(initial.monster?.chaseRampMs) || 90000));
        }

        function attackDelay(now) {
            const start = Number(initial.monster?.attackMs) || 1200;
            const end = Math.min(start, Number(initial.monster?.minAttackMs) || 400);
            return start + (end - start) * chaseRamp(now);
        }

        function attackDamage(now) {
            return chaseElapsed(now) >= (Number(initial.monster?.strongAfterMs) || 45000) ? Math.max(1, Number(initial.monster?.attackDamage) || 2) : 1;
        }

        function interiorCell(point) {
            return point.y > 0 && point.y < world.map.length - 1 && point.x > 0 && point.x < world.map[point.y].length - 1 &&
                (!initial.exit || !sameCell(point, initial.exit));
        }

        function teleportLanding(point, player) {
            return interiorCell(cell(point)) && isWalkable(point.x, point.y) &&
                !world.objects.some(object => isDoor(object) && sameCell(object, point)) &&
                (!world.construction || !sameCell(world.construction, point)) &&
                !sameCell(point, player) && !world.followers.some(follower => sameCell(follower, point));
        }

        function teleportEffect(point, now) {
            const settings = initial.monster || {};
            world.effects.push({ id: `teleport-${++sequence}`, kind: "teleport-effect", ...point,
                height: 0.9, centerHeight: 0.5, tint: "magenta", frames: settings.teleportFrames || [], frameMs: settings.teleportFrameMs || 100,
                createdAt: now, expiresAt: now + (Number(settings.teleportWindupMs) || 450), solid: false });
        }

        function beginTeleport(path, now, player, events, goal = player) {
            const settings = initial.monster || {}, monster = world.monster;
            if(chaseElapsed(now) < (Number(settings.teleportAfterMs) || 0) || now < (monster.nextTeleportAt || 0)) return false;
            const limit = Math.max(1, Math.floor(Number(settings.teleportDistance) || 3));
            let destination = path.slice(0, limit).reverse().find(point => distance(monster, point) >= 2 && teleportLanding(point, player));
            // Teleporting may cross an interior wall, but no wall is ever removed
            // from the chase route. Only a clear landing with a route onward counts.
            if(!destination) {
                const jumps = [];
                for(const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for(let step = 2; step <= limit; step++) {
                    const point = { x: Math.floor(monster.x) + dx * step, y: Math.floor(monster.y) + dy * step };
                    if(!teleportLanding(point, player) || distance(point, goal) >= distance(monster, goal)) continue;
                    const route = pursuitStep(point, goal, now);
                    if(route) jumps.push({ ...point, cost: route.cost });
                }
                destination = jumps.sort((a, b) => a.cost - b.cost)[0];
            }
            if(!destination) return false;
            const from = { x: monster.x, y: monster.y }, to = { x: destination.x + 0.5, y: destination.y + 0.5 };
            monster.teleport = { from, to, startedAt: now, arrivesAt: now + (Number(settings.teleportWindupMs) || 450) };
            monster.nextTeleportAt = monster.teleport.arrivesAt + (Number(settings.teleportCooldownMs) || 18000);
            monster.straightRun = 0; monster.direction = null;
            teleportEffect(from, now);
            events.push({ type: "monster-teleport", from, to });
            return true;
        }

        function movementDelay(now, straight) {
            const settings = initial.monster || {};
            if(now < (world.monster.revealUntil || 0) && world.monster.roomCells.some(point => sameCell(point, world.monster))) {
                return Number(settings.revealStepMs) || 1600;
            }
            const level = Math.floor(chaseElapsed(now) / (Number(settings.speedupEveryMs) || 60000)) + (world.monster.captureBoost || 0);
            const base = Number(settings.stepMs) || 1000;
            const minimum = Math.min(base, Number(settings.minStepMs) || 300);
            const factor = Math.max(0.1, Math.min(0.95, Number(settings.speedupFactor) || 0.7));
            const straightBoost = straight ? Math.max(0, Math.min(0.25, Number(settings.straightBoost) || 0)) : 0;
            return (minimum + (base - minimum) * factor ** level) / (1 + straightBoost);
        }

        function pursuitStep(from, to, now) {
            const start = cell(from), target = cell(to);
            const queue = [{ ...start, first: null, cost: 0 }];
            const costs = new Map([[`${start.x},${start.y}`, 0]]);
            const previous = new Map();
            const attackCost = attackDelay(now) / movementDelay(now, false);
            const damage = attackDamage(now);
            while(queue.length) {
                queue.sort((a, b) => a.cost - b.cost);
                const current = queue.shift();
                if(current.cost !== costs.get(`${current.x},${current.y}`)) continue;
                if(sameCell(current, target)) {
                    const path = [];
                    for(let point = current; point && !sameCell(point, start); point = previous.get(`${point.x},${point.y}`)) path.unshift({ x: point.x, y: point.y });
                    return { ...(current.first || start), detour: current.cost > distance(start, target), path, cost: current.cost };
                }
                for(const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
                    const point = { x: current.x + dx, y: current.y + dy };
                    if(tileAt(point.x, point.y) === "#") continue;
                    if(world.objects.some(object => object.solid && !isDoor(object) && sameCell(object, point))) continue;
                    if([...world.characters, world.beholder].some(character => !character.recruited && character.solid && sameCell(character, point))) continue;
                    const door = world.objects.find(object => isDoor(object) && sameCell(object, point));
                    const key = `${point.x},${point.y}`;
                    const health = door ? (door.hp ?? doorHits) : 0;
                    const cost = current.cost + 1 + Math.ceil(health / damage) * attackCost;
                    if(cost >= (costs.get(key) ?? Infinity)) continue;
                    costs.set(key, cost);
                    previous.set(key, current);
                    queue.push({ ...point, cost, first: current.first || point });
                }
            }
            return null;
        }

        function captureDestination(player) {
            const queue = [{ ...cell(player), steps: 0 }], seen = new Set();
            const candidates = [], prisons = [];
            const vacant = point => isWalkable(point.x, point.y) &&
                !world.objects.some(object => sameCell(object, point)) &&
                !world.bombs.some(bomb => sameCell(bomb, point)) &&
                !world.followers.some(follower => distance(follower, point) < 2) && distance(player, point) >= 3;
            for(let index = 0; index < queue.length; index++) {
                const point = queue[index], key = `${point.x},${point.y}`;
                if(seen.has(key)) continue;
                seen.add(key);
                const neighbors = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => ({ x: point.x + dx, y: point.y + dy }));
                const escape = neighbors.filter(vacant).sort((a, b) => distance(a, player) - distance(b, player))[0];
                if(vacant(point) && distance(point, world.spawn) >= 2 && escape) candidates.push({ point, escape });
                const axis = corridorAxis(point);
                if(vacant(point) && axis && point.x !== (initial.layout?.corridorX ?? Math.floor(world.spawn.x))) {
                    const direction = axis === "x" ? { x: 1, y: 0 } : { x: 0, y: 1 };
                    const walls = [-1, 1].map(side => ({ x: point.x + direction.x * side, y: point.y + direction.y * side }));
                    if(walls.every(wall => canBuildWall(wall, player) && corridorAxis(wall) === axis)) {
                        const stands = [-1, 1].map(side => ({ x: point.x + direction.x * side * 2, y: point.y + direction.y * side * 2 })).filter(vacant);
                        stands.sort((a, b) => distance(a, player) - distance(b, player));
                        if(stands.length) prisons.push({ point, escape: stands[0], walls: walls.sort((a, b) => distance(b, stands[0]) - distance(a, stands[0])) });
                    }
                }
                for(const next of neighbors) {
                    if(tileAt(next.x, next.y) === "#" || world.objects.some(object => object.solid && !isDoor(object) && sameCell(object, next))) continue;
                    if([...world.characters, world.beholder].some(character => !character.recruited && character.solid && sameCell(character, next))) continue;
                    if(!seen.has(`${next.x},${next.y}`)) queue.push({ ...next, steps: point.steps + 1 });
                }
            }
            const destinations = prisons.length ? prisons : candidates;
            const far = Math.min(12, Math.max(0, ...destinations.map(({ point }) => point.steps)));
            const chosen = destinations.filter(({ point }) => point.steps >= far)
                .sort((a, b) => distance(a.point, world.spawn) - distance(b.point, world.spawn) || b.point.steps - a.point.steps)[0];
            if(!chosen) return null;
            return { companion: { x: chosen.point.x + 0.5, y: chosen.point.y + 0.5 }, monster: { x: chosen.escape.x + 0.5, y: chosen.escape.y + 0.5 }, walls: chosen.walls || [] };
        }

        function captureCompanion(now, player) {
            const monster = world.monster;
            const id = world.followers[roll(world.followers.length)]?.id;
            if(!id) {
                world.hp = 0;
                return { type: "death", reason: "eaten" };
            }
            const character = id === "beholder" ? world.beholder : world.characters.find(entry => entry.id === id);
            const destination = captureDestination(player);
            const knewMap = world.mapRevealed;
            const couldBuild = Boolean(world.doorBuilderId);
            if(id === "beholder") world.beholderFollowing = false;
            else world.party.splice(world.party.indexOf(id), 1);
            character.recruited = false;
            character.captured = true;
            Object.assign(character, destination?.companion || { x: monster.x, y: monster.y });
            world.doorBuilderId = world.characters.find(entry => entry.recruited && entry.skills?.includes("door-making"))?.id || null;
            world.mapRevealed = world.characters.some(entry => entry.recruited && entry.skills?.includes("map-making"));
            const lostSkills = [];
            if(knewMap && !world.mapRevealed) lostSkills.push("map-making");
            if(couldBuild && !world.doorBuilderId) lostSkills.push("door-making");
            called.delete(id);
            if(world.exitCreated) {
                world.exitCreated = false;
                const doorIndex = world.objects.findIndex(object => object.kind === "magic-door");
                if(doorIndex >= 0) world.objects.splice(doorIndex, 1);
                restoreForceField();
                world.inventory.wood += 1;
            }
            if(destination) Object.assign(monster, destination.monster);
            monster.travel = null;
            monster.teleport = null;
            monster.building = null;
            monster.cutoff = null;
            monster.prison = destination?.walls.length ? { captiveId: id, walls: destination.walls } : null;
            monster.captureBoost = (monster.captureBoost || 0) + 1;
            monster.nextTeleportAt = now + (Number(initial.monster?.teleportCooldownMs) || 18000);
            monster.nextWallAt = now + (Number(initial.monster?.wallCooldownMs) || 6000);
            monster.revealUntil = 0;
            monster.straightRun = 0;
            monster.direction = null;
            monster.nextStepAt = now + (Number(initial.monster?.captureCooldownMs) || 3000);
            refreshContainment();
            refreshFollowers();
            return { type: "capture", character, party: [...world.party], lostSkills,
                text: monster.prison ? `The Vampire Mason carried ${character.label || "your companion"} into a side passage. Break the brick walls to rescue them!` : `The Vampire Mason carried ${character.label || "your companion"} toward the entrance. Find them again.` };
        }

        function recruit(id, now = 0) {
            if(world.hp <= 0 || world.completed) return null;
            const character = id === "beholder" ? world.beholder : world.characters.find(entry => entry.id === id);
            if(!character || character.recruited) return null;
            character.recruited = true;
            character.captured = false;
            character.joinedOrder = ++joinSequence;
            if(id === "beholder") world.beholderFollowing = true;
            else world.party.push(id);
            refreshFollowers();
            if(character.skills?.includes("door-making")) world.doorBuilderId = id;
            if(character.skills?.includes("map-making")) world.mapRevealed = true;
            const monsterAppeared = Boolean(world.monster && !world.monsterAwake && world.party.length === world.characters.length);
            if(monsterAppeared) {
                const spawn = character.reveal || { x: world.monster.spawnX, y: world.monster.spawnY };
                const revealRoomMs = Number(initial.monster?.revealRoomMs) || 10000;
                Object.assign(world.monster, { ...spawn, spawnX: spawn.x, spawnY: spawn.y, characterId: character.id, entrance: { ...character.entrance }, outside: { ...character.trigger }, roomCells: clone(character.roomCells || []), intent: "appeared", chaseStartedAt: now + revealRoomMs, revealUntil: now + revealRoomMs, straightRun: 0, direction: null, nextStepAt: now + (Number(initial.monster?.revealDelayMs) || 2200) });
                world.monsterEntrance = world.monster.entrance;
                world.monsterAwake = true;
                refreshContainment();
            }
            return { type: "recruit", character, monsterAppeared };
        }

        function blocked(reason, text) { return { type: "blocked", reason, text }; }

        function refreshContainment() {
            if(!world.monster || !world.monsterAwake) { world.monsterContained = true; world.monsterLoose = false; return; }
            const safeHallway = { x: initial.exit.x, y: initial.exit.y + 1 };
            world.monsterContained = !nextStep(world.monster, safeHallway);
            world.monsterLoose = !world.monsterContained;
        }

        function facingCell(player) {
            return { x: Math.floor(player.x) + Math.round(Math.cos(player.dir)), y: Math.floor(player.y) + Math.round(Math.sin(player.dir)) };
        }

        function isDoor(object) { return object.kind === "threshold" || object.kind === "magic-door"; }
        function doorAhead(player) { return world.objects.find(object => isDoor(object) && sameCell(object, facingCell(player))) || null; }
        function advanceDoor(door, now) {
            if(!door.frames?.length || door.nextFrameAt == null || now < door.nextFrameAt) return;
            const target = door.open ? door.frames.length - 1 : 0;
            const steps = 1 + Math.floor((now - door.nextFrameAt) / door.frameMs);
            door.frameIndex += Math.sign(target - door.frameIndex) * Math.min(steps, Math.abs(target - door.frameIndex));
            door.nextFrameAt = door.frameIndex === target ? null : door.nextFrameAt + steps * door.frameMs;
        }
        function toggleDoor(player, now = 0) {
            if(world.hp <= 0 || world.completed) return null;
            const door = doorAhead(player);
            if(!door) return null;
            if(door.open && world.characters.some(character => !character.recruited && sameCell(character, door))) return blocked("occupied", "Someone is standing in the doorway.");
            advanceDoor(door, now);
            if(door.frames?.length) {
                door.frameIndex ??= door.open ? door.frames.length - 1 : 0;
                door.nextFrameAt = now + door.frameMs;
            }
            door.open = !door.open;
            door.solid = !door.open;
            Object.assign(partyAnchor, player);
            refreshFollowers();
            refreshContainment();
            observe(player);
            return { type: door.open ? "door-opened" : "door-closed", door };
        }

        function beginBuild(point, now, exit = false, normal = "y") {
            world.inventory.wood--;
            world.construction = { ...cell(point), exit, normal, startedAt: now, finishesAt: now + (Number(initial.door?.buildMs) || 3500) };
            return { type: "build-started", construction: world.construction };
        }

        function buildThreshold(player, now = 0) {
            if(world.hp <= 0 || world.completed) return null;
            if(world.construction) return blocked("building", "The door-maker is still building.");
            if(initial.exit && sameCell(facingCell(player), initial.exit)) return attemptExit(now, player);
            if(!world.doorBuilderId) return blocked("door-making", "It's just some wood.");
            if(world.inventory.wood < 1) return blocked("no-supplies", "Not enough wood.");
            const target = facingCell(player);
            if(!isWalkable(target.x, target.y) || world.objects.some(object => sameCell(object, target))) return blocked("placement", "You can't make a door here!");
            return beginBuild(target, now, false, Math.abs(Math.cos(player.dir)) > 0.5 ? "x" : "y");
        }

        function restoreForceField() {
            if(!initial.exit || !world.exitBreached || world.objects.some(object => object.kind === "force-field")) return;
            world.objects.push({ id: "exit-force-field", kind: "force-field", label: "FORCE FIELD", x: initial.exit.x + 0.5, y: initial.exit.y + 0.5, height: 1, solid: true, image: initial.exit.forceFieldImage || null,
                frames: initial.exit.forceFieldFrames || [], frameMs: initial.exit.forceFieldFrameMs || 180 });
        }

        function attemptExit(now = 0, player = partyAnchor) {
            if(world.hp <= 0 || world.completed || world.exitCreated) return null;
            if(world.construction) return blocked("building", "The door-maker is still building.");
            if(!initial.exit || !world.exitBreached) return blocked("sealed-exit", "Blast the marked wall at the end of the hall.");
            if(!world.characters.length || world.party.length !== world.characters.length) return blocked("companions", "A force prevents me from making a door here.");
            if(!world.beholderFollowing) return blocked("beholder", "A force prevents me from making a door here.");
            if(!world.doorBuilderId) return blocked("door-making", "The door-maker must be with you to create the exit.");
            if(world.inventory.wood < 1) return blocked("no-supplies", "Not enough wood.");
            if(!sameCell(facingCell(player), initial.exit)) return blocked("exit-position", "You can't make a door here!");
            return beginBuild(initial.exit, now, true);
        }

        return reset();
    }

    root.DoorlessWorld = { create };
})(typeof window !== "undefined" ? window : globalThis);
