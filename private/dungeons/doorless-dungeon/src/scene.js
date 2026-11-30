"use strict";

// Tiles are one unit square; x increases right, y increases down.
// Keep PNG references relative to this dungeon's index.html.
const doorlessMap = Array.from({ length: 42 }, () => Array(17).fill("#"));
for(let y = 1; y <= 40; y += 1) doorlessMap[y][8] = ".";
const doorlessWoodImage = "assets/items/wood__01.png";

const vampireArms = [-1, 1].map(side => ({
    id: side < 0 ? "left-arm" : "right-arm", parent: "torso",
    anchor: { x: 320 + side * 48, y: 267 },
    periodMs: 2200, delayMs: 95, rotation: side * 0.04,
    points: Array.from({ length: 8 }, (_, index) => {
        const angle = index / 7 * Math.PI / 2;
        return { x: 320 + side * (70 + Math.sin(angle) * 158), y: 265 - (1 - Math.cos(angle)) * 130 };
    })
}));

const vampireParts = {
    width: 640, height: 600, padding: 20, talkFrameMs: 180,
    wiggle: { x: 1.4, y: 1.2, rotation: 0.012, phase: 1.1 },
    chains: vampireArms,
    layers: [
        { image: "assets/parts/vampire__cape__01.png", idleFrames: ["assets/parts/vampire__cape__01.png", "assets/parts/vampire__cape__02.png", "assets/parts/vampire__cape__03.png"], frameMs: 240, tint: "magenta", x: 165, y: 207, width: 320, height: 360 },
        // The wave travels outward along each curved arm; balls grow toward the hand.
        ...vampireArms.flatMap(arm => arm.points.map((point, index) => {
            const size = 50 + index * 2;
            return { image: "assets/parts/vampire__armBALL__01.png", tint: "yellow", chain: arm.id, joint: index,
                x: point.x - size / 2, y: point.y - size / 2, width: size, height: size };
        })),
        { id: "torso", image: "assets/parts/vampire__torso.png", tint: "cyan", x: 200, y: 210, width: 216, height: 250 },
        { image: "assets/parts/vampire__legs.png", tint: "cyan", x: 220, y: 398, width: 190, height: 200 },
        { image: "assets/parts/vampire__head__01.png", talkFrames: ["assets/parts/vampire__head__01.png", "assets/parts/vampire__head__02.png"], tint: "magenta", x: 230, y: 82, width: 180, height: 180 },
        { image: "assets/parts/vampire__hand.png", tint: "magenta", x: 45, y: 36, width: 94, height: 106, flipX: true, pivot: [0.5, 0.94], chain: "left-arm", joint: 7 },
        { image: "assets/parts/vampire__hand.png", tint: "magenta", x: 501, y: 36, width: 94, height: 106, pivot: [0.5, 0.94], chain: "right-arm", joint: 7 }
    ]
};

