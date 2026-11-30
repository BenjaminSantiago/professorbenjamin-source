import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { installInstantDungeonUI } from './helpers/instant-dungeon-ui.mjs';

const dungeon = path.resolve("private/dungeons/doorless-dungeon");

// DOM/canvas doubles exercise the actual browser controller and world together.
// They deliberately do not claim browser layout, raster fidelity, or audio QA.
function harness() {
    const ids = new Map();
    let document;
    let nextFrame;
    let now = 0;
    const sounds = [];
    class Events {
        listeners = new Map();
        addEventListener(type, callback) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(callback);
        }
        emit(type, fields = {}) {
            const event = { type, target: this, defaultPrevented: false,
                preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...fields };
            for (const callback of this.listeners.get(type) || []) callback(event);
            return event;
        }
    }
    class Element extends Events {
        constructor(tag = "div", id = "") {
            super();
            this.tagName = tag.toUpperCase();
            this.id = id;
            this.children = [];
            this.dataset = {};
            this.attributes = new Map();
            this.hidden = false;
            this.disabled = false;
            this.open = false;
            this.style = { setProperty: (key, value) => this.attributes.set(key, value) };
            const classes = new Set();
            this.classList = {
                add: (...names) => names.forEach(name => classes.add(name)),
                remove: (...names) => names.forEach(name => classes.delete(name)),
                contains: name => classes.has(name),
                toggle: (name, force) => { if (force ?? !classes.has(name)) classes.add(name); else classes.delete(name); }
            };
            this.width = 760;
            this.height = 480;
            if (id) ids.set(id, this);
        }
        append(...children) { for (const child of children) { child.remove(); child.parentElement = this; this.children.push(child); } }
        remove() { if(this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this); this.parentElement = null; }
        replaceChildren(...children) { this.children = []; this.append(...children); }
        contains(element) { return element === this || this.children.some(child => child.contains(element)); }
        setAttribute(key, value) { this.attributes.set(key, String(value)); }
        getAttribute(key) { return this.attributes.get(key); }
        removeAttribute(key) { this.attributes.delete(key); }
        toggleAttribute(key, value) { if(value) this.setAttribute(key, ""); else this.removeAttribute(key); }
        focus() { if (document.activeElement === this) return; document.activeElement = this; this.emit("focus"); }
        click() { if (!this.disabled) this.emit("click"); }
        showModal() { this.open = true; }
        close() { this.open = false; }
        querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
        querySelectorAll(selector) {
            const matches = element => selector.startsWith(".") ? element.className === selector.slice(1) : element.tagName === selector.toUpperCase();
            return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
        }
        set innerHTML(value) {
            if (!value.includes("dungeon-map-body")) return;
            const button = new Element("button");
            const body = new Element("div");
            body.className = "dungeon-map-body";
            body.append(new Element("canvas"), new Element("p"));
            this.replaceChildren(button, body);
        }
        getContext() {
            if (this.context) return this.context;
            let pixels;
            this.context = {
                createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
                putImageData: image => { pixels = image; },
                getImageData: () => ({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
                drawImage: source => { if (source.getContext && source.getContext().snapshot()) pixels = source.getContext().snapshot(); },
                snapshot: () => pixels,
                clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}, save() {}, restore() {},
                beginPath() {}, rect() {}, clip() {}, arc() {}, fill() {}, translate() {}, rotate() {}, scale() {},
                moveTo() {}, lineTo() {}, closePath() {}
            };
            return this.context;
        }
    }
    document = new Events();
    document.documentElement = new Element("html");
    document.body = new Element("body");
    document.activeElement = document.body;
    document.hasFocus = () => true;
    document.createElement = tag => new Element(tag);
    document.getElementById = id => ids.get(id);
    const markup = fs.readFileSync(path.join(dungeon, "index.html"), "utf8");
    for (const match of markup.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)) {
        const element = new Element(match[1], match[2]);
        element.hidden = /\bhidden\b/.test(match[0]);
    }
    const element = id => ids.get(id);
    const game = element("game");
    document.body.append(game);
    for (const [id, item] of ids) {
        if (id === "game") continue;
        const parent = id.startsWith("dialogue") && id !== "dialogue" ? element("dialogue") :
            ["partyTitle", "partyMembers", "partyEmpty", "partyClose"].includes(id) ? element("partyDialog") : game;
        parent.append(item);
    }
    element("dialogueActions").append(element("dialogueContinue"));
    for (const action of ["left", "right", "forward", "backward"]) {
        const button = new Element("button");
        button.dataset.action = action;
        element("movementControls").append(button);
    }
    const window = new Events();
    window.window = window;
    window.parent = window;
    window.location = { origin: "http://doorless.test" };
    window.matchMedia = () => ({ matches: true });
    window.DungeonAudio = Object.fromEntries(["unlock", "stop", "step", "drop", "explode", "call", "event", "sync", "doorAttack"].map(name => [name, text => sounds.push([name, text])]));
    const seededMath = Object.create(Math);
    seededMath.random = () => 0.25;
    const context = vm.createContext({ window, document, location: window.location, parent: window,
        Math: seededMath, Uint8Array, Uint8ClampedArray, Float32Array,
        requestAnimationFrame: callback => { nextFrame = callback; },
        setTimeout: () => 1, clearTimeout() {},
        getComputedStyle: () => ({ getPropertyValue: name => document.documentElement.attributes.get(name) || "" }),
        Image: class { complete = false; naturalWidth = 0; }, console
    });
    vm.runInContext(fs.readFileSync(path.resolve("private/dungeons/shared/runtime.js"), "utf8"), context, { filename: "shared/runtime.js" });
    installInstantDungeonUI(context);
    const standards = window.DungeonStandards;
    window.DungeonStandards = { ...standards, speech: { ...standards.speech,
        say: (text, speaker) => { sounds.push(["speech", text, speaker]); return standards.speech.say(text, speaker); }
    } };
    for (const file of ["scene.js", "world.js", "renderer.js", "companions.js"]) {
        vm.runInContext(fs.readFileSync(path.join(dungeon, "src", file), "utf8"), context, { filename: file });
    }
    // Render two actual frames; bulk input simulation reuses the same renderer
    // interface without spending several minutes re-dithering idle test frames.
    const originalCreate = window.createDoorlessRenderer;
    let renderCalls = 0;
    let actualFrames = 0;
    let forceRender = false;
    window.createDoorlessRenderer = (...args) => {
        const renderer = originalCreate(...args);
        return { ...renderer, render: (...values) => {
            renderCalls++;
            if (actualFrames === 0 || forceRender) { renderer.render(...values); actualFrames++; forceRender = false; }
        } };
    };
    const app = fs.readFileSync(path.join(dungeon, "src/app.js"), "utf8")
        .replace("    prepareImages();", "    prepareImages();\n    window.__test = { state, world, companions, completeDungeon, statuses, handleEvents };");
    vm.runInContext(app, context, { filename: "app.js" });
    const key = (key, type = "keydown", repeat = false) => window.emit(type, { key, code: "", repeat });
    const press = value => { key(value); key(value, "keyup"); };
    const advance = milliseconds => {
        for (let elapsed = 0; elapsed < milliseconds; elapsed += 50) { now += 50; const callback = nextFrame; nextFrame = null; callback(now); }
    };
    const message = state => window.emit("message", { origin: window.location.origin, source: window, data: { type: "professorbenjamin:dungeon-state", state } });
    return { element, game, window, document, sounds, key, press, advance, message,
        statuses: window.__test.statuses, handleEvents: window.__test.handleEvents, statusTexts: () => element("statusQueue").querySelectorAll("p").map(item => item.textContent),
        state: window.__test.state, world: window.__test.world, companions: window.__test.companions, completeDungeon: window.__test.completeDungeon,
        setFetch: callback => { context.fetch = callback; },
        renderAgain: () => { forceRender = true; window.__test.state.dirty = true; },
        rendering: () => ({ renderCalls, actualFrames }) };
}

