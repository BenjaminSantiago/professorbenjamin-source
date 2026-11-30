"use strict";

(function() {
    const standards = window.DungeonStandards;
    const speech = standards.speech;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const $ = id => document.getElementById(id);
    const embedded = window.parent !== window;
    const routeCampaign = /^\/api\/dungeon\/assets\/campaigns\/(\d+)\/roguelike\//.exec(window.location.pathname);
    const requiresTracking = embedded || Boolean(routeCampaign);
    const canvas = $("view"), modal = $("dialogue"), images = new Map();
    const dialogue = window.DungeonUI.dialogue({ panel: modal, text: $("dialogueText"), actions: $("dialogueActions"),
        onReady: () => (modal.querySelector("button:not([hidden]):not(:disabled)") || modal).focus() });
    const state = { world: null, renderer: null, camera: null, cameraBob: 0, motion: null, campaignId: routeCampaign ? Number(routeCampaign[1]) : null, role: null, runId: null, tracked: false, busy: false, saving: false, saved: false, started: false, theme: null };
    const directions = { w: "forward", arrowup: "forward", s: "backward", arrowdown: "backward", a: "left", arrowleft: "left", d: "right", arrowright: "right", "1": "attack", " ": "attack", enter: "attack", "2": "spell", "3": "guard", "4": "heal" };

    function show(title, text, speaker = "narrator") {
        finishMotion();
        $("dialogueTitle").textContent = title;
        $("dialogueText").textContent = text;
        if(!modal.open) modal.showModal();
        dialogue.show(text, speaker);
    }
    function focus() { if(modal.open) (dialogue.ready ? (modal.querySelector("button:not([hidden]):not(:disabled)") || modal) : modal).focus(); else canvas.focus({ preventScroll: true }); }
    function closeModal() { dialogue.stop(); if(modal.open) modal.close(); focus(); }
    function narrate(text, speaker = "narrator") { $("log").textContent = text; speech.say(text, speaker); }
    // Gameplay commits one turn immediately. Only this separate camera is animated,
    // so rendering never moves enemies or replays a combat/pickup action.
    function finishMotion() {
        if(!state.motion) return;
        state.camera = { ...state.world.player };
        state.motion = null;
        state.cameraBob = 0;
        render();
    }
    function animate(now, expectedMotion) {
        const motion = state.motion;
        if(!motion || motion !== expectedMotion) return;
        const amount = Math.min(1, Math.max(0, (now - motion.start) / motion.duration));
        const eased = standards.ease(amount);
        for(const field of ["x", "y", "dir"]) state.camera[field] = motion.from[field] + (motion.to[field] - motion.from[field]) * eased;
        state.cameraBob = standards.cameraBob(motion.type, amount, reduceMotion);
        if(amount === 1) { state.motion = null; state.cameraBob = 0; }
        render();
        if(state.motion) requestAnimationFrame(time => animate(time, motion));
    }
    function pause() { finishMotion(); speech.stop(); }
    function status(text) { $("runStatus").textContent = text; }
    function saveStatus(text) {
        $("saveStatus").textContent = text;
        if(modal.open && state.saved) dialogue.show(`${dialogue.text} ${text}`, "narrator");
    }
    function setControls(disabled) {
        document.querySelectorAll("[data-action], #inspect").forEach(button => { button.disabled = disabled; });
    }
    async function request(body) {
        const response = await fetch("/api/dungeon/play", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const data = await response.json().catch(() => ({}));
        if(!response.ok) throw new Error(data.error || data.reason || "This expedition is not available.");
        return data;
    }
    async function startRun() {
        speech.unlock();
        if(state.busy || state.saving || (state.runId && !state.saved)) return;
        if(requiresTracking && !state.campaignId) { show("Waiting for class access", "Open this expedition from its class page after your teacher activates free play."); return; }
        state.busy = true;
        $("start").disabled = true;
        $("saveStatus").textContent = "";
        try {
            let data = null;
            if(requiresTracking) data = await request({ action: "start", campaignId: state.campaignId, mode: "roguelike" });
            const seed = Number.isFinite(Number(data?.seed)) ? Number(data.seed) : Math.floor(Math.random() * 4294967296);
            state.runId = data?.run?.id || null;
            state.tracked = Boolean(state.runId && data?.tracked !== false);
            state.saved = false;
            state.started = true;
            state.world = window.RoguelikeWorld.create(seed);
            state.camera = { ...state.world.player };
            state.cameraBob = 0;
            state.motion = null;
            state.renderer = window.createRoguelikeRenderer(canvas, state.world.map);
            if(state.theme) state.renderer.applyTheme(state.theme);
            $("start").hidden = true;
            $("resume").hidden = false;
            $("retrySave").hidden = true;
            setControls(false);
            status(state.tracked ? "CLASS EXPEDITION · Results pending teacher review" : requiresTracking ? "TEACHER PREVIEW · No student result recorded" : "LOCAL DEMO · No credit or result recorded");
            closeModal();
            narrate("Recover three relics, then return to the stairs. Enemies act when you act.");
            render();
        } catch(error) {
            show("Expedition unavailable", error.message);
            status("Teacher activation is required before student play.");
        } finally { state.busy = false; $("start").disabled = false; }
    }
    async function saveResult() {
        if(!state.world?.outcome || state.saving || state.saved) return;
        if(!state.tracked) { state.saved = true; saveStatus("Preview result only. No extra credit awarded."); return; }
        state.saving = true;
        $("start").disabled = true;
        $("retrySave").hidden = true;
        saveStatus("Saving expedition result…");
        try {
            const world = state.world;
            const data = await request({ action: "finish", campaignId: state.campaignId, runId: state.runId, score: world.score, outcome: world.outcome, stats: { turns: world.turns, kills: world.kills, relics: world.relics } });
            state.saved = true;
            saveStatus(data.note || "Result saved. Extra credit remains pending teacher review.");
            status("RESULT SAVED · Extra credit pending teacher review");
        } catch(error) {
            saveStatus(`Result has not been saved: ${error.message}`);
            $("retrySave").hidden = false;
        } finally { state.saving = false; $("start").disabled = !state.saved; }
    }
    function endRun() {
        const world = state.world;
        setControls(true);
        show(world.outcome === "escaped" ? "Expedition complete" : world.outcome === "abandoned" ? "Expedition ended" : "You fell in the dungeon", `Score: ${world.score}\nRelics: ${world.relics}/3 · Enemies defeated: ${world.kills} · Turns: ${world.turns}\nStart another expedition for a new dungeon.`);
        $("start").textContent = "NEW EXPEDITION";
        $("start").hidden = false;
        $("resume").hidden = true;
        saveResult();
    }
    function act(action) {
        if(!state.started || state.busy || state.motion || modal.open || state.world.outcome) return;
        const from = { ...state.world.player };
        const events = state.world.act(action);
        const to = { ...state.world.player };
        const type = from.x !== to.x || from.y !== to.y ? "move" : from.dir !== to.dir ? "turn" : null;
        if(type === "move") window.DungeonAudio?.step();
        if(type && !state.world.outcome) {
            state.camera = { ...from };
            state.motion = { type, from, to, start: performance.now(), duration: reduceMotion ? 1 : type === "move" ? standards.MOVE_MS : standards.TURN_MS };
            const motion = state.motion;
            requestAnimationFrame(time => animate(time, motion));
        } else {
            state.camera = to;
        }
        const descriptions = events.map(event => event.text).filter(Boolean);
        if(descriptions.length) narrate(descriptions.join(" "));
        if(events.some(event => event.type === "damage")) {
            $("game").classList.remove("hurt");
            requestAnimationFrame(() => $("game").classList.add("hurt"));
        }
        render();
        if(state.world.outcome) endRun();
    }
    window.DungeonUI.fontReady.then(() => { if(state.world) render(); });
    function renderMap() {
        const world = state.world, context = $("map").getContext("2d"), size = 10;
        context.fillStyle = "#030508";
        context.fillRect(0, 0, 230, 230);
        for(let y = 0; y < world.map.length; y += 1) for(let x = 0; x < world.map[y].length; x += 1) {
            if(!world.visited.has(`${x},${y}`)) continue;
            context.fillStyle = world.map[y][x] === "#" ? "#314454" : "#a5c0bc";
            context.fillRect(x * size, y * size, size - 1, size - 1);
        }
        for(const object of world.renderObjects()) {
            if(!world.visited.has(`${Math.floor(object.x)},${Math.floor(object.y)}`)) continue;
            context.fillStyle = object.kind === "relic" ? "#fff238" : object.kind === "exit" ? "#00d9ff" : world.enemies.some(enemy => enemy.id === object.id) ? "#ff2bd6" : "#ffffff";
            context.fillRect(Math.floor(object.x) * size + 2, Math.floor(object.y) * size + 2, 6, 6);
        }
        const x = world.player.x * size, y = world.player.y * size;
        context.save(); context.translate(x, y); context.rotate(world.player.dir);
        context.beginPath(); context.moveTo(6, 0); context.lineTo(-4, -4); context.lineTo(-4, 4); context.closePath(); context.fillStyle = "#00ffff"; context.fill(); context.restore();
    }
    function render() {
        if(!state.world) return;
        const world = state.world;
        const now = performance.now();
        const art = window.ROGUELIKE_ART || {};
        const objects = world.renderObjects().map(object => {
            const frames = (art.enemies?.[object.kind] || art.items?.[object.kind])?.idle || [];
            return frames.length ? { ...object, image: frames[Math.floor(now / (art.idleFrameMs || 400)) % frames.length] } : object;
        });
        state.renderer.render(state.camera || world.player, state.cameraBob, objects, images, null, now, {});
        window.DungeonUI.health($("health"), world.hp, world.maxHp);
        $("mana").textContent = `MANA ${world.mana}/${world.maxMana}`;
        $("relics").textContent = `RELICS ${world.relics}/3`;
        $("score").textContent = `SCORE ${world.score}`;
        $("heal").textContent = `POTION [4] · ${world.potions}`;
        if(!$("map").hidden) renderMap();
    }
    function toggleMap() { $("map").hidden = !$("map").hidden; $("mapButton").setAttribute("aria-pressed", String(!$("map").hidden)); render(); }
    function inspect() {
        if(!state.world || state.motion || modal.open) return;
        const text = state.world.inspect();
        const speaker = /^(PROWLER|WARDEN|HEXER)\b/.exec(text)?.[1].toLowerCase() || "narrator";
        narrate(text, speaker);
        focus();
    }
    async function leave() {
        if(state.busy || state.saving) return;
        pause();
        if(state.world && !state.world.outcome) { state.world.abandon(); await saveResult(); }
        if(state.tracked && !state.saved) { endRun(); return; }
        if(embedded) window.parent.postMessage({ type: "professorbenjamin:dungeon-close", reason: "exit" }, window.location.origin);
        else if(state.world) endRun();
    }
    $("start").addEventListener("click", startRun);
    $("resume").addEventListener("click", closeModal);
    $("retrySave").addEventListener("click", saveResult);
    $("leave").addEventListener("click", leave);
    $("mapButton").addEventListener("click", () => { toggleMap(); focus(); });
    $("inspect").addEventListener("click", inspect);
    $("help").addEventListener("click", () => {
        show("How to explore", "W/S or ↑/↓ move. A/D or ←/→ turn.\n1 / Space: sword (2 damage, adjacent).\n2: bolt (3 damage, 2 mana, straight line).\n3: guard (blocks 2 damage, restores 1 mana).\n4: potion (restores 6 HP). E: inspect. M: map.\nTurning and inspecting cost no turns. Collect three relics, then walk onto the starting stairs. Each run is different.");
    });
    document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => { act(button.dataset.action); focus(); }));
    canvas.addEventListener("pointerdown", focus);
    document.addEventListener("keydown", event => {
        speech.unlock();
        if(modal.open) return;
        if(event.target instanceof Element && event.target.closest("button, input, textarea, select")) return;
        const key = event.key.toLowerCase();
        if(event.ctrlKey || event.metaKey || event.altKey) return;
        if(directions[key] || ["e", "m", "escape"].includes(key)) event.preventDefault();
        if(event.repeat) return;
        if(directions[key]) act(directions[key]);
        else if(key === "e") inspect();
        else if(key === "m") toggleMap();
        else if(key === "escape") leave();
    });
    modal.addEventListener("cancel", event => { event.preventDefault(); if(state.started && !state.world?.outcome) closeModal(); });
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", () => { if(document.hidden) pause(); });
    function applyLearningState(data) {
        const campaignId = Number(data?.campaign?.id);
        if(Number.isSafeInteger(campaignId) && campaignId > 0) state.campaignId = campaignId;
        state.role = data?.viewer?.role || null;
        if(!state.started) {
            $("start").disabled = !state.campaignId;
            status(state.role === "admin" ? "TEACHER PREVIEW" : "Teacher activation is checked when the expedition starts.");
        }
    }
    window.addEventListener("message", event => {
        if(event.origin !== window.location.origin || event.source !== window.parent) return;
        if(event.data?.type === "professorbenjamin:focus") focus();
        if(event.data?.type === "professorbenjamin:theme") {
            state.theme = event.data.theme;
            const colors = Array.isArray(state.theme?.colors) ? state.theme.colors : [];
            for(const [name, value] of [["--bg", state.theme?.background], ["--fg", state.theme?.foreground], ["--cyan", colors[0]], ["--pink", colors[1]], ["--yellow", colors[2]]]) {
                if(typeof value === "string" && /^#[a-f0-9]{3}(?:[a-f0-9]{3})?$/i.test(value)) document.documentElement.style.setProperty(name, value);
            }
            state.renderer?.applyTheme(state.theme);
            render();
        }
        if(event.data?.type === "professorbenjamin:dungeon-state") {
            applyLearningState(event.data.state);
        }
    });
    let animatedArt = false;
    for(const entry of [...Object.values(window.ROGUELIKE_ART?.enemies || {}), ...Object.values(window.ROGUELIKE_ART?.items || {})]) {
        const frames = entry.idle || [];
        if(frames.length > 1) animatedArt = true;
        for(const path of frames) {
            if(typeof path !== "string" || !/^assets\/[a-z0-9_./-]+\.png$/i.test(path) || path.split("/").includes("..")) continue;
            const image = new Image();
            images.set(path, image);
            image.onload = render;
            image.src = path;
        }
    }
    if(animatedArt) window.setInterval(() => { if(!document.hidden && state.started && !modal.open) render(); }, window.ROGUELIKE_ART.idleFrameMs || 400);
    $("start").disabled = requiresTracking && !state.campaignId;
    window.DungeonUI.loadContext?.(applyLearningState).catch(() => {});
    setControls(true);
    window.DungeonUI.health($("health"), 5);
    $("start").textContent = requiresTracking ? "START EXPEDITION" : "START LOCAL DEMO";
    status(requiresTracking ? "Teacher activation is checked before play." : "LOCAL DEMO · No credit or result recorded");
    show("Dungeon Expeditions", "Recover three relics and return to the starting stairs.\nEach expedition has a new layout. Enemies act when you act; turning and inspecting are free.\nClass expedition results can be saved after your teacher enables free play. Extra credit requires teacher review.");
})();
