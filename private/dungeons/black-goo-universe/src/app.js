"use strict";
(() => {
    const standards = window.DungeonStandards;
    const speech = standards.speech;
    const world = window.GooWorld.create();
    const ids = ["game", "view", "progress", "interactButton", "notebookButton", "exitButton", "movement", "lockNotice", "panel", "panelTitle", "panelText", "terminalPanel", "terminalLog", "terminalForm", "spellInput", "whitePanel", "whiteStats", "whiteLog", "notebook", "spellList", "panelActions"];
    const ui = Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
    const dialogue = window.DungeonUI.dialogue({ panel: ui.panel, text: ui.panelText, actions: ui.panelActions,
        controls: [ui.terminalPanel, ui.whitePanel, ui.notebook], onReady: () => (state.panel === "terminal" ? ui.spellInput : ui.panelActions.querySelector("button"))?.focus() });
    const renderer = window.createGooRenderer(ui.view, world.map);
    const embedded = window.parent !== window;
    const state = { player: { ...world.spawn }, motion: null, cameraBob: 0, locked: embedded, openingShown: false, learning: null, saving: "idle", dirty: true, panel: "", focusRequested: false };
    const held = new Set();
    const images = new Map();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let terminalLines = ["BLACK_GOO waits for an exact spell. Enter HELP for syntax."];
    for (const group of Object.values(window.GOO_ASSETS)) {
        for (const path of Object.values(group)) {
            if (typeof path !== "string" || /^(?:[a-z]+:|\/|\\)/i.test(path) || path.split(/[\\/]/).includes("..")) continue;
            const image = new Image();
            images.set(path, image);
            image.onload = () => { state.dirty = true; };
            image.src = path;
        }
    }
    function pause() {
        held.clear();
        speech.stop();
        if (state.motion) {
            Object.assign(state.player, state.motion.from);
            state.motion = null;
            state.cameraBob = 0;
            state.dirty = true;
        }
    }
    function blocked() { return state.locked || ui.panel.open || world.completed || Boolean(state.motion); }
    function notebook() {
        ui.spellList.replaceChildren();
        window.GooWorld.spells.forEach((spell, index) => {
            const item = document.createElement("li");
            item.textContent = world.discovered.includes(index) ? spell : "Not discovered yet";
            ui.spellList.append(item);
        });
    }
    function hidePanel() {
        dialogue.stop();
        ui.panel.close();
        if (!state.locked) ui.view.focus({ preventScroll: true });
        update();
    }
    function showPanel(kind, title, text, actions = [{ label: "BACK TO DUNGEON", action: hidePanel }]) {
        pause();
        state.panel = kind;
        ui.panelTitle.textContent = title;
        ui.panelText.textContent = text;
        ui.terminalPanel.hidden = kind !== "terminal";
        ui.whitePanel.hidden = kind !== "white";
        ui.notebook.hidden = !["terminal", "notebook", "clue"].includes(kind);
        notebook();
        ui.panelActions.replaceChildren();
        for (const choice of actions) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = choice.label;
            button.addEventListener("click", choice.action);
            ui.panelActions.append(button);
        }
        if (!ui.panel.open) ui.panel.showModal();
        const speaker = kind === "terminal" ? "black-goo" : kind === "white" ? "white-goo" : "narrator";
        dialogue.show(kind === "white" ? `${text} ${ui.whiteLog.textContent}` : text, speaker);
        update();
    }
    function opening() {
        state.openingShown = true;
        showPanel("intro", "Black Gooey Universe", "Two goo creatures hold the exit shut. Explore the hall and rooms. Discover the black goo’s exact spells, then resolve the white goo through its visible controls. The exit lies at the north end of the hall.", [{ label: "ENTER THE DUNGEON", action: hidePanel }]);
    }
    function focus() {
        state.focusRequested = true;
        if (state.locked) return;
        if (!state.openingShown) opening();
        else if (ui.panel.open) (dialogue.ready ? (state.panel === "terminal" ? ui.spellInput : ui.panelActions.querySelector("button")) : ui.panel)?.focus();
        else ui.view.focus({ preventScroll: true });
    }
    function nearby() {
        return world.objects.map((object) => {
            const dx = object.x - state.player.x, dy = object.y - state.player.y;
            return { object, distance: Math.hypot(dx, dy), depth: dx * Math.cos(state.player.dir) + dy * Math.sin(state.player.dir), side: dx * -Math.sin(state.player.dir) + dy * Math.cos(state.player.dir) };
        }).filter(({ object, distance, depth, side }) => {
            if (distance > 1.65 || depth < 0.1 || Math.abs(side) > 0.65) return false;
            for (let step = 0.1; step < 1; step += 0.1) if (world.map[Math.floor(state.player.y + (object.y - state.player.y) * step)]?.[Math.floor(state.player.x + (object.x - state.player.x) * step)] === "#") return false;
            return true;
        }).sort((left, right) => left.distance - right.distance)[0]?.object;
    }
    function update() {
        window.DungeonUI.health(document.getElementById("health"), 5);
        ui.progress.textContent = `SEALS: ${Number(world.blackResolved) + Number(world.whiteResolved)} / 2 · SPELLS: ${world.discovered.length} / 3`;
        ui.lockNotice.hidden = !state.locked;
        ui.notebookButton.disabled = state.locked;
        for (const button of ui.movement.querySelectorAll("button")) button.disabled = state.locked || world.completed;
        const object = blocked() ? null : nearby();
        ui.interactButton.hidden = !object;
        if (object) ui.interactButton.textContent = `${object.kind === "clue" ? "READ" : object.kind === "exit" ? "USE" : "APPROACH"} ${object.label} · ENTER`;
        if (!ui.whitePanel.hidden) {
            ui.whiteStats.textContent = `Goo charge: ${world.white.charge}/3 · Your stability: ${world.white.stability}/3 · ${world.white.guarded ? "Protected: the next Cast is safe." : "A splash follows your next Cast. Block first to prevent damage."}`;
            for (const button of ui.whitePanel.querySelectorAll("button")) button.disabled = world.whiteResolved || state.locked;
        }
        state.dirty = true;
    }
    function interact() {
        if (blocked()) return;
        const object = nearby();
        if (!object) return;
        if (object.kind === "clue") {
            const spell = world.discover(object.spell);
            showPanel("clue", object.label, `The inscription reads: ${spell}. It has been copied into your notebook.`);
        } else if (object.id === "black") {
            ui.terminalLog.textContent = terminalLines.join("\n\n");
            showPanel("terminal", "Black goo · exact spells", "Its surface is a terminal. It responds to precise words, spelling, and sequence.");
        } else if (object.id === "white") {
            ui.whiteLog.textContent = world.whiteResolved ? "The white goo is already settled." : "Block, then Cast for a safe opening. Calm restores stability. Three casts dissolve the goo’s charge.";
            showPanel("white", "White goo · visible controls", "Its surface offers actions. Every button tells you what it will do.");
        } else if (object.id === "exit") {
            const result = world.leave();
            if (result.ok) complete();
            else showPanel("message", "Two seals remain", result.text);
        }
        update();
    }
    function move(direction) {
        if (blocked()) return;
        const x = state.player.x + Math.round(Math.cos(state.player.dir)) * direction;
        const y = state.player.y + Math.round(Math.sin(state.player.dir)) * direction;
        if (!world.canWalk(x, y)) return;
        window.DungeonAudio?.step();
        state.motion = { type: "move", from: { ...state.player }, to: { ...state.player, x, y }, start: performance.now(), duration: reduceMotion ? 1 : standards.MOVE_MS };
    }
    function turn(direction) {
        if (blocked()) return;
        state.motion = { type: "turn", from: { ...state.player }, to: { ...state.player, dir: state.player.dir + Math.PI / 2 * direction }, start: performance.now(), duration: reduceMotion ? 1 : standards.TURN_MS };
    }
    function closeDungeon() {
        pause();
        if (embedded) window.parent.postMessage({ type: "professorbenjamin:dungeon-close", reason: world.completed && state.saving === "saved" ? "complete" : "exit" }, window.location.origin);
        else window.location.reload();
    }
    async function complete() {
        if (["saving", "saved"].includes(state.saving)) return;
        pause();
        if (state.learning?.role === "admin" || (!embedded && !state.learning)) {
            state.saving = "saved";
            showPanel("complete", "Both seals dissolved", "You reached the same goal through two different interfaces. One demanded an exact remembered spell; the other displayed the available actions.", [{ label: embedded ? "CONTINUE" : "PLAY AGAIN", action: closeDungeon }]);
            return;
        }
        state.saving = "saving";
        showPanel("complete", "Both seals dissolved", "Saving your progress…", []);
        try {
            const { campaignId, chamberId } = state.learning || {};
            if (!Number.isInteger(campaignId) || campaignId < 1 || !Number.isInteger(chamberId) || chamberId < 1) throw new Error("Missing chamber");
            const response = await fetch("/api/dungeon/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "complete", campaignId, chamberId }) });
            if (!response.ok) throw new Error("Progress save failed");
            state.saving = "saved";
            showPanel("complete", "Both seals dissolved", "Your progress is saved.", [{ label: "CONTINUE", action: closeDungeon }]);
        } catch {
            state.saving = "error";
            showPanel("complete", "Both seals dissolved", "Progress could not be saved. Retry before leaving.", [{ label: "TRY SAVING AGAIN", action: complete }, { label: "EXIT", action: closeDungeon }]);
        }
    }
    function learning(next) {
        if (!next || !Array.isArray(next.chambers)) return;
        const current = next.chambers.find((item) => Number(item.id) === Number(next.currentChamberId));
        state.learning = { campaignId: Number(next.campaign?.id), chamberId: Number(next.currentChamberId), role: next.viewer?.role };
        state.locked = next.viewer?.role !== "admin" && (!current || !current.unlocked);
        if (state.locked) { pause(); ui.panel.close(); }
        update();
        if (!state.locked && state.focusRequested) focus();
    }
    function assignImages() {
        for (const object of world.objects) {
            const group = window.GOO_ASSETS[object.kind === "clue" ? "inscription" : object.id];
            if (object.kind === "exit") object.image = group?.[world.blackResolved && world.whiteResolved ? "open" : "sealed"];
            else object.image = group?.[object.resolved ? "resolved" : "idle"] || group?.idle;
        }
    }
    window.DungeonUI.fontReady.then(() => { state.dirty = true; });
    function frame(now) {
        window.DungeonAudio?.sync({ ambient: !document.hidden && document.hasFocus() && !state.locked && !world.completed });
        if (!document.hidden && document.hasFocus()) {
            const motion = state.motion;
            if (motion) {
                const amount = Math.min(1, (now - motion.start) / motion.duration);
                const eased = standards.ease(amount);
                state.cameraBob = standards.cameraBob(motion.type, amount, reduceMotion);
                for (const field of ["x", "y", "dir"]) state.player[field] = motion.from[field] + (motion.to[field] - motion.from[field]) * eased;
                state.dirty = true;
                if (amount === 1) { state.motion = null; state.cameraBob = 0; update(); }
            }
            if (!blocked() && document.activeElement === ui.view) {
                if (held.has("w") || held.has("arrowup")) move(1);
                else if (held.has("s") || held.has("arrowdown")) move(-1);
                else if (held.has("a") || held.has("arrowleft")) turn(-1);
                else if (held.has("d") || held.has("arrowright")) turn(1);
            }
        }
        if (state.dirty) {
            assignImages();
            renderer.render(state.player, world.objects, images, now, state.cameraBob);
            state.dirty = false;
        }
        requestAnimationFrame(frame);
    }
    ui.terminalForm.addEventListener("submit", (event) => {
        event.preventDefault();
        if (state.locked) return;
        const text = ui.spellInput.value;
        const result = world.command(text);
        dialogue.show(result.text, "black-goo");
        terminalLines = [...terminalLines, `> ${text}\n${result.ok ? "" : "ERROR: "}${result.text}`].slice(-14);
        ui.terminalLog.textContent = terminalLines.join("\n\n");
        ui.terminalLog.scrollTop = ui.terminalLog.scrollHeight;
        ui.spellInput.value = "";
        update();
    });
    ui.whitePanel.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-white]");
        if (!button || state.locked) return;
        ui.whiteLog.textContent = world.act(button.dataset.white).text;
        dialogue.show(ui.whiteLog.textContent, "white-goo");
        update();
    });
    ui.panel.addEventListener("cancel", (event) => {
        event.preventDefault();
        if (state.panel !== "complete") hidePanel();
    });
    ui.panel.addEventListener("close", () => speech.stop());
    ui.notebookButton.addEventListener("click", () => {
        if (!state.locked) showPanel("notebook", "Spell notebook", "Exact words matter to the black goo. The white goo displays its actions directly.");
    });
    ui.interactButton.addEventListener("click", interact);
    ui.exitButton.hidden = !embedded;
    ui.exitButton.addEventListener("click", closeDungeon);
    ui.movement.addEventListener("click", (event) => {
        const action = event.target.closest("button[data-action]")?.dataset.action;
        if (!action) return;
        focus();
        ({ forward: () => move(1), backward: () => move(-1), left: () => turn(-1), right: () => turn(1) })[action]?.();
    });
    ui.view.addEventListener("pointerdown", (event) => { if (event.button === 0) focus(); });
    ui.view.addEventListener("focus", () => { if (!state.openingShown && !state.locked) opening(); });
    window.addEventListener("keydown", (event) => {
        speech.unlock();
        // The terminal and dialog controls keep normal text entry and native keys.
        if (ui.panel.open || document.activeElement !== ui.view || event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key.toLowerCase();
        if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) { event.preventDefault(); held.add(key); }
        if (["enter", " "].includes(key)) { event.preventDefault(); if (!event.repeat) interact(); }
        if (key === "escape") { event.preventDefault(); if (embedded) closeDungeon(); }
    });
    window.addEventListener("keyup", (event) => held.delete(event.key.toLowerCase()));
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    window.addEventListener("message", (event) => {
        if (event.source !== window.parent || event.origin !== window.location.origin) return;
        if (event.data?.type === "professorbenjamin:theme") { renderer.applyTheme(event.data.theme); state.dirty = true; }
        if (event.data?.type === "professorbenjamin:focus") focus();
        if (event.data?.type === "professorbenjamin:dungeon-state") learning(event.data.state);
    });
    window.DungeonUI.loadContext?.(learning).catch(() => {});
    update();
    requestAnimationFrame(frame);
    if (!embedded) focus();
})();