test("Doorless browser controller integrates inputs, world, renderer, dialogue, map and access", () => {
    const h = harness();
    const { state, world, element, press, key, advance } = h;
    const beholder = h.companions.decorateBeholder(world.beholder, 0);
    assert.equal(beholder.image, "shared/parts/IGOE__idle__00.png");
    assert.equal(h.companions.decorateBeholder(world.beholder, 480).image, "shared/parts/IGOE__idle__01.png");
    h.window.DungeonStandards.speech.activeSpeaker = "beholder";
    assert.equal(h.companions.decorateBeholder(world.beholder, 180).image, "shared/parts/IGOE__talk__01.png");
    assert.equal(h.companions.decorateBeholder(world.beholder, 360).image, "shared/parts/IGOE__talk__02.png");
    h.window.DungeonStandards.speech.activeSpeaker = null;
    assert.equal(element("dialogue").open, false);
    assert.deepEqual(h.statusTexts(), ["WASD / ARROW KEYS TO MOVE", "SPACE / ENTER TO OPEN DOORS / USE ITEMS", "TAB TO SWITCH ITEMS", "M FOR MAP / P FOR PARTY"]);
    assert.equal(element("dungeonProgressStatus").textContent, "DOORLESS DUNGEON · 0/1 DOORS OPENED · THE FIRST CHAMBER");
    assert.equal(h.document.activeElement, element("view"));
    advance(50);
    const initial = { ...state.player };
    press("w"); advance(250);
    assert.equal(state.player.y, initial.y - 1, "opening statuses allow immediate movement");
    advance(5000);
    assert.deepEqual(h.statusTexts(), ["Find 3 companions.", "Avoid the Vampire Mason.", "Build a door out.", "Weak walls sound different."]);
    assert.equal(element("dialogue").open, false, "instructions use the same passive boxes as the controls");
    advance(5000);
    key("w");
    for(let attempts = 0; attempts < 350 && state.player.y > 1.5; attempts++) advance(50);
    key("w", "keyup");
    assert.equal(state.player.y, 1.5);
    assert.equal(world.inventory.wood, 11);
    assert.equal(world.inventory.bombs, 11);
    assert.ok(h.statusTexts().includes("You got 5 bombs"));
    assert.equal(element("dialogue").open, false, "pickups never open a modal");
    assert.ok(h.sounds.filter(([name]) => name === "call").length >= 1);
    assert.equal(element("bombSlot").textContent, "1. BOMB X 11");
    assert.equal(element("suppliesSlot").textContent, "2. WOOD X 11");
    assert.match(element("bombSlot").getAttribute("aria-label"), /Drop a bomb/);

    key("Enter");
    key("Enter", "keydown", true); advance(300);
    assert.equal(world.inventory.bombs, 11, "holding the inspect key must not also drop a bomb");
    assert.ok(h.statusTexts().includes("It seems blastable."));
    assert.equal(element("dialogue").open, false);
    key("Enter", "keyup"); press("Enter");
    assert.equal(world.inventory.bombs, 10);
    assert.equal(world.bombs.length, 1);
    assert.equal(h.sounds.filter(([name]) => name === "drop").length, 1);
    advance(3900);
    assert.equal(world.hp, 5);
    advance(100);
    assert.equal(world.hp, 4, "same-tile fuse expiry causes one damage");
    assert.equal(h.sounds.filter(([name]) => name === "explode").length, 1);
    assert.equal(h.game.classList.contains("dungeon-impact"), true);
    h.renderAgain(); advance(50);
    advance(800);
    assert.equal(world.hp, 4, "explosion frames do not repeat damage");
    assert.equal(world.bombs.length, 0);
    assert.equal(h.rendering().actualFrames, 2);

    press("Tab"); assert.equal(state.selected, "supplies");
    press("1"); assert.equal(state.selected, "bombs");
    press("2"); assert.equal(state.selected, "supplies");
    press("Tab"); assert.equal(state.selected, "bombs");

    // Place the player at an authored interaction point to isolate dialogue
    // routing from the world engine's separately tested wall-opening mechanics.
    const character = world.characters[0];
    const near = character.roomCells[2];
    Object.assign(state.player, { x: near.x + 0.5, y: near.y + 0.5, dir: Math.atan2(character.y - near.y - 0.5, character.x - near.x - 0.5) });
    state.dirty = true;
    advance(50);
    assert.equal(element("interactButton").hidden, false);
    const count = world.inventory.bombs;
    press("Enter");
    assert.equal(element("dialogueTitle").textContent, character.label);
    assert.equal(element("dialogue").dataset.dialoguePosition, "bottom");
    assert.equal(world.inventory.bombs, count, "NPC interaction precedes selected item");
    const tab = key("Tab"); key("Tab", "keyup");
    assert.equal(tab.defaultPrevented, false, "dialogue retains native Tab navigation");
    press("Enter");
    assert.equal(element("dialogue").open, false, "finishing the dialogue recruits immediately");
    assert.ok(h.statusTexts().some(text => /joined your party!/.test(text)));
    assert.ok(h.statusTexts().includes("Wood can now make doors!"), "learning the skill adds its own passive status after recruitment");
    assert.ok(h.sounds.some(([type, text, speaker]) => type === "speech" && speaker === character.id && text.includes("make doors")));
    assert.equal(world.party.length, 1);
    assert.equal(element("dialogue").open, false);
    assert.match(element("partyMeter").textContent, /PARTY: 3/);
    assert.equal(world.followers.length, 2);

    const mapToggle = h.game.querySelectorAll("button").find(button => button.getAttribute("aria-expanded") !== undefined);
    assert.ok(mapToggle);
    const initiallyOpen = mapToggle.getAttribute("aria-expanded");
    press("m");
    assert.notEqual(mapToggle.getAttribute("aria-expanded"), initiallyOpen);
    const pausedAt = state.gameNow;
    advance(1000);
    assert.equal(state.gameNow, pausedAt);
    assert.equal(h.game.querySelectorAll("canvas")[1].width, 672);
    assert.equal(h.game.querySelectorAll("canvas")[1].height, 272);
    press("m");
    assert.equal(mapToggle.getAttribute("aria-expanded"), initiallyOpen);
    h.message({ viewer: { role: "admin" }, currentChamberId: 5, chambers: [{ id: 5, unlocked: true }] });
    advance(50);
    assert.equal(mapToggle.textContent, "MAP");
    assert.match(h.game.querySelectorAll("canvas")[1].getAttribute("aria-label"), /Explored areas/);
    h.message({ viewer: { role: "student" }, currentChamberId: 5, chambers: [{ id: 5, unlocked: true }] });
    advance(50);
    assert.doesNotMatch(mapToggle.textContent, /TEACHER/);

    h.message({ currentChamberId: 5, campaign: { id: 3 }, chambers: [{ id: 5, unlocked: false }] });
    const frozen = { ...state.player };
    press("w"); advance(1000);
    assert.deepEqual({ ...state.player }, frozen);
    assert.equal(element("dungeonLockNotice").hidden, false);
    h.message({ viewer: { role: "admin" }, currentChamberId: 5, campaign: { id: 3 }, chambers: [{ id: 5, unlocked: true }] });
    assert.equal(element("dungeonLockNotice").hidden, true);
    h.window.emit("message", { origin: "http://untrusted.test", source: h.window, data: { type: "professorbenjamin:theme", theme: { background: "#aa0000" } } });
    assert.equal(h.document.documentElement.attributes.get("--d-bg"), undefined);
    h.window.emit("message", { origin: h.window.location.origin, source: h.window, data: { type: "professorbenjamin:theme", theme: { background: "#000000", foreground: "#ffffff", colors: ["#00ffff", "#ff00ff", "#ffff00"] } } });
    assert.equal(h.document.documentElement.attributes.get("--d-bg"), "#000000");

    for (const next of world.characters.slice(1)) {
        const near = next.roomCells[2];
        Object.assign(state.player, { x: near.x + 0.5, y: near.y + 0.5, dir: Math.atan2(next.y - near.y - 0.5, next.x - near.x - 0.5) });
        advance(50);
        press("Enter"); press("Enter");
    }
    assert.equal(world.party.length, 3);
    assert.equal(element("dialogue").open, false);
    assert.equal(world.monsterAwake, true);
    assert.equal(h.sounds.filter(([type, id]) => type === "event" && id === "vampireAppearance").length, 1);
    assert.equal(h.sounds.filter(([type, id]) => type === "event" && id === "party").length, 3, "every recruit plays the party sound, including the one revealing the Vampire Mason");
    press("m"); advance(50);
    assert.match(h.game.querySelectorAll("canvas")[1].getAttribute("aria-label"), /Full map from Clorvus, the Cartographer.*Doors, bombs, wood.*Exit highlighted/);
    press("m");
    assert.equal(world.exitCreated, false, "last recruit reveals the vampire without a confirmation prompt");
    // Move away from the reveal while isolating the exit controller checks.
    Object.assign(state.player, { x: world.spawn.x, y: 1.5, dir: -Math.PI / 2 });
    advance(50);
    assert.equal(world.exitBreached, true, "the earlier end-wall bomb revealed the force field");
    h.statuses.clear();
    h.game.classList.remove("dungeon-impact");
    press("w"); advance(300);
    assert.equal(state.player.y, 1.5, "the force field blocks movement");
    assert.equal(h.game.classList.contains("dungeon-impact"), true, "walking into the force field shakes the game screen");
    assert.ok(h.statusTexts().includes("A force field prevents us from passing through!"));
    assert.equal(element("createExitButton").hidden, false);
    element("createExitButton").click();
    assert.equal(world.exitCreated, false);
    advance(2000);
    assert.equal(world.exitCreated, true);
    Object.assign(state.player, { x: world.spawn.x, y: 1.5, dir: -Math.PI / 2 });
    press("Enter"); // The completed exit must be opened explicitly.
    press("w"); advance(300);
    assert.equal(world.completed, true);
    assert.equal(element("dialogue").open, false, "the successful ending must fade before its message");
    assert.equal(state.ending.phase, "entering");
    assert.equal(element("deathFade").classList.contains("visible"), false, "step into the visible hallway before fading");
    advance(200);
    assert.equal(state.player.y, -0.5, "the camera passes through the exit into the new hallway");
    assert.equal(element("deathFade").classList.contains("visible"), true);
    advance(900);
    assert.equal(state.ending.phase, "out");
    advance(50);
    assert.equal(h.game.classList.contains("ending-hallway"), true);
    assert.equal(state.ending.phase, "arrived");
    assert.equal(element("dialogueText").textContent, "You escaped the doorless dungeon!");
    advance(2000);
    assert.equal(element("deathFade").classList.contains("visible"), true, "the closing message stays on the covered screen without fading back up");
    assert.equal(element("dialogue").dataset.dialoguePosition, "center");
    assert.deepEqual(element("dialogueActions").querySelectorAll("button").map(button => button.textContent), ["PLAY AGAIN", "EXIT"]);
    assert.equal(element("dialogueActions").hidden, false);
    assert.ok(h.sounds.some(([event, text]) => event === "speech" && text === "You escaped the doorless dungeon!"), "the complete message is still spoken");
    press("Enter");
    assert.equal(world.completed, false);
    assert.equal(world.hp, 5);
    assert.equal(world.inventory.bombs, 0);
    assert.equal(world.party.length, 0);
    assert.deepEqual({ ...state.player }, initial);
    assert.equal(h.statusTexts().length, 4);
    assert.equal(h.game.classList.contains("ending-hallway"), false);
    press("Enter"); press("Enter");
    element("restartButton").click();
    assert.equal(element("dialogueTitle").textContent, "Restart this run?");
    element("dialogueActions").querySelectorAll("button")[1].click();
    assert.equal(element("dialogue").open, false, "restart can be cancelled");
    element("restartButton").click(); press("Enter");
    assert.equal(h.statusTexts().length, 4, "a living player can restart without supplies");
    assert.ok(h.rendering().renderCalls > 100);
});