window.DOORLESS_SCENE = {
    id: "doorless-dungeon",
    title: "Doorless Dungeon",
    chamberTitle: "The first chamber",
    controls: "WASD / ARROW KEYS TO MOVE\nSPACE / ENTER TO OPEN DOORS / USE ITEMS\nTAB TO SWITCH ITEMS\nM FOR MAP / P FOR PARTY",
    opening: {
        title: "Escape the doorless dungeon!",
        text: "Find {count} companions.\nAvoid the Vampire Mason.\nBuild a door out.\nWeak walls sound different."
    },
    rescueDialogue: ["How did I get here? Let's leave quickly!"],
    map: doorlessMap.map(row => row.join("")),
    layout: { randomize: true, corridorX: 8, width: 17, height: 42, branchRows: [7, 13, 19, 25, 31], bypasses: [{ x: 1, top: 3, bottom: 38 }, { x: 15, top: 3, bottom: 38 }] },
    spawn: { x: 8.5, y: 40.5, dir: -Math.PI / 2 },
    // The three side passages remain sealed until a nearby bomb opens an entrance.
    // Each companion has authored art, dialogue, and an optional party skill.
    characters: [
        { id: "character-1", label: "Brator, the Carpenter", skills: ["door-making"], calls: ["Is someone there?", "Help!", "Dkljalksdfj... make doors...", "Mrrf... wood..."], image: null, height: 0.7, solid: true, dialogue: ["I'll teach you how to make doors."],
            tint: "magenta", parts: { width: 256, height: 512, padding: 8, talkFrameMs: 180, wiggle: { x: 1.8, y: 1.4, rotation: 0.014, phase: 0 }, layers: [
                { image: "assets/parts/guy__01__legs.png", x: 32, y: 282, width: 192, height: 230 },
                { image: "assets/parts/guy__01__torso.png", x: 8, y: 122, width: 240, height: 240 },
                { image: "assets/parts/guy__01__face__01.png", talkFrames: ["assets/parts/guy__01__face__01.png", "assets/parts/guy__01__face__02.png"], x: 60, y: 0, width: 136, height: 136 }
            ] }
        },
        { id: "character-2", label: "Clorvus, the Cartographer", skills: ["map-making"], calls: ["Hello? Anyone there?", "Help! Over here!", "Lksdf... I have a map...", "Mrrf... know the way..."], image: null, height: 0.7, solid: true, dialogue: ["I'll show you the whole map."],
            tint: "cyan", parts: { width: 360, height: 480, padding: 8, talkFrameMs: 180, wiggle: { x: 1.8, y: 1.4, rotation: 0.014, phase: 2.2 }, layers: [
                { image: "assets/parts/guy__02__arm.png", x: 0, y: 128, width: 108, height: 192, pivot: [0.86, 0.1] },
                { image: "assets/parts/guy__02__arm.png", x: 252, y: 128, width: 108, height: 192, pivot: [0.14, 0.1], flipX: true },
                { image: "assets/parts/guy__02__torso.png", x: 84, y: 92, width: 192, height: 230 },
                { image: "assets/parts/guy__02__legs.png", x: 88, y: 250, width: 184, height: 230 },
                { image: "assets/parts/guy__02__face01.png", talkFrames: ["assets/parts/guy__02__face01.png", "assets/parts/guy__02__face02.png"], x: 112, y: 10, width: 136, height: 136 }
            ] }
        },
        { id: "character-3", label: "Slevesk, the Wanderer", calls: ["Is someone there?", "Help!", "Sdfj... let me out...", "Mmmrf... behind this wall..."], image: null, height: 0.7, solid: true, dialogue: ["Let's get out of here!"],
            tint: "yellow", parts: { width: 256, height: 512, padding: 8, talkFrameMs: 180, wiggle: { x: 1.8, y: 1.4, rotation: 0.014, phase: 4.4 }, layers: [
                { image: "assets/parts/guy__03__torso.png", x: 8, y: 122, width: 240, height: 240 },
                { image: "assets/parts/guy__03__legs.png", x: 32, y: 282, width: 192, height: 230 },
                { image: "assets/parts/guy__03__face01.png", talkFrames: ["assets/parts/guy__03__face01.png", "assets/parts/guy__03__face02.png"], x: 60, y: 18, width: 136, height: 136 },
                { image: "assets/parts/guy__03__hair.png", x: 52, y: 0, width: 152, height: 82, invert: true }
            ] }
        }
    ],
    bomb: { image: "assets/items/bomb__01.png", height: 0.3, handImage: "assets/projectiles/hand.png", fuseMs: 4000, litFrames: ["assets/items/bomb__01.png", "assets/items/bomb__02.png"], litFrameMs: 180,
        explosionFrames: ["assets/effects/boom__01.png", "assets/effects/boom__02.png", "assets/effects/boom__03.png", "assets/effects/boom__04.png"], explosionFrameMs: 150, explosionMs: 600 },
    monster: { stepMs: 900, attackMs: 1200, minAttackMs: 400, captureCooldownMs: 3000,
        revealDelayMs: 2200, revealStepMs: 1400, revealRoomMs: 10000,
        straightSteps: 3, straightBoost: 0.12, chaseRampMs: 90000,
        speedupEveryMs: 60000, speedupFactor: 0.7, minStepMs: 300,
        strongAfterMs: 45000, attackDamage: 2,
        wallBuildRatio: 0.75, wallCooldownMs: 6000, cutoffLookahead: 12,
        knockbackDistance: 3, stunMs: 2000,
        teleportAfterMs: 0, teleportDistance: 3, teleportCooldownMs: 18000,
        teleportWindupMs: 450, teleportRecoveryMs: 500,
        teleportFrames: ["assets/effects/teleport__01.png", "assets/effects/teleport__02.png", "assets/effects/teleport__03.png", "assets/effects/teleport__04.png"], teleportFrameMs: 100 },
    door: { buildMs: 2000, hitsToBreak: 4, frameMs: 100,
        frames: ["assets/parts/door__01__00.png", "assets/parts/door__01__01.png", "assets/parts/door__01__02.png", "assets/parts/door__01__03.png", "assets/parts/door__01__04.png"] },
    roomItems: [{ kind: "bomb-pickup", quantity: 3 }, { kind: "door-supplies", quantity: 1 }],
    stockedRoomItems: [5, 3, 1].flatMap(quantity => [{ kind: "bomb-pickup", quantity }, { kind: "door-supplies", quantity }]),
    exit: { x: 8, y: 0, image: null, forceFieldImage: null, sealedImage: "assets/parts/breakableWALL.png", height: 1,
        forceFieldFrames: ["assets/effects/portal__02__01.png", "assets/effects/portal__02__02.png", "assets/effects/portal__02__03.png", "assets/effects/portal__02__04.png"], forceFieldFrameMs: 180 },
    arrival: { x: 8.5, y: 40.88, height: 1.05, frames: ["shared/portal/portal__00.png", "shared/portal/portal__01.png", "shared/portal/portal__02.png", "shared/portal/portal__03.png"] },
    ending: {
        text: "You escaped the doorless dungeon!",
        // The open exit reveals this hallway in place; its entrance aligns with the door.
        map: [
            "#############",
            "#####...#####",
            "#####...#####",
            "#####...#####",
            "#...........#",
            "#...........#",
            "#####...#####",
            "#####...#####",
            "#####...#####",
            "#####...#####",
            "#...........#",
            "#...........#",
            "#####...#####",
            "#####...#####",
            "#####...#####",
            "#####...#####",
            "#############"
        ],
        spawn: { x: 6.5, y: 15.5, dir: -Math.PI / 2 }
    },
    objects: [
        {
            id: "bombs",
            label: "BOMBS",
            x: 8.5,
            y: 1.5,
            height: 0.3,
            image: null,
            kind: "bomb-pickup",
            quantity: 5,
            solid: false
        },
        { id: "door-supplies", kind: "door-supplies", label: "WOOD", x: 8.5, y: 2.5, height: 0.3, image: doorlessWoodImage, quantity: 5, solid: false },
        ...[33, 17].map(y => ({ id: `bombs-hall-${y}`, kind: "bomb-pickup", label: "BOMBS", x: 8.5, y: y + 0.5, height: 0.3, quantity: 3, solid: false })),
        ...[32, 16].map(y => ({ id: `supplies-hall-${y}`, kind: "door-supplies", label: "WOOD", x: 8.5, y: y + 0.5, height: 0.3, image: doorlessWoodImage, quantity: 3, solid: false })),
        ...[1, 15].flatMap(x => [8, 30].map(y => ({ id: `bombs-tunnel-${x}-${y}`, kind: "bomb-pickup", label: "BOMBS", x: x + 0.5, y: y + 0.5, height: 0.3, quantity: 3, solid: false }))),
        ...[1, 15].flatMap(x => [9, 29].map(y => ({ id: `supplies-tunnel-${x}-${y}`, kind: "door-supplies", label: "WOOD", x: x + 0.5, y: y + 0.5, height: 0.3, image: doorlessWoodImage, quantity: 3, solid: false }))),
        { id: "monster", speakerId: "vampire", kind: "monster", label: "VAMPIRE MASON", x: 4.5, y: 20.5, height: 0.9, image: null, parts: vampireParts, solid: false }
    ]
};
