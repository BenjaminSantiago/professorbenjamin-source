"use strict";

(() => {
    const scene = window.DOORLESS_SCENE;
    const world = window.DoorlessWorld.create(scene);
    const canvas = document.getElementById("view");
    const ui = Object.fromEntries([
        "game", "hudStack", "statusQueue", "controlsHint", "arrivalMessage", "gameFocusStatus", "exitButton", "restartButton", "inventorySlots",
        "bombSlot", "suppliesSlot", "hpMeter", "partyMeter", "interactButton", "createExitButton",
        "dungeonProgressStatus", "dungeonLockNotice", "movementControls", "passingCall", "buildStatus",
        "dialogue", "dialogueTitle", "dialogueText", "dialogueActions", "deathFade", "partyDialog", "partyMembers", "partyEmpty", "partyClose"
    ].map((id) => [id, document.getElementById(id)]));
    const renderer = window.createDoorlessRenderer(canvas, world.map, { exit: scene.exit, hallway: scene.ending });
    const audio = window.DungeonAudio;
    const standard = window.DungeonStandards;
    const embedded = window.parent !== window;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = {
        player: { ...(world.spawn || scene.spawn) }, motion: null, cameraBob: 0, locked: false,
        openingShown: false, pickedUpBombs: false,
        selected: "bombs", casting: null, dirty: true, callUntil: 0, forceFieldHitAt: -Infinity,
        gameNow: 0, visualNow: 0, lastFrame: 0, learning: null, completion: "idle", dialogueKind: "message", death: null,
        ending: null, theme: null, exitInspected: false, portalHitAt: -Infinity, portalNoticeAt: null
    };
    const heldKeys = new Set();
    const { MOVE_MS, TURN_MS } = standard;
    const CAST_MS = 700;
    const controlKeys = new Set(["w", "a", "s", "d", "m", "p", "arrowup", "arrowdown", "arrowleft", "arrowright", "enter", " ", "escape", "tab", "1", "2"]);
    const images = new Map();
    const companions = window.DoorlessCompanions?.create(scene, world, { onMapChange: mapChanged });
    let runSerial = 0;
    const dialogue = window.DungeonUI.dialogue({ panel: ui.dialogue, text: ui.dialogueText, actions: ui.dialogueActions,
        onReady: () => ui.dialogueActions.querySelector("button")?.focus({ preventScroll: true }) });
    const statuses = window.DungeonUI.statusQueue({ container: ui.statusQueue });
    let shakeTimer = null;
    let noticeSerial = 0;
    let wallCall = null;
    let partyPortraits = [];

    function loadImage(path) {
        if (!path || images.has(path)) return;
        if (/^(?:[a-z]+:|\/|\\)/i.test(path) || path.split(/[\\/]/).includes("..")) return;
        const image = new Image();
        images.set(path, image);
        image.onload = () => { state.dirty = true; };
        image.onerror = () => { images.delete(path); };
        image.src = path;
    }
    function prepareImages() {
        for(const object of [...world.objects, ...world.characters]) {
            loadImage(object.image);
            for(const layer of object.parts?.layers || []) [layer.image, ...(layer.talkFrames || []), ...(layer.idleFrames || [])].forEach(loadImage);
        }
        [scene.bomb.image, scene.bomb.handImage, ...(scene.bomb.litFrames || []), ...(scene.bomb.explosionFrames || [])].forEach(loadImage);
        loadImage(scene.monster?.image);
        (scene.monster?.teleportFrames || []).forEach(loadImage);
        (scene.door?.frames || []).forEach(loadImage);
        loadImage(scene.exit?.image);
        loadImage(scene.exit?.forceFieldImage);
        (scene.exit?.forceFieldFrames || []).forEach(loadImage);
        loadImage(scene.exit?.sealedImage);
        companions?.imagePaths?.forEach(loadImage);
        scene.arrival.frames.forEach(loadImage);
    }
    prepareImages();

    function blocked() { return state.locked || ui.dialogue.open || ui.partyDialog.open || companions?.mapOpen || world.hp <= 0 || world.completed || Boolean(state.ending) || Boolean(state.motion) || Boolean(world.construction); }
    function hidePassingCall() { noticeSerial++; state.callUntil = 0; ui.passingCall.hidden = true; wallCall = null; }
    function placePassingCall() {
        if(ui.passingCall.hidden) return;
        const game = ui.game.getBoundingClientRect?.();
        if(!game) return;
        const bottom = game.bottom - ui.game.clientTop;
        const controls = [ui.inventorySlots, ui.movementControls, ui.dungeonProgressStatus, ui.interactButton];
        const tops = controls.filter(element => !element.hidden).map(element => element.getBoundingClientRect()).filter(rect => rect.height > 0).map(rect => rect.top);
        const gap = parseFloat(getComputedStyle(ui.game).getPropertyValue("--dungeon-ui-gap")) || 8;
        ui.passingCall.style.bottom = `${Math.max(12, bottom - Math.min(bottom, ...tops) + gap)}px`;
    }
    function notice(text, duration = 3000, npc = false) {
        if(!npc) { statuses.push(text, { duration, key: text }); return; }
        noticeSerial++;
        ui.passingCall.dataset.speaker = "npc";
        ui.passingCall.textContent = text;
        ui.passingCall.hidden = false;
        state.callUntil = state.gameNow + duration;
        placePassingCall();
    }
    function spokenNotice(text, speaker, npc = false, muffled = npc) {
        hidePassingCall();
        const serial = noticeSerial;
        const call = npc ? { speaker, finished: false } : null;
        wallCall = call;
        const reveal = () => {
            if(serial === noticeSerial && !ui.dialogue.open && !ui.partyDialog.open && !state.locked && !companions?.mapOpen && !state.ending) notice(text, 3000, npc);
        };
        const speech = npc ? audio?.call(text, speaker, { onStart: reveal, muffled }) : standard.speech.say(text, speaker, { onStart: reveal });
        Promise.resolve(speech).then(result => {
            if(result?.status === "unavailable") reveal();
            if(call && wallCall === call) {
                call.finished = true;
                if(ui.passingCall.hidden) wallCall = null;
            }
        });
    }
    function settleMotion(finish) {
        const motion = state.motion;
        if (!motion) return;
        if (motion.type === "move") {
            state.player.x = finish ? motion.toX : motion.fromX;
            state.player.y = finish ? motion.toY : motion.fromY;
        } else state.player.dir = finish ? motion.toDir : motion.fromDir;
        state.motion = null;
        state.cameraBob = 0;
        state.dirty = true;
    }
    function hideDialogue(focus = true) {
        if (ui.dialogue.open) ui.dialogue.close();
        dialogue.stop();
        ui.arrivalMessage.classList.add("faded");
        if (focus && !state.locked) canvas.focus({ preventScroll: true });
    }
    function showDialogue(title, text, choices, kind = "message", speaker = "narrator") {
        closeParty(false);
        settleMotion(false);
        heldKeys.clear();
        hidePassingCall();
        audio?.sync?.({});
        state.dialogueKind = kind;
        ui.dialogue.dataset.dialogueKind = kind;
        const terminal = kind === "death" || kind === "complete";
        ui.dialogue.toggleAttribute("data-dialogue-terminal", terminal);
        ui.dialogue.dataset.dialoguePosition = kind === "npc" ? "bottom" : "center";
        ui.dialogue.dataset.dialogueSize = kind === "pickup" || kind === "notice" ? "compact" : "full";
        ui.arrivalMessage.classList.add("faded");
        ui.dialogueTitle.textContent = title || (kind === "pickup" ? "Item acquired" : "Message");
        ui.dialogueTitle.hidden = !title;
        ui.dialogueText.textContent = text;
        ui.dialogueActions.replaceChildren();
        const actions = choices || [{ label: "CONTINUE", action: () => hideDialogue() }];
        for (const choice of actions) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = choice.label;
            button.addEventListener("click", () => { audio?.unlock(); choice.action(); });
            ui.dialogueActions.append(button);
        }
        if (!ui.dialogue.open) ui.dialogue.showModal();
        dialogue.show(text, speaker, { instant: terminal || kind === "pickup" || kind === "controls", speak: !terminal && kind !== "controls" });
        // The end screen and its choices appear immediately, even during speech preparation.
        if(terminal) standard.speech.say(text, speaker);
    }
    function showOpening() {
        state.openingShown = true;
        for(const line of scene.controls.split("\n")) statuses.push(line, { title: "Controls", duration: 5000 });
        for(const line of scene.opening.text.split("\n")) statuses.push(line.replace("{count}", String(world.characters.length)), { title: scene.opening.title, duration: 5000 });
        canvas.focus({ preventScroll: true });
    }
    function focusDungeon() {
        if (state.locked) return;
        if (ui.partyDialog.open) ui.partyClose.focus({ preventScroll: true });
        else if (ui.dialogue.open) (dialogue.ready ? ui.dialogueActions.querySelector("button") : ui.dialogue)?.focus({ preventScroll: true });
        else if (!state.openingShown) showOpening();
        else canvas.focus({ preventScroll: true });
    }
    function updateHud() {
        const inventory = world.inventory;
        window.DungeonUI.health(ui.hpMeter, world.hp);
        const exitOpen = world.objects.some(object => object.kind === "magic-door" && object.open);
        ui.dungeonProgressStatus.textContent = `${scene.title} · ${exitOpen ? 1 : 0}/1 DOORS OPENED · ${scene.chamberTitle}`.toUpperCase();
        ui.partyMeter.textContent = `P · PARTY: ${world.party.length + 1 + (world.beholderFollowing === false ? 0 : 1)} · COMPANIONS: ${world.party.length}/${world.characters.length}`;
        ui.inventorySlots.hidden = !state.pickedUpBombs && inventory.wood < 1;
        ui.bombSlot.textContent = `1. BOMB X ${inventory.bombs}`;
        ui.suppliesSlot.textContent = `2. WOOD X ${inventory.wood}`;
        ui.bombSlot.setAttribute("aria-pressed", String(state.selected === "bombs"));
        ui.suppliesSlot.setAttribute("aria-pressed", String(state.selected === "supplies"));
        ui.suppliesSlot.disabled = inventory.wood < 1 || state.locked;
        ui.bombSlot.disabled = !state.pickedUpBombs || state.locked;
        ui.bombSlot.setAttribute("aria-label", `${inventory.bombs} bombs. ${state.selected === "bombs" ? "Drop a bomb." : "Select bombs."}`);
        ui.suppliesSlot.setAttribute("aria-label", `${inventory.wood} wood. ${state.selected === "supplies" ? "Build a door." : "Select wood."}`);
        ui.createExitButton.disabled = state.locked || Boolean(world.construction);
        ui.restartButton.disabled = state.locked || Boolean(state.ending);
    }
    function selectItem(item) {
        if (state.locked || ui.dialogue.open || ui.partyDialog.open) return;
        if (item === "supplies" && world.inventory.wood < 1) return;
        if (item === "bombs" && !state.pickedUpBombs) return;
        state.selected = item;
        updateHud();
    }
    function nearbyCharacter() {
        const forwardX = Math.cos(state.player.dir), forwardY = Math.sin(state.player.dir);
        const candidates = [...world.characters, ...(world.beholder && !world.beholderFollowing ? [world.beholder] : [])];
        return candidates.find((character) => {
            if (world.party.includes(character.id)) return false;
            const dx = character.x - state.player.x, dy = character.y - state.player.y;
            const depth = dx * forwardX + dy * forwardY;
            if (Math.hypot(dx, dy) > 1.8 || depth < 0.15) return false;
            if (Math.abs(dx * -forwardY + dy * forwardX) > 0.7) return false;
            for (let t = 0.15; t < 1; t += 0.15) {
                if (world.map[Math.floor(state.player.y + dy * t)]?.[Math.floor(state.player.x + dx * t)] === "#") return false;
            }
            return true;
        });
    }
    function updatePrompt() {
        const character = blocked() || state.casting ? null : nearbyCharacter();
        const door = blocked() || state.casting ? null : world.doorAhead(state.player);
        const exit = !blocked() && !state.casting && facingExit() && !world.exitBreached;
        ui.interactButton.hidden = !door && !character && !exit;
        if (door) ui.interactButton.textContent = `${door.open ? "CLOSE" : "OPEN"} DOOR · SPACE / ENTER`;
        else if (character) ui.interactButton.textContent = `TALK TO ${character.label || "CHARACTER"}`;
        else if(exit) ui.interactButton.textContent = state.exitInspected ? "USE ITEM · SPACE / ENTER" : "EXAMINE · SPACE / ENTER";
        const x = Math.floor(state.player.x) + Math.round(Math.cos(state.player.dir));
        const y = Math.floor(state.player.y) + Math.round(Math.sin(state.player.dir));
        ui.createExitButton.hidden = blocked() || !world.exitBreached || world.exitCreated || world.party.length !== world.characters.length || x !== scene.exit.x || y !== scene.exit.y;
    }
    function offerDoor() {
        hideDialogue(false);
        handleEvents([world.attemptExit(state.gameNow, state.player)]);
        focusDungeon();
    }
    function talkTo(character) {
        const dialogueLines = character.captured ? scene.rescueDialogue : character.dialogue;
        const lines = dialogueLines?.length ? dialogueLines : ["There are others beyond these walls."];
        let index = 0;
        const title = character.label || "Character";
        function next() {
            if (index < lines.length) {
                const line = lines[index++];
                showDialogue(title, line, [{ label: "CONTINUE", action: next }], "npc", character.id);
                return;
            }
            const event = world.recruit(character.id, state.gameNow);
            hideDialogue(false);
            handleEvents(event ? [event] : []);
            focusDungeon();
        }
        next();
    }
    function showDeath(reason) {
        if(state.death) return;
        hideDialogue(false);
        pause();
        statuses.clear();
        state.casting = null;
        ui.buildStatus.hidden = true;
        state.death = { phase: "fading", startedAt: state.visualNow, reason };
        ui.game.classList.remove("dungeon-impact", "death-impact");
        void ui.game.offsetWidth;
        ui.game.classList.add("death-impact");
        ui.deathFade.classList.add("visible");
    }
    function updateDeath() {
        if(state.death?.phase !== "fading" || state.visualNow < state.death.startedAt + standard.DEATH_FADE_MS) return;
        state.death.phase = "dead";
        ui.game.classList.remove("death-impact");
        showDialogue("", state.death.reason === "eaten" ? "You were fatally interacted with by the Vampire Mason." : "You were fatally interacted with by an explosion.", [
            { label: "PLAY AGAIN", action: restart },
            { label: "EXIT", action: requestClose }
        ], "death");
    }
    function shake() {
        clearTimeout(shakeTimer);
        ui.game.classList.remove("dungeon-impact");
        void ui.game.offsetWidth;
        ui.game.classList.add("dungeon-impact");
        shakeTimer = setTimeout(() => ui.game.classList.remove("dungeon-impact"), 420);
    }
    function handleEvents(events) {
        const pending = events.filter(Boolean);
        if (!pending.length) return;
        const openedRooms = new Set(pending.filter(event => event.type === "opening").map(event => event.characterId));
        for (const event of pending) {
            state.dirty = true;
            if (event.type === "pickup") {
                if (event.kind === "bombs") state.pickedUpBombs = true;
                const text = event.kind === "bombs" ? `You got ${event.quantity} bomb${event.quantity === 1 ? "" : "s"}` : `You got ${event.quantity} wood`;
                statuses.push(text);
                audio?.event?.("pickup");
            } else if (event.type === "call") {
                if(!openedRooms.has(event.character.id)) spokenNotice(event.text, event.character.id, true, !event.character.captured);
            } else if (event.type === "explode") {
                audio?.explode();
                shake();
            } else if (event.type === "opening") {
                if(wallCall?.speaker === event.characterId) {
                    hidePassingCall();
                    standard.speech.stop();
                }
                audio?.event?.("opening");
            } else if (event.type === "exit-breached") {
                audio?.event?.("opening");
                notice("A force field. How else might we pass through?", 4000);
            } else if (event.type === "death") showDeath(event.reason);
            else if (event.type === "build-started") { statuses.push("BUILDING DOOR", { key: "building", duration: Infinity }); }
            else if (event.type === "build-cancelled") { statuses.remove("building"); notice(event.text); }
            else if (event.type === "door-opened" || event.type === "door-closed") ui.gameFocusStatus.textContent = event.type === "door-opened" ? "Door opened." : "Door closed.";
            else if (event.type === "door-attacked" || event.type === "door-destroyed") {
                notice(event.type === "door-destroyed" ? (event.cause === "bomb" ? "The blast broke the door. Pick up the wood." : "The Vampire Mason broke the door") : "The Vampire Mason is breaking a door");
                if(event.type === "door-attacked") audio?.doorAttack?.(Math.hypot(event.door.x - state.player.x, event.door.y - state.player.y));
                else if(event.cause === "vampire") audio?.explode();
            }
            else if (event.type === "mason-build-started") notice("The Vampire Mason is building a brick wall!");
            else if (event.type === "mason-wall-built") notice("The Vampire Mason built a brick wall!");
            else if (event.type === "mason-wall-destroyed") notice("The blast broke the brick wall.");
            else if (event.type === "mason-build-stopped") notice("The brick wall was interrupted.");
            else if (event.type === "monster-faster") notice(event.reason === "capture" ? "The capture made the Vampire Mason faster!" : "The Vampire Mason is getting faster!", 4000);
            else if (event.type === "monster-teleport") notice("The Vampire Mason is teleporting!", 2000);
            else if (event.type === "monster-intent") notice(event.text);
            else if (event.type === "blocked") notice(event.text);
            else if (event.type === "threshold-built") { statuses.remove("building"); notice("DOOR READY · SPACE / ENTER TO OPEN", 2000); }
            else if (event.type === "monster-loose") spokenNotice("You have opened my passage.", "vampire");
            else if (event.type === "monster-contained") notice("The threshold is holding the Vampire Mason");
            else if (event.type === "exit-created") statuses.remove("building");
            else if (event.type === "completed") completeDungeon();
            else if (event.type === "capture") {
                notice(event.text || "The Vampire Mason carried your companion toward the entrance. Find them again.", 5000);
                if(event.lostSkills?.includes("map-making")) notice("You forgot the map layout.");
                if(event.lostSkills?.includes("door-making")) notice("You forgot how to make doors.");
            }
            else if (event.type === "monster-knockback") notice(event.spaces ? "The blast knocks the Vampire Mason back and stuns him!" : "The Vampire Mason is stunned!");
            else if (event.type === "recruit") {
                const joined = `${event.character.label || "A companion"} joined your party!`;
                ui.gameFocusStatus.textContent = joined;
                notice(event.monsterAppeared ? `${joined} The Vampire Mason is here.` : joined);
                if(event.character.skills?.includes("door-making")) notice("Wood can now make doors!");
                audio?.event?.("party");
                if(event.monsterAppeared) audio?.event?.("vampireAppearance");
            }
        }
        updateHud();
        updatePrompt();
    }
    function requestMove(direction) {
        if (blocked() || state.casting) return;
        const toX = state.player.x + Math.round(Math.cos(state.player.dir)) * direction;
        const toY = state.player.y + Math.round(Math.sin(state.player.dir)) * direction;
        if(Math.floor(toX) === Math.floor(scene.arrival.x) && state.player.y < scene.arrival.y && toY >= scene.arrival.y) {
            if(state.gameNow - state.portalHitAt >= 1000) {
                shake();
                state.portalHitAt = state.gameNow;
                state.portalNoticeAt = state.gameNow + 420;
            }
            return;
        }
        if (!world.isWalkable(toX, toY)) {
            if(world.exitBreached && !world.exitCreated && Math.floor(toX) === scene.exit.x && Math.floor(toY) === scene.exit.y) {
                if(state.gameNow - state.forceFieldHitAt >= 600) { shake(); state.forceFieldHitAt = state.gameNow; }
                notice("A force field prevents us from passing through!");
            }
            return;
        }
        ui.controlsHint.classList.add("faded");
        state.motion = { type: "move", start: state.gameNow, duration: MOVE_MS, fromX: state.player.x, fromY: state.player.y, toX, toY };
        audio?.step(world.nearBreakableWall({ x: toX, y: toY }));
    }
    function requestTurn(direction) {
        if (blocked() || state.casting) return;
        ui.controlsHint.classList.add("faded");
        state.motion = { type: "turn", start: state.gameNow, duration: TURN_MS, fromDir: state.player.dir, toDir: state.player.dir + direction * Math.PI / 2 };
    }
    function updateMotion() {
        const motion = state.motion;
        if (!motion) return;
        const amount = Math.min(1, (state.gameNow - motion.start) / motion.duration);
        const eased = standard.ease(amount);
        if (motion.type === "move") {
            state.player.x = motion.fromX + (motion.toX - motion.fromX) * eased;
            state.player.y = motion.fromY + (motion.toY - motion.fromY) * eased;
        } else {
            state.player.dir = motion.fromDir + (motion.toDir - motion.fromDir) * eased;
        }
        state.cameraBob = standard.cameraBob(motion.type, amount, reducedMotion);
        state.dirty = true;
        if (amount >= 1) {
            settleMotion(true);
            if (motion.type === "move") {
                handleEvents(world.enterCell(state.player));
                companions?.onMove(state.player);
            }
        }
    }
    function useSelectedItem() {
        if (blocked() || state.casting) return;
        if (state.selected === "supplies") {
            handleEvents([world.buildThreshold(state.player, state.gameNow)]);
            return;
        }
        const event = world.dropBomb(state.player, state.gameNow);
        if (!event) return;
        state.casting = { start: state.gameNow, bombId: event.bomb.id, x: event.bomb.x, y: event.bomb.y };
        audio?.drop();
        state.dirty = true;
        updateHud();
    }
    function interact() {
        if (blocked() || state.casting) return;
        if(world.doorAhead(state.player)) { handleEvents([world.toggleDoor(state.player, state.gameNow)]); return; }
        if(facingExit() && !world.exitBreached && !state.exitInspected) {
            state.exitInspected = true;
            notice("It seems blastable.");
            return;
        }
        const character = nearbyCharacter();
        if (character) talkTo(character);
        else useSelectedItem();
    }
    function facingExit() {
        return Math.floor(state.player.x) + Math.round(Math.cos(state.player.dir)) === scene.exit.x &&
            Math.floor(state.player.y) + Math.round(Math.sin(state.player.dir)) === scene.exit.y;
    }
    function mapChanged(open) {
        if(open && (state.locked || ui.dialogue.open || ui.partyDialog.open || world.hp <= 0 || world.completed || state.ending)) return false;
        if(open) pause();
        else { heldKeys.clear(); audio?.unlock(); }
        state.dirty = true;
        return true;
    }
    function placeParty() {
        if (!ui.partyDialog.open) return;
        const rect = ui.game.getBoundingClientRect?.();
        if (!rect) return;
        Object.assign(ui.partyDialog.style, {
            left: `${rect.left + rect.width / 2}px`, top: `${rect.top + rect.height / 2}px`,
            width: `${rect.width * 0.9}px`, maxHeight: `${rect.height * 0.9}px`
        });
        const portraitHeight = partyPortraits[0]?.portrait.getBoundingClientRect().height || 0;
        const labelsAndControls = ui.partyDialog.scrollHeight - portraitHeight + ui.partyDialog.clientTop * 2;
        const availableHeight = Math.floor(rect.height * 0.9 - labelsAndControls) - 2;
        ui.partyDialog.style.setProperty("--party-portrait-height", `${Math.max(32, Math.min(300, rect.height * 0.48, availableHeight))}px`);
    }
    function renderParty() {
        for (const { member, portrait } of partyPortraits) {
            const object = member.id === "beholder" ? companions.decorateBeholder(member, state.visualNow) : member;
            renderer.renderPortrait(portrait, object, images, state.visualNow);
        }
    }
    function closeParty(focus = true) {
        if (!ui.partyDialog.open) return;
        ui.partyDialog.close();
        ui.partyMeter.setAttribute("aria-expanded", "false");
        partyPortraits = [];
        heldKeys.clear();
        state.dirty = true;
        if (focus && !state.locked) { audio?.unlock(); canvas.focus({ preventScroll: true }); }
    }
    function toggleParty() {
        if (ui.partyDialog.open) { closeParty(); return; }
        if (state.locked || ui.dialogue.open || companions?.mapOpen || world.hp <= 0 || world.completed || state.ending) return;
        pause();
        const members = [
            ...(world.beholderFollowing && world.beholder ? [world.beholder] : []),
            ...world.party.map(id => world.characters.find(character => character.id === id)).filter(Boolean)
        ];
        ui.partyMembers.replaceChildren();
        partyPortraits = members.map(member => {
            const figure = document.createElement("figure");
            const portrait = document.createElement("canvas");
            portrait.width = 320; portrait.height = 360;
            portrait.setAttribute("aria-hidden", "true");
            const caption = document.createElement("figcaption");
            caption.textContent = member.label || "Companion";
            figure.dataset.memberId = member.id;
            figure.append(portrait, caption);
            ui.partyMembers.append(figure);
            return { member, portrait };
        });
        ui.partyEmpty.hidden = members.length > 0;
        renderParty();
        ui.partyDialog.showModal();
        ui.partyMeter.setAttribute("aria-expanded", "true");
        placeParty();
        ui.partyClose.focus({ preventScroll: true });
    }
    function pause() {
        heldKeys.clear();
        settleMotion(false);
        hidePassingCall();
        audio?.stop();
    }
    function requestClose() {
        runSerial++;
        closeParty(false);
        pause();
        if (embedded) window.parent.postMessage({ type: "professorbenjamin:dungeon-close", reason: world.completed && state.completion === "saved" ? "complete" : "exit" }, window.location.origin);
        else window.location.assign(state.learning?.role === "admin" ? "/teacher/dungeon" : "/");
    }
    function restart() {
        runSerial++;
        closeParty(false);
        hideDialogue(false);
        pause();
        statuses.clear(0);
        world.reset();
        Object.assign(state, {
            player: { ...(world.spawn || scene.spawn) }, casting: null, dirty: true, gameNow: 0, visualNow: 0,
            pickedUpBombs: false, selected: "bombs", completion: "idle", forceFieldHitAt: -Infinity, death: null, ending: null, exitInspected: false, portalHitAt: -Infinity, portalNoticeAt: null
        });
        ui.deathFade.classList.remove("visible");
        ui.game.classList.remove("death-impact", "ending-hallway");
        ui.buildStatus.hidden = true;
        ui.controlsHint.classList.add("faded");
        companions?.reset(state.player);
        updateHud();
        updatePrompt();
        showOpening();
    }
    async function completeDungeon() {
        if (["saving", "saved"].includes(state.completion)) return;
        if(!state.ending) {
            hideDialogue(false);
            statuses.clear();
            state.ending = { phase: "entering", startedAt: state.visualNow, fromY: state.player.y };
            ui.buildStatus.hidden = true;
            ui.game.classList.add("ending-hallway");
            updateHud();
        }
        pause();
        const serial = runSerial;
        if (state.learning?.role === "admin" || (!embedded && !state.learning)) {
            state.completion = "saved";
            showEnding();
            return;
        }
        const campaignId = Number(state.learning?.campaignId), chamberId = Number(state.learning?.currentId);
        state.completion = "saving";
        showEnding();
        try {
            if (!Number.isInteger(campaignId) || !Number.isInteger(chamberId)) throw new Error("Missing chamber");
            const response = await fetch("/api/dungeon/state", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "complete", campaignId, chamberId })
            });
            if (!response.ok) throw new Error(`Completion failed (${response.status})`);
            if(serial !== runSerial) return;
            state.completion = "saved";
        } catch {
            if(serial !== runSerial) return;
            state.completion = "error";
        }
        showEnding();
    }
    function showEnding() {
        if(state.ending?.phase !== "arrived") return;
        if(state.completion === "saving") showDialogue("", "Saving your progress...", [], "complete");
        else if(state.completion === "error") {
            showDialogue("", "Your progress could not be saved. Try again before leaving.", [
                { label: "TRY SAVING AGAIN", action: completeDungeon }, { label: "EXIT", action: requestClose }
            ], "complete");
        } else {
            showDialogue("", scene.ending.text, [
                { label: "PLAY AGAIN", action: restart }, { label: "EXIT", action: requestClose }
            ], "complete");
        }
    }
    function updateEnding() {
        const ending = state.ending;
        if(!ending) return;
        const elapsed = state.visualNow - ending.startedAt;
        if(ending.phase === "entering") {
            const amount = Math.min(1, elapsed / MOVE_MS);
            state.player.y = ending.fromY - standard.ease(amount);
            state.cameraBob = standard.cameraBob("move", amount, reducedMotion);
            state.dirty = true;
            if(amount >= 1) {
                ending.phase = "out";
                ending.startedAt = state.visualNow;
                ui.deathFade.classList.add("visible");
            }
        } else if(ending.phase === "out" && elapsed >= standard.JOURNEY_FADE_MS) {
            ending.phase = "arrived";
            showEnding();
        }
    }
    function applyLearningState(next) {
        if (!next || !Array.isArray(next.chambers)) return;
        const current = next.chambers.find((chamber) => Number(chamber.id) === Number(next.currentChamberId));
        state.learning = { campaignId: Number(next.campaign?.id), currentId: Number(next.currentChamberId), role: next.viewer?.role };
        companions?.setRole(next.viewer?.role);
        state.locked = Boolean(current && !current.unlocked);
        ui.game.classList.toggle("learning-locked", state.locked);
        ui.dungeonLockNotice.hidden = !state.locked;
        ui.dungeonProgressStatus.hidden = false;
        ui.movementControls.querySelectorAll("button").forEach((button) => { button.disabled = state.locked; });
        if (state.locked) { pause(); hideDialogue(false); closeParty(false); }
        updateHud();
    }
    function controlKey(event) {
        return { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyP: "p", Space: " ", Digit1: "1", Digit2: "2" }[event.code] || event.key.toLowerCase();
    }
    function handleKey(event) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const key = controlKey(event);
        if (!controlKeys.has(key)) return;
        const active = document.activeElement;
        if (!ui.game.contains(active) && !ui.dialogue.open && !ui.partyDialog.open && !companions?.mapOpen) return;
        if (ui.partyDialog.open) {
            if (["tab", "enter", " "].includes(key)) return;
            event.preventDefault();
            if (["p", "escape"].includes(key) && !event.repeat) closeParty();
            return;
        }
        if (ui.dialogue.open) {
            if (key === "tab") return;
            event.preventDefault();
            if (heldKeys.has(key) || event.repeat) return;
            heldKeys.add(key);
            audio?.unlock();
            if (key === "enter" || key === " ") {
                if(!dialogue.ready) { if(key === "enter") dialogue.reveal(); else dialogue.accelerate(); return; }
                const target = ui.dialogueActions.contains(active) ? active : ui.dialogueActions.querySelector("button");
                target?.click();
                heldKeys.add(key);
            } else if (key === "escape" && state.dialogueKind !== "death" && state.dialogueKind !== "complete") hideDialogue();
            else if (["arrowleft", "arrowright", "a", "d"].includes(key)) {
                const buttons = [...ui.dialogueActions.querySelectorAll("button")];
                const index = buttons.indexOf(active), step = key === "arrowleft" || key === "a" ? -1 : 1;
                buttons[(index + step + buttons.length) % buttons.length]?.focus();
            }
            return;
        }
        if(companions?.mapOpen) {
            if(["m", "escape"].includes(key)) {
                event.preventDefault();
                if(!event.repeat) companions.toggleMap();
            }
            return;
        }
        if(state.ending) { event.preventDefault(); return; }
        if (key === "p") {
            event.preventDefault();
            if (!event.repeat) toggleParty();
            return;
        }
        if(key === "m") {
            event.preventDefault();
            if(!event.repeat) companions?.toggleMap();
            return;
        }
        if (active !== canvas) {
            if (key === "escape") { event.preventDefault(); requestClose(); }
            return;
        }
        event.preventDefault();
        if (heldKeys.has(key) || event.repeat) return;
        heldKeys.add(key);
        audio?.unlock();
        if (state.locked) return;
        if (key === "escape") requestClose();
        else if (key === "w" || key === "arrowup") requestMove(1);
        else if (key === "s" || key === "arrowdown") requestMove(-1);
        else if (key === "a" || key === "arrowleft") requestTurn(-1);
        else if (key === "d" || key === "arrowright") requestTurn(1);
        else if (key === "tab") selectItem(state.selected === "bombs" ? "supplies" : "bombs");
        else if (key === "1") selectItem("bombs");
        else if (key === "2") selectItem("supplies");
        else if (key === "m") companions?.toggleMap();
        else interact();
    }
    function renderObjects() {
        const objects = [...world.objects.filter(object => object.kind !== "monster" || world.monsterAwake), ...world.characters.filter((character) => !world.party.includes(character.id)),
            ...world.bombs.filter(bomb => bomb.id !== state.casting?.bombId), ...world.effects];
        if (world.beholder && !world.beholderFollowing) objects.push(companions.decorateBeholder(world.beholder, state.visualNow));
        objects.push(...(companions?.renderObjects(state.visualNow) || []));
        if(!world.exitBreached) objects.push({ id: "exit-seal", kind: "exit-seal", label: "SEALED EXIT", x: scene.exit.x + 0.5, y: scene.exit.y + 1, height: 1, image: scene.exit.sealedImage, solid: false });
        if(world.monster?.building) {
            const build = world.monster.building;
            objects.push({ id: "masonry", kind: "masonry", label: "BRICK WALL", x: build.wall.x + 0.5, y: build.wall.y + 0.5,
                image: scene.exit.sealedImage, startedAt: build.startedAt, finishesAt: build.finishesAt, solid: false });
        }
        // Arrival is the same portal as the first encounter, not a completion gate.
        objects.push({ ...scene.arrival, id: "arrival-portal", kind: "portal", label: "ARRIVAL PORTAL", image: scene.arrival.frames[Math.floor(state.visualNow / 180) % 4], solid: false });
        return objects;
    }
    function frame(now) {
        const elapsed = state.lastFrame ? Math.min(100, now - state.lastFrame) : 0;
        state.lastFrame = now;
        if (!document.hidden && document.hasFocus() && !state.locked && !companions?.mapOpen) {
            state.visualNow += elapsed;
            state.dirty = true; // Idle floating and portal animation continue during dialogue.
        }
        const active = !document.hidden && document.hasFocus() && !state.locked && !ui.dialogue.open && !ui.partyDialog.open && !companions?.mapOpen && !state.ending && world.hp > 0 && !world.completed;
        updateDeath();
        updateEnding();
        if (active) {
            state.gameNow += elapsed;
            statuses.update(state.gameNow);
            if(state.portalNoticeAt !== null && state.gameNow >= state.portalNoticeAt) {
                state.portalNoticeAt = null;
                notice("This is a one way portal.");
            }
            updateMotion();
            if (world.bombs.length || world.monsterLoose) state.dirty = true;
            handleEvents(world.update(state.gameNow, state.player));
            if(world.construction) {
                const build = world.construction;
                statuses.push(`BUILDING DOOR · ${Math.min(99, Math.floor((state.gameNow - build.startedAt) / (build.finishesAt - build.startedAt) * 100))}%`, { key: "building", duration: Infinity });
                state.dirty = true;
            }
            if (state.casting) {
                state.dirty = true;
                if (state.gameNow - state.casting.start >= CAST_MS) { state.casting = null; updateHud(); }
            }
            if (world.bombs.length) state.dirty = true;
            if (!state.motion && !state.casting && document.activeElement === canvas) {
                if (heldKeys.has("w") || heldKeys.has("arrowup")) requestMove(1);
                else if (heldKeys.has("s") || heldKeys.has("arrowdown")) requestMove(-1);
            }
        }
        const music = !document.hidden && document.hasFocus() && !state.locked && !ui.partyDialog.open && !companions?.mapOpen && !state.ending && world.hp > 0 && !world.completed;
        audio?.sync?.({ fuse: active && world.bombs.some(bomb => bomb.phase === "lit"), building: active && Boolean(world.construction || (world.monster?.building && Math.hypot(world.monster.x - state.player.x, world.monster.y - state.player.y) < 6)), ambient: music && !world.monsterAwake, vampire: music && world.monsterAwake });
        if (state.callUntil && state.gameNow >= state.callUntil) {
            ui.passingCall.hidden = true;
            state.callUntil = 0;
            if(wallCall?.finished) wallCall = null;
        }
        companions?.update(state.player, state.gameNow);
        updatePrompt();
        placePassingCall();
        if (state.dirty) {
            renderer.render(state.player, state.cameraBob, renderObjects(), images, state.casting, state.gameNow, scene.bomb, state.visualNow);
            if (ui.partyDialog.open) renderParty();
            state.dirty = false;
        }
        requestAnimationFrame(frame);
    }

    document.title = scene.title;
    ui.game.setAttribute("aria-label", scene.title);
    window.DungeonUI.cornerControls?.({ exit: ui.exitButton, restart: ui.restartButton });
    window.DungeonUI.loadContext?.(applyLearningState).catch(() => {});
    ui.exitButton.hidden = !embedded;
    ui.exitButton.addEventListener("click", requestClose);
    ui.restartButton.addEventListener("click", () => {
        if (state.locked) return;
        showDialogue("Restart this run?", "Your party and supplies will reset, and the side passages will change.", [
            { label: "RESTART", action: restart },
            { label: "KEEP PLAYING", action: () => hideDialogue() }
        ]);
    });
    ui.dialogue.addEventListener("cancel", (event) => {
        event.preventDefault();
        if (state.dialogueKind !== "death" && state.dialogueKind !== "complete") hideDialogue();
    });
    ui.partyMeter.addEventListener("click", toggleParty);
    ui.partyClose.addEventListener("click", () => closeParty());
    ui.partyDialog.addEventListener("cancel", event => { event.preventDefault(); closeParty(); });
    function chooseInventory(item) {
        audio?.unlock();
        if (state.selected === item) useSelectedItem();
        else selectItem(item);
        canvas.focus({ preventScroll: true });
    }
    ui.bombSlot.addEventListener("click", () => chooseInventory("bombs"));
    ui.suppliesSlot.addEventListener("click", () => chooseInventory("supplies"));
    ui.interactButton.addEventListener("click", () => { audio?.unlock(); interact(); });
    ui.createExitButton.addEventListener("click", () => { audio?.unlock(); if (!blocked()) offerDoor(); });
    ui.movementControls.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button || state.locked) return;
        audio?.unlock();
        focusDungeon();
        const actions = { left: () => requestTurn(-1), right: () => requestTurn(1), forward: () => requestMove(1), backward: () => requestMove(-1) };
        actions[button.dataset.action]?.();
    });
    canvas.addEventListener("pointerdown", (event) => {
        if (event.isPrimary === false || event.button > 0) return;
        event.preventDefault();
        audio?.unlock();
        focusDungeon();
    });
    canvas.addEventListener("focus", () => {
        ui.gameFocusStatus.textContent = "Dungeon focused. Keyboard controls are active.";
        if (!state.openingShown) focusDungeon();
    });
    window.addEventListener("keydown", handleKey);
    window.addEventListener("keyup", (event) => heldKeys.delete(controlKey(event)));
    window.addEventListener("blur", pause);
    window.addEventListener("resize", placeParty);
    window.addEventListener("scroll", placeParty);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    window.addEventListener("message", (event) => {
        if (event.origin !== window.location.origin || event.source !== window.parent) return;
        if (event.data?.type === "professorbenjamin:theme") { state.theme = event.data.theme; renderer.applyTheme(state.theme); state.dirty = true; }
        if (event.data?.type === "professorbenjamin:focus") focusDungeon();
        if (event.data?.type === "professorbenjamin:dungeon-state") applyLearningState(event.data.state);
    });
    updateHud();
    if(!embedded && typeof fetch === "function") fetch("/api/auth/session", { cache: "no-store" }).then(response => response.ok ? response.json() : null).then(session => { if(!state.learning) companions?.setRole(session?.authenticated ? session.role : null); }).catch(() => {});
    companions?.reset(state.player);
    requestAnimationFrame(frame);
    if (!embedded) focusDungeon();
})();