test('fatal damage uses the original fade before showing the full voiced message and Play Again / Exit together', () => {
    const h = harness();
    h.press('Enter'); h.press('Enter');
    h.advance(50);
    h.world.hp = 1;
    h.world.inventory.bombs = 1;
    const { bomb } = h.world.dropBomb(h.state.player, h.state.gameNow);
    Object.assign(h.state.player, { x: bomb.x, y: bomb.y });
    h.advance(4000);
    assert.equal(h.world.hp, 0);
    assert.equal(h.element('dialogue').open, false, 'retry does not interrupt the fade');
    assert.equal(h.element('deathFade').classList.contains('visible'), true);
    assert.equal(h.game.classList.contains('death-impact'), true);
    h.advance(900);
    assert.equal(h.element('dialogue').open, false);
    h.advance(50);
    assert.equal(h.element('dialogue').open, true);
    assert.deepEqual(h.element('dialogueActions').querySelectorAll('button').map(button => button.textContent), ['PLAY AGAIN', 'EXIT']);
    assert.equal(h.element('dialogueActions').hidden, false);
    assert.equal(h.element('dialogue').getAttribute('data-dialogue-terminal'), '');
    assert.equal(h.element('dialogueText').textContent, 'You were fatally interacted with by an explosion.');
    assert.ok(h.sounds.some(([event, text]) => event === 'speech' && text === h.element('dialogueText').textContent));
    h.press('Enter');
    assert.equal(h.world.hp, 5);
    assert.equal(h.element('deathFade').classList.contains('visible'), false);
    assert.equal(h.state.death, null);
    assert.equal(h.statusTexts().length, 4);
});

