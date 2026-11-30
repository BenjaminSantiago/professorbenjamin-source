"use strict";
(function (root) {
    const SPELLS = ["INSPECT BLACK_GOO", "OPEN BLACK_GOO", "RELEASE BLACK_GOO"];
    function create() {
        const rows = Array.from({ length: 13 }, () => Array(15).fill("#"));
        for (let y = 1; y <= 11; y += 1) rows[y][7] = ".";
        for (let y = 3; y <= 6; y += 1) for (let x = 1; x <= 5; x += 1) rows[y][x] = ".";
        rows[5][6] = ".";
        for (let y = 7; y <= 10; y += 1) for (let x = 9; x <= 13; x += 1) rows[y][x] = ".";
        rows[8][8] = ".";
        const world = {
            map: rows.map((row) => row.join("")),
            spawn: { x: 7.5, y: 11.5, dir: -Math.PI / 2 },
            discovered: [], blackStage: 0, blackResolved: false, whiteResolved: false, completed: false,
            white: { charge: 3, stability: 3, guarded: false },
            objects: [
                { id: "clue-0", kind: "clue", label: "INSCRIPTION I", spell: 0, x: 7.5, y: 9.5, height: 0.28 },
                { id: "clue-1", kind: "clue", label: "INSCRIPTION II", spell: 1, x: 5.5, y: 5.5, height: 0.28 },
                { id: "clue-2", kind: "clue", label: "INSCRIPTION III", spell: 2, x: 8.5, y: 8.5, height: 0.28 },
                { id: "black", kind: "goo", tone: "black", label: "BLACK GOO", x: 2.5, y: 4.5, height: 0.8 },
                { id: "white", kind: "goo", tone: "white", label: "WHITE GOO", x: 11.5, y: 8.5, height: 0.8 },
                { id: "exit", kind: "exit", label: "SEALED EXIT", x: 7.5, y: 1.5, height: 0.9 },
            ],
            canWalk, discover, command, act, leave,
        };
        function canWalk(x, y) {
            return world.map[Math.floor(y)]?.[Math.floor(x)] === "." && !world.objects.some((object) => object.kind === "goo" && Math.floor(object.x) === Math.floor(x) && Math.floor(object.y) === Math.floor(y));
        }
        function discover(index) {
            if (!Number.isInteger(index) || !SPELLS[index]) return null;
            if (!world.discovered.includes(index)) world.discovered.push(index);
            return SPELLS[index];
        }
        function refresh() {
            world.objects.find((object) => object.id === "black").resolved = world.blackResolved;
            world.objects.find((object) => object.id === "white").resolved = world.whiteResolved;
            world.objects.find((object) => object.id === "exit").label = world.blackResolved && world.whiteResolved ? "EXIT OPEN" : "SEALED EXIT";
        }
        function command(text) {
            if (typeof text !== "string" || text.length > 80) return { ok: false, text: "Use one spell of 80 characters or fewer." };
            if (text === "HELP") return { ok: true, text: "Syntax: VERB BLACK_GOO. Use uppercase letters, one space, and the underscore. Find the three inscriptions; your notebook keeps their exact spells. Order: inspect, open, release." };
            const index = SPELLS.indexOf(text);
            if (index < 0) return { ok: false, text: "Spell not recognized. Copy an inscription exactly: uppercase, one space, BLACK_GOO with an underscore. Enter HELP for the grammar." };
            if (!world.discovered.includes(index)) return { ok: false, text: "That spell has not been discovered. Read the inscription tablets in the hall and at the two room entrances." };
            if (world.blackResolved) return { ok: true, text: "The black goo is already released. Its terminal is quiet." };
            if (index < world.blackStage) return { ok: true, text: "That spell has already taken effect. Use the next inscription." };
            if (index !== world.blackStage) return { ok: false, text: `The shell is not ready. Next spell: ${SPELLS[world.blackStage]}.` };
            world.blackStage += 1;
            world.blackResolved = world.blackStage === SPELLS.length;
            refresh();
            return { ok: true, text: ["Inspection complete. A shell surrounds the goo. Open it with the second inscription.", "Shell opened. Release the goo with the third inscription.", "Released. The black goo settles. One seal on the exit dissolves."][index] };
        }
        function act(action) {
            if (world.whiteResolved) return { ok: true, text: "The white goo is calm. Its seal has dissolved." };
            if (!["block", "calm", "cast"].includes(action)) return { ok: false, text: "Choose Block, Calm, or Cast." };
            const white = world.white;
            if (action === "block") {
                white.guarded = true;
                return { ok: true, text: "You block the splash. The next cast has a safe opening." };
            }
            if (action === "calm") {
                white.stability = Math.min(3, white.stability + 1);
                white.guarded = false;
                return { ok: true, text: "You regain one stability. Block before casting to stay protected." };
            }
            white.charge -= 1;
            const guarded = white.guarded;
            if (!guarded) white.stability -= 1;
            white.guarded = false;
            if (white.charge <= 0) {
                world.whiteResolved = true;
                refresh();
                return { ok: true, text: "The white goo settles. The other seal on the exit dissolves." };
            }
            if (white.stability <= 0) {
                Object.assign(white, { charge: 3, stability: 3, guarded: false });
                return { ok: false, text: "You lose focus and regroup. The encounter resets. Block, then Cast for a safe opening." };
            }
            return { ok: true, text: guarded ? "A protected cast dissolves one charge. The next splash is coming: Block again." : "One charge dissolves, but the splash costs one stability. Block to prevent that cost." };
        }
        function leave() {
            if (!world.blackResolved || !world.whiteResolved) return { ok: false, text: "Two seals hold this exit. Resolve the black goo and the white goo first." };
            world.completed = true;
            return { ok: true, text: "Both seals dissolve. You leave the Black Gooey Universe." };
        }
        return world;
    }
    root.GooWorld = Object.freeze({ create, spells: Object.freeze([...SPELLS]) });
})(typeof window !== "undefined" ? window : globalThis);
