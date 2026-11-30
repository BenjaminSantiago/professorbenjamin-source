/* Teacher workbench for shared dungeon sound settings and uploaded clips. */
(() => {
    "use strict";
    const audio = window.DungeonAudio;
    if (!audio || !document.getElementById("soundLabHost")) return;

    const labels = { footstep: "Footstep", npc: "NPC call · background noise", drop: "Bomb dropped", explosion: "Bomb explosion", pickup: "Item pickup", party: "Party joins · celebration", opening: "Secret opening · mystery", fuse: "Bomb fuse · hiss", building: "Door building · hammer and saw", doorAttack: "Door hit - close", doorAttackNear: "Door hit - nearer", doorAttackFar: "Door hit - far", vampireAppearance: "Vampire Mason appears - stinger", ambient: "Exploration music - calm", vampire: "Vampire Mason music - escape" };

    const dialog = document.createElement("section");
    dialog.id = "soundLab";
    dialog.setAttribute("aria-labelledby", "soundLabTitle");
    dialog.innerHTML = `
        <header class="sound-lab-header"><div><p class="sound-lab-eyebrow">SHARED DUNGEON AUDIO</p><h2 id="soundLabTitle">Sound lab</h2></div></header>
        <p class="sound-lab-intro">Choose a dungeon moment, tune its generated sound or upload an audio file, then preview and save. Music files use the volume control; envelope and filter controls apply to generated noise.</p>
        <label class="sound-lab-assignment">Assign to <select id="soundLabEvent">${Object.entries(labels).map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}</select></label>
        <label><input type="checkbox" data-enabled checked> Enable this sound</label>
        <p id="soundLabEventNote" class="sound-lab-note"></p>
        <figure class="sound-lab-envelope"><svg viewBox="0 0 420 84" aria-label="Volume envelope" role="img"><path class="sound-lab-axis" d="M 8 8 V 76 H 412"/><path id="soundLabEnvelope"/></svg><figcaption>Attack → hold → decay</figcaption></figure>
        <div class="sound-lab-fields">
            <label for="soundLabDuration">Duration <output data-output="duration"></output></label><input id="soundLabDuration" data-field="duration" type="range" min="0.04" max="3" step="0.005">
            <label for="soundLabAttack">Attack <output data-output="attack"></output></label><input id="soundLabAttack" data-field="attack" type="range" min="0" max="1" step="0.005">
            <label for="soundLabDecay">Decay <output data-output="decay"></output></label><input id="soundLabDecay" data-field="decay" type="range" min="0.005" max="3" step="0.005">
            <label for="soundLabCurve">Decay curve <output data-output="curve"></output></label><input id="soundLabCurve" data-field="curve" type="range" min="0.2" max="5" step="0.1">
            <label for="soundLabFilter">Filter</label><select id="soundLabFilter" data-field="filterType"><option value="lowpass">Low pass · soften highs</option><option value="bandpass">Band pass · narrow texture</option><option value="highpass">High pass · remove bass</option></select>
            <label for="soundLabFrequency">Filter frequency <output data-output="frequency"></output></label><input id="soundLabFrequency" data-field="frequency" type="range" min="40" max="12000" step="10">
            <label for="soundLabGain">Volume <output data-output="gain"></output></label><input id="soundLabGain" data-field="gain" type="range" min="0" max="0.6" step="0.001">
        </div>
        <div class="sound-lab-actions"><button type="button" data-preview>▶ Preview</button><button type="button" data-save>Save to this moment</button><button type="button" data-reset>Reset sound</button></div>
        <div class="sound-lab-exports"><button type="button" data-json>Export preset JSON</button><button type="button" data-import>Import preset JSON</button><button type="button" data-wav>Export sound WAV</button><input type="file" data-import-file accept=".json,application/json" hidden></div>
        <div class="sound-lab-exports"><label>Audio file (MP3, WAV, OGG or M4A, up to 20 MB)<input type="file" data-audio-file accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.ogg,.m4a"></label><button type="button" data-remove-audio>Use generated sound</button></div>
        <p id="soundLabClip" class="sound-lab-note"></p>
        <p id="soundLabStatus" class="sound-lab-status" role="status">Teacher saves apply to all dungeon players. Music stays silent until an audio file is uploaded.</p>
    `;
    document.getElementById("soundLabHost").append(dialog);
    const selector = dialog.querySelector("#soundLabEvent");
    const status = dialog.querySelector("#soundLabStatus");
    const fields = [...dialog.querySelectorAll("[data-field]")];
    let selected = "explosion";
    let draft = audio.getPresets()[selected];
    let previewTimer = null;

    function update() {
        draft = audio.validatePreset(draft);
        selector.value = selected;
        dialog.querySelector("[data-enabled]").checked = draft.enabled !== false;
        dialog.querySelector("#soundLabClip").textContent = audio.getClips()[selected]?.name || (["ambient", "vampire"].includes(selected) ? "No music track uploaded." : "Using the generated sound.");
        for (const input of fields) {
            const field = input.dataset.field;
            if (field === "attack") input.max = String(draft.duration - 0.005);
            if (field === "decay") input.max = String(draft.duration - draft.attack);
            input.value = draft[field];
            const output = dialog.querySelector(`[data-output="${field}"]`);
            if (!output) continue;
            output.textContent = field === "frequency" ? `${Math.round(draft[field])} Hz`
                : field === "gain" ? `${Math.round(draft[field] * 100)}%`
                : field === "curve" ? `${draft[field].toFixed(1)}`
                : `${Math.round(draft[field] * 1000)} ms`;
        }
        dialog.querySelector("#soundLabEventNote").textContent = selected === "npc"
            ? "This edits the quiet noise behind an NPC call. The spoken voice stays the same."
            : `Saving replaces the sound for: ${labels[selected]}.`;
        const points = [];
        for (let index = 0; index <= 80; index += 1) {
            const time = draft.duration * index / 80;
            const attack = draft.attack > 0 ? Math.min(1, time / draft.attack) : 1;
            const decay = Math.min(1, (draft.duration - time) / draft.decay) ** draft.curve;
            points.push(`${index ? "L" : "M"} ${8 + 404 * index / 80} ${76 - 65 * attack * decay}`);
        }
        dialog.querySelector("#soundLabEnvelope").setAttribute("d", points.join(" "));
    }

    function announce(message) { status.textContent = message; }
    window.addEventListener("keydown", event => {
        if(event.key === "Escape") audio.stop();
    });
    selector.addEventListener("change", () => {
        audio.stop();
        selected = selector.value;
        draft = audio.getPresets()[selected];
        update();
        announce(`Editing ${labels[selected].toLowerCase()}. Save to apply your changes.`);
    });
    for (const input of fields) {
        input.addEventListener("input", () => {
            const field = input.dataset.field;
            draft[field] = field === "filterType" ? input.value : Number(input.value);
            update();
            announce("Unsaved changes. Preview to listen, then save to apply.");
        });
    }
    dialog.querySelector("[data-preview]").addEventListener("click", async () => {
        clearTimeout(previewTimer);
        audio.stop();
        const ready = await audio.unlock();
        if (!ready) return;
        audio.setPreset(selected, draft);
        if(["ambient", "vampire", "fuse", "building"].includes(selected)) {
            audio.sync({ ambient: selected === "ambient", vampire: selected === "vampire", fuse: selected === "fuse", building: selected === "building" });
            previewTimer = window.setTimeout(() => audio.stop(), 6000);
        } else audio.event(selected);
        announce(`Previewing ${labels[selected].toLowerCase()}.`);
    });
    dialog.querySelector("[data-save]").addEventListener("click", async () => {
        try {
            const result = await audio.savePreset(selected, draft);
            draft = result.preset; update();
            announce(`Saved ${labels[selected].toLowerCase()} for every player.`);
        } catch(error) { announce(error.message); }
    });
    dialog.querySelector("[data-reset]").addEventListener("click", async () => {
        const result = audio.resetPreset(selected);
        if (!result) return;
        draft = result.preset;
        update();
        try { await audio.savePreset(selected, draft, true); update(); announce("Original generated sound restored for every player."); }
        catch(error) { announce(error.message); }
    });

    function download(blob, extension, eventId = selected) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `dungeon-${eventId}.${extension}`;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    dialog.querySelector("[data-json]").addEventListener("click", () => {
        const json = JSON.stringify({ version: 1, event: selected, preset: audio.validatePreset(draft) }, null, 2);
        download(new Blob([json], { type: "application/json" }), "json");
        announce("Preset exported. It includes the sound settings and assigned moment.");
    });
    const importFile = dialog.querySelector("[data-import-file]");
    dialog.querySelector("[data-import]").addEventListener("click", () => importFile.click());
    importFile.addEventListener("change", async () => {
        const file = importFile.files[0];
        if (!file) return;
        try {
            if (file.size > 65536) throw new Error("Choose a sound preset JSON smaller than 64 KB.");
            const imported = JSON.parse(await file.text());
            if (imported?.version !== 1 || !Object.hasOwn(labels, imported.event) || !imported.preset || typeof imported.preset !== "object") {
                throw new Error("Choose a version 1 dungeon sound preset exported from this lab.");
            }
            selected = imported.event;
            draft = audio.validatePreset(imported.preset, audio.getPresets()[selected]);
            update();
            announce("Preset imported. Preview it, then save to apply it to this moment.");
        } catch (error) {
            announce(error instanceof SyntaxError ? "That file is not valid JSON." : error.message);
        } finally {
            importFile.value = "";
        }
    });
    dialog.querySelector("[data-wav]").addEventListener("click", async (event) => {
        const target = event.currentTarget;
        const eventId = selected;
        target.disabled = true;
        announce("Rendering a WAV with this envelope and filter…");
        try {
            download(await audio.exportWav(draft), "wav", eventId);
            announce("WAV exported: mono, 44.1 kHz, 16-bit PCM.");
        } catch (error) {
            announce(error instanceof Error ? error.message : "Audio export was unavailable. Your preset can still be saved.");
        } finally {
            target.disabled = false;
        }
    });
    dialog.querySelector("[data-enabled]").addEventListener("change", event => { draft.enabled = event.target.checked; announce("Save to apply this change."); });
    dialog.querySelector("[data-audio-file]").addEventListener("change", async event => {
        const file = event.target.files[0];
        if(!file) return;
        try {
            if(file.size > 20 * 1024 * 1024) throw new Error("Choose an audio file smaller than 20 MB.");
            announce("Uploading audio…");
            await audio.uploadClip(selected, file);
            update(); announce("Audio uploaded for every player. Preview to listen.");
        } catch(error) { announce(error.message); }
        finally { event.target.value = ""; }
    });
    dialog.querySelector("[data-remove-audio]").addEventListener("click", async () => {
        try { await audio.savePreset(selected, draft, true); update(); announce(["ambient", "vampire"].includes(selected) ? "Music removed." : "Using the generated sound."); }
        catch(error) { announce(error.message); }
    });
    audio.ready.then(() => { draft = audio.getPresets()[selected]; update(); });
    update();
})();