test('opening the matching room stops pending or playing wall speech without cancelling another room', async () => {
    const h = harness();
    const [resident, other] = h.world.characters;
    let stopCount = 0;
    const calls = [];
    h.window.DungeonStandards.speech.stop = () => { stopCount++; };
    h.window.DungeonAudio.call = (text, speaker, { onStart }) => new Promise(resolve => calls.push({ text, speaker, onStart, resolve }));
    const call = () => h.handleEvents([{ type: 'call', character: resident, text: resident.calls[0] }]);
    const open = character => h.handleEvents([{ type: 'opening', characterId: character.id }]);

    call();
    calls[0].onStart();
    assert.equal(h.element('passingCall').hidden, false);
    open(other);
    assert.equal(h.element('passingCall').hidden, false);
    assert.equal(stopCount, 0);
    open(resident);
    assert.equal(h.element('passingCall').hidden, true);
    assert.equal(stopCount, 1);
    calls[0].resolve({ status: 'unavailable' });
    await Promise.resolve();
    assert.equal(h.element('passingCall').hidden, true, 'a delayed fallback cannot restore the stopped caption');

    call();
    open(resident);
    calls[1].onStart();
    assert.equal(h.element('passingCall').hidden, true, 'opening while audio is being prepared cancels its later onStart');
    assert.equal(stopCount, 2);
    calls[1].resolve({ status: 'cancelled' });
    await Promise.resolve();

    call();
    calls[2].onStart();
    h.advance(3100);
    assert.equal(h.element('passingCall').hidden, true);
    open(resident);
    assert.equal(stopCount, 3, 'speech longer than its caption is still stopped');
    calls[2].resolve({ status: 'cancelled' });
    await Promise.resolve();

    h.handleEvents([{ type: 'call', character: resident, text: resident.calls[0] }, { type: 'opening', characterId: resident.id }]);
    assert.equal(calls.length, 3, 'an opening and a call in the same update never start the call');
});

