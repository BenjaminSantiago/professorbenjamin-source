"use strict";

window.DoorlessCompanions = {
    create(scene, world, { onMapChange = () => true } = {}) {
        const frames = ["shared/parts/IGOE__idle__00.png", "shared/parts/IGOE__idle__01.png"];
        const talkFrames = [frames[0], "shared/parts/IGOE__talk__01.png", "shared/parts/IGOE__talk__02.png"];
        const panel = document.createElement("aside");
        panel.className = "dungeon-map";
        panel.dataset.mapOverlay = "";
        panel.setAttribute("aria-label", "Dungeon map");
        panel.innerHTML = '<button type="button" aria-expanded="false" aria-controls="dungeonMapBody">MAP</button><div id="dungeonMapBody" class="dungeon-map-body" hidden><canvas width="672" height="272" role="img" aria-label="Map showing your position and the Vampire Mason"></canvas><p><span class="map-you">&#9650; YOU</span> <span class="map-monster">&#9670; VAMPIRE MASON</span> <span class="map-party">&#9679; PARTY</span><br><span class="map-item">&#9679; BOMBS &nbsp; &#9632; WOOD</span> <span class="map-door">&#9633; DOOR / EXIT</span><br>GAME PAUSED &middot; M / MAP / ESC TO CLOSE</p></div>';
        const hud = document.getElementById("hudStack");
        hud.append(panel);
        const toggle = panel.querySelector("button");
        toggle.textContent = "MAP";
        toggle.setAttribute("aria-expanded", "false");
        const body = panel.querySelector(".dungeon-map-body");
        body.hidden = true;
        const canvas = panel.querySelector("canvas");
        const context = canvas.getContext("2d");
        let previous = "";
        function toggleMap() {
            const open = body.hidden;
            if(onMapChange(open) === false) return;
            (open ? document.getElementById("game") : hud).append(panel);
            body.hidden = !open;
            panel.classList.toggle("expanded", open);
            toggle.setAttribute("aria-expanded", String(!body.hidden));
            toggle.setAttribute("aria-label", open ? "Close map. M or Escape." : "Open map. M.");
            previous = "";
            document.getElementById("view").focus({ preventScroll: true });
        }
        toggle.addEventListener("click", toggleMap);

        function decorateBeholder(character, now) {
            const speaking = window.DungeonStandards.speech.activeSpeaker === "beholder";
            const animation = speaking ? talkFrames : frames;
            return { ...character, beholder: true, speaking,
                image: animation[Math.floor(now / (speaking ? 180 : 480)) % animation.length], height: 0.84 };
        }

        function renderObjects(now = 0) {
            return (world.followers || []).map(follower => ({
                ...(follower.id === "beholder" ? decorateBeholder(follower, now) : follower),
                id: `following-${follower.id}`,
                speakerId: follower.id,
                label: follower.label || (follower.id === "beholder" ? "BEHOLDER OF IGOE" : "COMPANION"),
                height: follower.id === "beholder" ? 0.84 : follower.height || 0.7,
                solid: false,
            }));
        }

        function update(player) {
            if(body.hidden) return;
            const monster = world.monster || world.objects.find(object => object.kind === "monster");
            const followers = world.followers || [];
            const thresholds = world.objects.filter(object => ["threshold", "magic-door"].includes(object.kind));
            const items = world.mapRevealed ? world.objects.filter(object => ["bomb-pickup", "door-supplies"].includes(object.kind)) : [];
            const residents = [...world.characters, world.beholder].filter(character => !character.recruited);
            world.observe(player);
            const show = point => world.isDiscovered(point);
            const seeMonster = monster && world.monsterAwake && world.mapRevealed;
            const bounds = canvas.getBoundingClientRect?.() || { width: canvas.width, height: canvas.height };
            const style = getComputedStyle(document.documentElement);
            const stroke = parseFloat(style.getPropertyValue("--dungeon-border-width")) || 3;
            const theme = ["--d-bg", "--map-floor", "--map-you", "--map-monster", "--map-party", "--map-item", "--map-door"].map(name => style.getPropertyValue(name));
            const fingerprint = JSON.stringify([world.mapRevealed, world.map, player.x, player.y, player.dir, seeMonster && [monster.x, monster.y], world.discovered.size, followers.map(item => [item.x, item.y]), thresholds.map(item => [item.x, item.y, item.open]), items.map(item => item.id), residents.map(item => [item.id, item.x, item.y]), world.exitCreated, bounds.width, bounds.height, stroke, theme]);
            if(fingerprint === previous) return;
            previous = fingerprint;
            const width = Math.max(...world.map.map(row => row.length));
            const height = world.map.length;
            const scale = 8;
            // Turn the tall dungeon sideways to use the full widescreen frame.
            // Each cell is rendered at 16px before fitting it inside the map box.
            canvas.width = height * scale * 2;
            canvas.height = width * scale * 2;
            const fit = Math.min(bounds.width / canvas.width, bounds.height / canvas.height) || 1;
            const gap = Math.min(scale - 0.25, stroke / (2 * fit));
            const inset = gap / 2, inside = scale - gap;
            const color = name => style.getPropertyValue(name).trim();
            const bg = color("--d-bg") || "#000";
            const floor = color("--map-floor") || color("--d-color-02") || "#ff00ff";
            const you = color("--map-you") || color("--d-color-01") || "#00ffff";
            const danger = color("--map-monster") || color("--d-color-01") || "#00ffff";
            const party = color("--map-party") || color("--d-color-01") || "#00ffff";
            const itemColor = color("--map-item") || color("--d-color-03") || "#ffff00";
            const doorColor = color("--map-door") || color("--d-color-03") || "#ffff00";
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.save();
            context.translate(canvas.width, 0);
            context.rotate(Math.PI / 2);
            context.scale(2, 2);
            context.fillStyle = floor;
            for(let y = 0; y < height; y += 1) {
                for(let x = 0; x < world.map[y].length; x += 1) {
                    if(world.map[y][x] === "#" || !show({ x, y })) continue;
                    context.fillRect(x * scale + inset, y * scale + inset, inside, inside);
                }
            }
            const dot = (position, tint, size = 3) => {
                if(!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
                context.fillStyle = tint;
                context.beginPath();
                context.arc(position.x * scale, position.y * scale, Math.min(size, inside * 0.4), 0, Math.PI * 2);
                context.fill();
            };
            followers.filter(show).forEach(follower => dot(follower, party, 2.8));
            residents.filter(show).forEach(resident => dot(resident, party, 2.8));
            items.filter(show).forEach(item => {
                const radius = Math.min(2, inside * 0.25);
                context.fillStyle = itemColor;
                if(item.kind === "bomb-pickup") dot(item, itemColor, radius);
                else context.fillRect(item.x * scale - radius, item.y * scale - radius, radius * 2, radius * 2);
            });
            if(seeMonster) {
                const x = monster.x * scale, y = monster.y * scale;
                const radius = Math.min(3.5, inside * 0.45);
                context.fillStyle = danger;
                context.beginPath();
                context.moveTo(x, y - radius);
                context.lineTo(x + radius, y);
                context.lineTo(x, y + radius);
                context.lineTo(x - radius, y);
                context.closePath();
                context.fill();
            }
            context.strokeStyle = doorColor;
            context.fillStyle = doorColor;
            context.lineWidth = Math.min(1, inside / 4);
            thresholds.filter(show).forEach(threshold => {
                const x = Math.floor(threshold.x) * scale, y = Math.floor(threshold.y) * scale;
                const edge = inset + context.lineWidth / 2;
                context.strokeRect(x + edge, y + edge, inside - context.lineWidth, inside - context.lineWidth);
                if(!threshold.open) context.fillRect(x + inset + inside * 0.3, y + inset + inside * 0.3, inside * 0.4, inside * 0.4);
            });
            if(show(world.exit || scene.exit)) {
                const exit = world.exit || scene.exit;
                const x = Math.floor(exit.x) * scale, y = Math.floor(exit.y) * scale;
                context.fillStyle = bg;
                context.fillRect(x, y, scale, scale);
                context.strokeStyle = doorColor;
                const edge = inset + context.lineWidth / 2;
                context.strokeRect(x + edge, y + edge, inside - context.lineWidth, inside - context.lineWidth);
                context.fillStyle = doorColor;
                context.fillRect(x + inset + inside * 0.35, y + inset + inside * 0.35, inside * 0.3, inside * 0.3);
            }
            context.save();
            context.translate(player.x * scale, player.y * scale);
            context.rotate(player.dir);
            context.scale(Math.min(1, inside / 10), Math.min(1, inside / 10));
            context.fillStyle = you;
            context.beginPath();
            context.moveTo(5, 0);
            context.lineTo(-4, -3.5);
            context.lineTo(-2, 0);
            context.lineTo(-4, 3.5);
            context.closePath();
            context.fill();
            context.restore();
            context.restore();
            toggle.textContent = "MAP";
            canvas.setAttribute("aria-label", `${world.mapRevealed ? "Full map from Clorvus, the Cartographer. Doors, bombs, wood, and companions are marked." : "Explored areas. Secret rooms stay hidden until discovered. Recruit Clorvus to reveal the full map and track items and the Vampire Mason."} You are at column ${Math.floor(player.x)}, row ${Math.floor(player.y)}.${show(scene.exit) ? ` Exit highlighted at column ${scene.exit.x}, row ${scene.exit.y}.` : ""}${seeMonster ? ` Vampire Mason at column ${Math.floor(monster.x)}, row ${Math.floor(monster.y)}.` : ""}`);
        }
        window.addEventListener("message", event => {
            if(event.origin === location.origin && event.source === parent && event.data?.type === "professorbenjamin:theme") previous = "";
        });
        return { renderObjects, decorateBeholder, update, toggleMap, get mapOpen() { return !body.hidden; }, setRole() { previous = ""; }, imagePaths: [...new Set([...frames, ...talkFrames])], reset() { previous = ""; body.hidden = true; hud.append(panel); panel.classList.remove("expanded"); toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Open map. M."); }, onMove() {} };
    }
};