test('displaced companions use rescue speech and rejoin without repeating their first introduction', () => {
    for(const id of ['character-1', 'character-2', 'beholder']) {
        const h = harness(), { world, state } = h;
        world.characters.forEach(character => world.recruit(character.id));
        world.enterCell({ x: 8.5, y: 6.5, dir: -Math.PI / 2 });
        const target = world.followers.find(follower => follower.id === id);
        // Keep just this target in contact with the vampire for this capture.
        world.followers.splice(0, world.followers.length, target);
        Object.assign(world.monster, { x: target.x, y: target.y, nextStepAt: 0, revealUntil: 0 });
        const events = world.update(20000, { x: 8.5, y: 6.5, dir: -Math.PI / 2 });
        const captured = events.find(event => event.type === 'capture')?.character;
        assert.equal(captured?.id, id);
        h.statuses.clear();
        h.handleEvents(events);
        if(id === 'character-1') {
            assert.ok(h.statusTexts().includes('You forgot how to make doors.'));
            assert.equal(world.doorBuilderId, null);
            assert.equal(world.mapRevealed, true);
            assert.equal(world.buildThreshold(state.player).reason, 'door-making');
        } else if(id === 'character-2') {
            assert.ok(h.statusTexts().includes('You forgot the map layout.'));
            assert.equal(world.mapRevealed, false);
            assert.equal(world.doorBuilderId, 'character-1');
            h.press('m'); h.advance(50);
            const map = h.game.querySelectorAll('canvas').find(canvas => canvas !== h.element('view'));
            assert.doesNotMatch(map.getAttribute('aria-label'), /Full map|Vampire Mason at column/);
            h.press('m');
        } else {
            assert.equal(h.statusTexts().some(text => text.startsWith('You forgot')), false);
        }
        world.monster.nextStepAt = Infinity;
        const approach = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => ({ x: captured.x + dx, y: captured.y + dy, dir: Math.atan2(-dy, -dx) })).find(point => world.isWalkable(point.x, point.y));
        assert.ok(approach);
        Object.assign(state.player, approach);
        const nearbyCalls = [];
        for(let step = 0; step < 10; step++) {
            nearbyCalls.push(...world.enterCell(world.spawn).filter(event => event.type === 'call' && event.character.id === id));
            nearbyCalls.push(...world.enterCell(approach).filter(event => event.type === 'call' && event.character.id === id));
        }
        assert.ok(nearbyCalls.length);
        assert.ok(nearbyCalls.every(event => event.text === "How did I get here? Let's leave quickly!"));
        let muffled;
        h.window.DungeonAudio.call = (text, speaker, options) => { muffled = options.muffled; };
        h.handleEvents([nearbyCalls[0]]);
        assert.equal(muffled, false, 'a displaced companion speaks clearly from the open passage');
        h.press('Enter');
        assert.equal(h.element('dialogueTitle').textContent, captured.label);
        assert.equal(h.element('dialogueText').textContent, "How did I get here? Let's leave quickly!");
        h.press('Enter');
        assert.equal(h.element('dialogue').open, false);
        assert.equal(captured.captured, false);
        assert.equal(captured.recruited, true);
        if(id === 'beholder') assert.equal(world.beholderFollowing, true);
        else if(id === 'character-1') assert.equal(world.doorBuilderId, id);
        else {
            assert.equal(world.mapRevealed, true);
            h.press('m'); h.advance(50);
            const map = h.game.querySelectorAll('canvas').find(canvas => canvas !== h.element('view'));
            assert.match(map.getAttribute('aria-label'), /Full map from Clorvus.*Vampire Mason at column/);
        }
    }
});

test('a student arriving through a standalone portal still saves chamber completion', async () => {
    const h = harness(), requests = [];
    h.setFetch(async (url, options) => { requests.push([url, JSON.parse(options.body)]); return { ok: true }; });
    h.message({ viewer: { role: 'student' }, currentChamberId: 5, campaign: { id: 3 }, chambers: [{ id: 5, unlocked: true }] });
    h.world.completed = true;
    await h.completeDungeon();
    assert.deepEqual(requests, [['/api/dungeon/state', { action: 'complete', campaignId: 3, chamberId: 5 }]]);
    assert.equal(h.state.completion, 'saved');
});

test('masonry leaves player controls active and pauses with both map and party views', () => {
    for(const menu of ['m', 'p']) {
        const h = harness(), { world, state } = h;
        h.statuses.clear();
        world.characters.forEach(character => world.recruit(character.id));
        world.objects.splice(0, world.objects.length, world.monster);
        Object.assign(state.player, { x: 8.5, y: 15.5, dir: -Math.PI / 2 });
        world.enterCell(state.player);
        world.followers.length = 0;
        Object.assign(world.monster, { x: 8.5, y: 6.5, nextStepAt: 0, nextWallAt: 0, nextTeleportAt: Infinity, revealUntil: 0 });
        h.advance(50);
        assert.ok(world.monster.building);
        assert.ok(h.statusTexts().includes('The Vampire Mason is building a brick wall!'));
        assert.equal(h.element('dialogue').open, false);
        h.press('w');
        assert.ok(state.motion, 'enemy wall construction does not lock movement');
        h.advance(250);
        h.press(menu);
        const frozen = JSON.stringify([world.monster.building, state.gameNow, world.map]);
        h.advance(8000);
        assert.equal(JSON.stringify([world.monster.building, state.gameNow, world.map]), frozen);
        h.press('Escape');
        h.advance(1500);
        assert.equal(world.masonWalls.length, 1);
        assert.ok(h.statusTexts().includes('The Vampire Mason built a brick wall!'));
    }
});

test('the map pauses fuses, door construction and a sliding vampire, then resumes their clocks', () => {
    const h = harness();
    h.press('Enter'); h.press('Enter'); h.advance(50);
    const { world, state } = h;
    world.characters.forEach(character => world.recruit(character.id));
    world.followers.length = 0;
    Object.assign(world.monster, { x: 8.5, y: 35.5, nextStepAt: 0, revealUntil: 0, nextTeleportAt: Infinity, nextWallAt: Infinity });
    world.inventory.bombs = 1;
    world.inventory.wood = 1;
    const { bomb } = world.dropBomb({ x: 8.5, y: 38.5, dir: -Math.PI / 2 }, state.gameNow);
    assert.equal(world.buildThreshold(state.player, state.gameNow).type, 'build-started');
    h.advance(250);
    assert.ok(world.monster.travel);
    h.press('m');
    assert.equal(h.companions.mapOpen, true, 'M works during construction');
    const frozen = JSON.stringify([state.player, world.monster, world.construction, state.gameNow, state.visualNow]);
    h.press('w'); h.advance(8000);
    assert.equal(JSON.stringify([state.player, world.monster, world.construction, state.gameNow, state.visualNow]), frozen);
    assert.equal(bomb.phase, 'lit');
    assert.ok(h.sounds.filter(([name]) => name === 'sync').slice(-1).every(([, value]) => !value.fuse && !value.building && !value.vampire));
    h.press('Escape');
    assert.equal(h.companions.mapOpen, false, 'Escape returns to play instead of leaving the dungeon');
    h.advance(1000);
    assert.ok(state.gameNow > JSON.parse(frozen)[3]);
    assert.equal(bomb.phase, 'lit', 'map time never consumes the fuse');
    h.advance(3000);
    assert.equal(bomb.phase, 'exploding');
    assert.equal(world.construction, null);
});

test('completion save failures stay retryable after the successful fade without replaying it', async () => {
    const h = harness();
    h.setFetch(async () => ({ ok: false, status: 503 }));
    h.message({ viewer: { role: 'student' }, currentChamberId: 5, campaign: { id: 3 }, chambers: [{ id: 5, unlocked: true }] });
    h.world.completed = true;
    await h.completeDungeon();
    assert.equal(h.element('dialogue').open, false);
    h.advance(2800);
    assert.equal(h.state.ending.phase, 'arrived');
    assert.equal(h.state.completion, 'error');
    assert.equal(h.element('dialogueActions').querySelector('button').textContent, 'TRY SAVING AGAIN');
    h.setFetch(async () => ({ ok: true }));
    await h.completeDungeon();
    assert.equal(h.state.ending.phase, 'arrived');
    assert.equal(h.element('deathFade').classList.contains('visible'), true);
    assert.equal(h.element('dialogueText').textContent, 'You escaped the doorless dungeon!');
    assert.deepEqual(h.element('dialogueActions').querySelectorAll('button').map(button => button.textContent), ['PLAY AGAIN', 'EXIT']);
});

test('simultaneous floor pickups stack without stopping movement or bomb fuses', () => {
    const h = harness();
    h.statuses.clear();
    h.world.objects.push(
        { id: 'test-bombs', kind: 'bomb-pickup', quantity: 3, x: 8.5, y: 39.5, solid: false },
        { id: 'test-wood', kind: 'door-supplies', quantity: 1, x: 8.5, y: 39.5, solid: false }
    );
    h.world.inventory.bombs = 1;
    const { bomb } = h.world.dropBomb(h.state.player, h.state.gameNow);
    h.advance(50); h.press('w'); h.advance(250);
    assert.equal(h.state.player.y, 39.5);
    assert.deepEqual(h.statusTexts(), ['You got 1 wood', 'You got 3 bombs']);
    assert.equal(h.sounds.filter(([type, id]) => type === 'event' && id === 'pickup').length, 2);
    assert.equal(h.element('dialogue').open, false);
    h.press('w'); h.advance(250);
    assert.equal(h.state.player.y, 38.5, 'walk on while both messages are still visible');
    h.advance(3500);
    assert.equal(bomb.phase, 'exploding', 'status messages do not pause the world clock');
});

test('Map click and M can open the map, and click, M, or Escape can close either opening', () => {
    const h = harness();
    const toggle = h.game.querySelectorAll('button').find(button => button.getAttribute('aria-expanded') !== undefined);
    for(const open of ['click', 'm']) for(const close of ['click', 'm', 'Escape']) {
        if(open === 'click') { toggle.focus(); toggle.click(); } else h.press(open);
        assert.equal(h.companions.mapOpen, true, `${open} opens`);
        if(close === 'click') toggle.click(); else h.press(close);
        assert.equal(h.companions.mapOpen, false, `${close} closes after ${open}`);
        assert.equal(h.document.activeElement, h.element('view'));
    }
});

test('walking back through the arrival portal shakes before queuing the one-way notice', () => {
    const h = harness();
    h.statuses.clear(); h.advance(50);
    h.press('s');
    assert.equal(h.game.classList.contains('dungeon-impact'), true);
    assert.equal(h.state.player.y, h.world.spawn.y);
    assert.deepEqual(h.statusTexts(), []);
    h.advance(400);
    assert.deepEqual(h.statusTexts(), []);
    h.advance(50);
    assert.deepEqual(h.statusTexts(), ['This is a one way portal.']);
    assert.equal(h.element('dialogue').open, false);
});

test('inventory text buttons select and use items after removing the equipped-item symbol', () => {
    const h = harness();
    h.world.inventory.wood = h.world.inventory.bombs = 1;
    h.handleEvents([{ type: 'pickup', kind: 'bombs', quantity: 1 }]);
    h.element('suppliesSlot').click();
    assert.equal(h.state.selected, 'supplies');
    assert.equal(h.element('suppliesSlot').getAttribute('aria-pressed'), 'true');
    h.element('bombSlot').click();
    assert.equal(h.state.selected, 'bombs');
    assert.equal(h.world.inventory.bombs, 1, 'switching selection does not spend an item');
    h.element('bombSlot').click();
    assert.equal(h.world.inventory.bombs, 0, 'the selected text button uses the item');
    assert.equal(h.world.bombs.length, 1);
    assert.equal(h.document.activeElement, h.element('view'));
    assert.equal(h.element('inventoryButton'), undefined);
});

test('a selected bomb button blasts the door ahead and its wood pickup stays non-blocking', () => {
    const h = harness();
    h.statuses.clear(); h.advance(50);
    const { world, state, advance, press, element } = h;
    world.recruit('character-1');
    world.inventory.wood = world.inventory.bombs = 1;
    Object.assign(state.player, { x: 8.5, y: 35.5, dir: -Math.PI / 2 });
    h.handleEvents([{ type: 'pickup', kind: 'bombs', quantity: 1 }]);
    h.handleEvents([world.buildThreshold(state.player, state.gameNow)]);
    advance(2000);
    const door = world.doorAhead(state.player);
    assert.ok(door);
    for(const key of ['r', 'R']) press(key);
    assert.equal(world.doorAhead(state.player), door, 'R cannot take down a door');
    assert.equal(door.open, false, 'R does not fall through to opening the door');
    assert.equal(world.inventory.wood, 0, 'wood must be recovered from the blast');
    element('bombSlot').click();
    assert.equal(world.bombs.length, 1, 'the item button uses a bomb instead of toggling the door');
    advance(750); press('s'); advance(250); advance(3000);
    assert.equal(world.objects.includes(door), false);
    assert.equal(world.inventory.wood, 0);
    assert.equal(world.hp, 5);
    assert.ok(h.statusTexts().includes('The blast broke the door. Pick up the wood.'));
    press('w'); advance(250); press('w'); advance(250);
    assert.equal(world.inventory.wood, 1);
    assert.equal(element('suppliesSlot').textContent, '2. WOOD X 1');
    assert.ok(h.statusTexts().includes('You got 1 wood'));
    assert.equal(element('dialogue').open, false);
});

test('P shows only actual party members, pauses gameplay, and closes with P, Escape or Close', () => {
    const h = harness();
    const { world, state, element, press, advance } = h;
    const roster = () => element('partyMembers').children.map(figure => figure.dataset.memberId);
    advance(50);
    press('p');
    assert.equal(element('partyDialog').open, true);
    assert.deepEqual(roster(), ['beholder'], 'the vampire and unrescued companions do not appear in the party');
    assert.equal(world.monsterAwake, false);
    assert.equal(world.party.includes('monster'), false);
    assert.equal(h.document.activeElement, element('partyClose'));
    h.key('p', 'keydown', true);
    assert.equal(element('partyDialog').open, true, 'holding P never flickers the modal');
    assert.equal(h.key('Tab').defaultPrevented, false, 'native modal keyboard navigation is retained');
    press('m');
    assert.equal(h.companions.mapOpen, false, 'the map cannot stack over the party view');
    press('p');
    assert.equal(element('partyDialog').open, false);
    assert.equal(h.document.activeElement, element('view'));

    world.characters.forEach(character => world.recruit(character.id));
    world.followers.length = 0;
    Object.assign(world.monster, { x: 8.5, y: 35.5, nextStepAt: 0, revealUntil: 0, nextTeleportAt: Infinity, nextWallAt: Infinity });
    world.inventory.bombs = world.inventory.wood = 1;
    const { bomb } = world.dropBomb({ x: 8.5, y: 38.5, dir: -Math.PI / 2 }, state.gameNow);
    assert.equal(world.buildThreshold(state.player, state.gameNow).type, 'build-started');
    advance(250);
    assert.ok(world.monster.travel);
    press('p');
    assert.deepEqual(roster(), ['beholder', ...world.characters.map(character => character.id)]);
    assert.deepEqual(element('partyMembers').children.slice(1).map(figure => figure.children[1].textContent), ['Brator, the Carpenter', 'Clorvus, the Cartographer', 'Slevesk, the Wanderer']);
    const frozen = JSON.stringify([state.player, world.monster, world.construction, state.gameNow]);
    press('w'); press('2'); advance(8000);
    assert.equal(JSON.stringify([state.player, world.monster, world.construction, state.gameNow]), frozen);
    assert.equal(bomb.phase, 'lit');
    assert.equal(state.selected, 'bombs');
    assert.ok(h.sounds.filter(([name]) => name === 'sync').slice(-1).every(([, value]) => !value.fuse && !value.building && !value.vampire));
    press('Escape');
    assert.equal(element('partyDialog').open, false);
    assert.equal(h.document.activeElement, element('view'));
    advance(1000);
    assert.equal(bomb.phase, 'lit', 'viewing the party never consumes the fuse');
    advance(3000);
    assert.equal(bomb.phase, 'exploding');
    assert.equal(world.construction, null);

    press('p'); element('partyClose').click();
    assert.equal(element('partyDialog').open, false);
    assert.equal(h.document.activeElement, element('view'));
    world.party.length = 0; world.beholderFollowing = false;
    press('p');
    assert.deepEqual(roster(), []);
    assert.equal(element('partyEmpty').hidden, false);
    h.message({ currentChamberId: 5, chambers: [{ id: 5, unlocked: false }] });
    assert.equal(element('partyDialog').open, false, 'locking a chamber dismisses the party view');
    press('p');
    assert.equal(element('partyDialog').open, false);
});

test('the awakened vampire stays on the map outside the player sight radius', () => {
    const h = harness();
    h.world.characters.forEach(character => h.world.recruit(character.id));
    h.world.observe(h.state.player);
    assert.equal(h.world.isVisible(h.world.monster), false);
    h.press('m'); h.advance(50);
    const map = h.game.querySelectorAll('canvas').find(canvas => canvas !== h.element('view'));
    assert.match(map.getAttribute('aria-label'), /Vampire Mason at column/);
});
