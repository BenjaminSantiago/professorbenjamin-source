"use strict";

// Focused renderer adapted from igoes-beholder/src/app.js. Keep its wall,
// checker-floor, ceiling and Floyd-Steinberg diffusion appearance intact.
window.createDoorlessRenderer = function(canvas, map, { exit = null, hallway = null } = {}) {
const DISPLAY_W = 760, DISPLAY_H = 480;
const RENDER_W = 760, RENDER_H = 480;
const DITHER_W = 760, DITHER_H = 480;
const RAY_SLICE_WIDTH = 8, BRICK_COLUMNS = 4, BRICK_ROWS = 8;
const FOV = Math.PI / 3;
const CAMERA_PLANE = (RENDER_W / 2) / Math.tan(FOV / 2);
const PALETTE = {
    black: [3, 5, 8], deep: [10, 17, 22], cyan: [0, 217, 255],
    magenta: [255, 43, 214], yellow: [255, 242, 56], white: [245, 255, 248]
};
let DIFFUSION_PALETTE = [PALETTE.black, PALETTE.deep, PALETTE.cyan,
    PALETTE.magenta, PALETTE.yellow, PALETTE.white,
    [26, 58, 214], [18, 192, 112], [236, 66, 82]];
const DIFFUSION_LOOKUP_LEVELS = 32;
let DIFFUSION_LOOKUP = buildDiffusionLookup();
const display = canvas.getContext("2d");
const scene = document.createElement("canvas");
const sceneContext = scene.getContext("2d");
const ditherCanvas = document.createElement("canvas");
const ditherContext = ditherCanvas.getContext("2d", { willReadFrequently: true });
scene.width = ditherCanvas.width = RENDER_W;
scene.height = ditherCanvas.height = RENDER_H;
display.imageSmoothingEnabled = false;
const frameImage = sceneContext.createImageData(RENDER_W, RENDER_H);
const frameDepth = new Float32Array(RENDER_W);
const sliceWallCoordinates = new Float32Array(RAY_SLICE_WIDTH + 1);
const diffusionErrorA = new Float32Array((DITHER_W + 2) * 3);
const diffusionErrorB = new Float32Array((DITHER_W + 2) * 3);
const appearance = { tint: "magenta", blend: "source-over", opacity: 0.75, shadowOpacity: 0.22 };
const portalAppearance = { color: "magenta", blend: "source-over" };
try {
    const saved = JSON.parse(window.localStorage.getItem("igoes-beholder:portal-settings") || "null");
    if (["cyan", "magenta", "yellow"].includes(saved?.color)) portalAppearance.color = saved.color;
} catch { /* Use the first encounter's defaults if storage is unavailable. */ }
const tintedImages = new Map();
const characterSprites = new WeakMap();
const bombPileSprites = new WeakMap();
let themeVersion = 0;
const explosionRotations = new WeakMap();
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let shadowTexture = null;
const barrierTexture = document.createElement("canvas");
barrierTexture.width = barrierTexture.height = 256;
const barrierContext = barrierTexture.getContext("2d");
const state = { player: null, cameraBob: 0, objects: [], images: null, casting: null, exitOpen: false,
    bomb: null, now: 0, wallAppearance: { verticalMortarWidth: 2, verticalCapture: 0.5 } };
function tileAt(x, y) {
    if(state.exitOpen && exit && hallway && y < exit.y) {
        // Continue the rays through the door into the destination, with no camera cut.
        const column = Math.floor(x - exit.x - 0.5 + hallway.spawn.x);
        const row = Math.floor(y - exit.y - 0.5 + hallway.spawn.y);
        return hallway.map[row]?.[column] ?? "#";
    }
    return map[Math.floor(y)]?.[Math.floor(x)] ?? "#";
}
function buildDiffusionLookup()
{
    const lookup = new Uint8Array(
        DIFFUSION_LOOKUP_LEVELS ** 3
    );
    for (let redIndex = 0; redIndex < DIFFUSION_LOOKUP_LEVELS; redIndex += 1)
    {
        const red = redIndex * 255 / (DIFFUSION_LOOKUP_LEVELS - 1);
        for (let greenIndex = 0; greenIndex < DIFFUSION_LOOKUP_LEVELS; greenIndex += 1)
        {
            const green = greenIndex * 255 / (DIFFUSION_LOOKUP_LEVELS - 1);
            for (let blueIndex = 0; blueIndex < DIFFUSION_LOOKUP_LEVELS; blueIndex += 1)
            {
                const blue = blueIndex * 255 / (DIFFUSION_LOOKUP_LEVELS - 1);
                let nearestIndex = 0;
                let nearestDistance = Number.POSITIVE_INFINITY;
                for (let colorIndex = 0; colorIndex < DIFFUSION_PALETTE.length; colorIndex += 1)
                {
                    const color = DIFFUSION_PALETTE[colorIndex];
                    const deltaRed = red - color[0];
                    const deltaGreen = green - color[1];
                    const deltaBlue = blue - color[2];
                    const distance = (
                        deltaRed * deltaRed * 0.3 +
                        deltaGreen * deltaGreen * 0.59 +
                        deltaBlue * deltaBlue * 0.11
                    );
                    if (distance < nearestDistance)
                    {
                        nearestDistance = distance;
                        nearestIndex = colorIndex;
                    }
                }
                const lookupIndex = (
                    (redIndex << 10) |
                    (greenIndex << 5) |
                    blueIndex
                );
                lookup[lookupIndex] = nearestIndex;
            }
        }
    }
    return lookup;
}


function parseThemeColor(value, fallback)
{
    const match = /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(value || "").trim());
    if (!match) return [...fallback];
    const hex = match[1].length === 3
        ? match[1].split("").map((digit) => digit + digit).join("")
        : match[1];
    return [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
}

function colorToHex(color)
{
    return `#${color.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

function mixThemeColor(left, right, amount)
{
    return left.map((channel, index) => channel + (right[index] - channel) * amount);
}


function applyTheme(nextTheme)
{
    if (!nextTheme || typeof nextTheme !== "object") return;
    tintedImages.clear();
    themeVersion++;
    shadowTexture = null;
    const colors = Array.isArray(nextTheme.colors) ? nextTheme.colors : [];
    PALETTE.black = parseThemeColor(nextTheme.background, PALETTE.black);
    PALETTE.white = parseThemeColor(nextTheme.foreground, PALETTE.white);
    PALETTE.deep = mixThemeColor(PALETTE.black, PALETTE.white, 0.09);
    PALETTE.cyan = parseThemeColor(colors[0], PALETTE.cyan);
    PALETTE.magenta = parseThemeColor(colors[1], PALETTE.magenta);
    PALETTE.yellow = parseThemeColor(colors[2], PALETTE.yellow);
    const fourth = parseThemeColor(colors[3], PALETTE.cyan);

    DIFFUSION_PALETTE = [
        PALETTE.black,
        PALETTE.deep,
        PALETTE.cyan,
        PALETTE.magenta,
        PALETTE.yellow,
        PALETTE.white,
        mixThemeColor(PALETTE.cyan, PALETTE.magenta, 0.5),
        fourth,
        mixThemeColor(PALETTE.magenta, PALETTE.yellow, 0.5)
    ];
    DIFFUSION_LOOKUP = buildDiffusionLookup();

    const root = document.documentElement.style;
    root.setProperty("--d-bg", colorToHex(PALETTE.black));
    root.setProperty("--d-fg", colorToHex(PALETTE.white));
    root.setProperty("--d-color-01", colorToHex(PALETTE.cyan));
    root.setProperty("--d-color-02", colorToHex(PALETTE.magenta));
    root.setProperty("--d-color-03", colorToHex(PALETTE.yellow));
    root.setProperty("--d-color-04", colorToHex(fourth));
}


function lerp(a, b, amount)
{
    return a + (b - a) * amount;
}

function easeInOut(amount)
{
    return amount < 0.5 ?
        2 * amount * amount :
        1 - ((-2 * amount + 2) ** 2) / 2;
}

function wallCoordinateOnPlane(
    screenX,
    player,
    side,
    mapX,
    mapY,
    stepX,
    stepY
)
{
    const cameraX     = (2 * screenX) / RENDER_W - 1;
    const rayAngle    = player.dir + cameraX * (FOV / 2);
    const rayX        = Math.cos(rayAngle);
    const rayY        = Math.sin(rayAngle);
    const rayDistance = side === 0 ?
        (mapX - player.x + (1 - stepX) / 2) / (rayX || 0.000001):
        (mapY - player.y + (1 - stepY) / 2) / (rayY || 0.000001);
    const wallHit = side === 0 ?
        player.y + rayDistance * rayY :
        player.x + rayDistance * rayX;
    return wallHit - Math.floor(wallHit);
}

function setScenePixel(data, index, intensity, light, dark)
{
    const blend      = Math.max(0, Math.min(1, intensity));
    data [index]     = Math.round(lerp(dark[0], light[0], blend));
    data [index + 1] = Math.round(lerp(dark[1], light[1], blend));
    data [index + 2] = Math.round(lerp(dark[2], light[2], blend));
    data [index + 3] = 255;
}


function renderWorld(now)
{
    const image  = frameImage;
    const pixels = image.data;

    const zBuffer = frameDepth;
    const horizon = Math.round(RENDER_H / 2 + state.cameraBob);
    const player  = state.player;

    for (let y = 0; y < RENDER_H; y += 1)
    {
        for (let x = 0; x < RENDER_W; x += 1)
        {
            const pixelIndex = (y * RENDER_W + x) * 4;
            if (y <= horizon)
            {
                const screenRatio = (2 * x) / RENDER_W - 1;
                const rayAngle = player.dir + screenRatio * (FOV / 2);

                const correction = Math.max(0.2, Math.cos(rayAngle - player.dir));

                const rowDistance = (
                    (0.5 * RENDER_H) /
                    Math.max(1, horizon - y) /
                    correction
                );
                const ceilingX = player.x + Math.cos(rayAngle) * rowDistance;
                const ceilingY = player.y + Math.sin(rayAngle) * rowDistance;
                const checkerScale = 8;
                const checker = (
                    Math.floor(ceilingX * checkerScale) +
                    Math.floor(ceilingY * checkerScale)
                ) & 1;
                const distanceFade = Math.max(0.09, 0.72 - rowDistance * 0.05);
                const light = checker ? PALETTE.magenta : PALETTE.cyan;
                setScenePixel(
                    pixels,
                    pixelIndex,
                    distanceFade * 0.7,
                    light,
                    PALETTE.black
                );
                continue;
            }

            const screenRatio = (2 * x) / RENDER_W - 1;
            const rayAngle = player.dir + screenRatio * (FOV / 2);
            const correction = Math.max(0.2, Math.cos(rayAngle - player.dir));
            const rowDistance = (0.5 * RENDER_H) / Math.max(1, y - horizon) / correction;
            const floorX = player.x + Math.cos(rayAngle) * rowDistance;
            const floorY = player.y + Math.sin(rayAngle) * rowDistance;
            const checkerScale = 8;
            const checker = (
                Math.floor(floorX * checkerScale) +
                Math.floor(floorY * checkerScale)
            ) & 1;
            const distanceFade = Math.max(0.11, 0.82 - rowDistance * 0.055);
            const intensity = distanceFade * 0.82;
            const light = checker ? PALETTE.magenta : PALETTE.cyan;
            setScenePixel(pixels, pixelIndex, intensity, light, PALETTE.black);
        }
    }

    for (let sliceX = 0; sliceX < RENDER_W; sliceX += RAY_SLICE_WIDTH)
    {
        const sliceEnd = Math.min(RENDER_W, sliceX + RAY_SLICE_WIDTH);
        const sliceCenter = Math.min(
            RENDER_W - 1,
            sliceX + RAY_SLICE_WIDTH / 2
        );
        const cameraX = (2 * sliceCenter) / RENDER_W - 1;
        const rayAngle = player.dir + cameraX * (FOV / 2);
        const rayX = Math.cos(rayAngle);
        const rayY = Math.sin(rayAngle);

        let mapX = Math.floor(player.x);
        let mapY = Math.floor(player.y);

        const deltaX = Math.abs(1 / (rayX || 0.000001));
        const deltaY = Math.abs(1 / (rayY || 0.000001));

        const stepX = rayX < 0 ? -1 : 1;
        const stepY = rayY < 0 ? -1 : 1;
        let sideX = rayX < 0 ? (player.x - mapX) * deltaX : (mapX + 1 - player.x) * deltaX;
        let sideY = rayY < 0 ? (player.y - mapY) * deltaY : (mapY + 1 - player.y) * deltaY;
        let side = 0;

        for (let steps = 0; steps < 64; steps += 1)
        {
            if (sideX < sideY)
            {
                sideX += deltaX;
                mapX += stepX;
                side = 0; // The ray crossed a vertical wall face (an X boundary).
            }
            else
            {
                sideY += deltaY;
                mapY += stepY;
                side = 1; // The ray crossed a horizontal wall face (a Y boundary).
            }
            if (tileAt(mapX + 0.5, mapY + 0.5) === "#") break;
        }

        const rayDistance = side === 0 ?
            (mapX - player.x + (1 - stepX) / 2) / (rayX || 0.000001) :
            (mapY - player.y + (1 - stepY) / 2) / (rayY || 0.000001);

        const depth = Math.max(0.05, rayDistance * Math.cos(rayAngle - player.dir));

        for (let x = sliceX; x < sliceEnd; x += 1) zBuffer[x] = depth;

        const lineHeight = Math.min(RENDER_H * 5, RENDER_H / depth);
        const drawStart = Math.floor(horizon - lineHeight / 2);
        const drawEnd = Math.ceil(horizon + lineHeight / 2);
        const distanceLight = Math.max(0.17, 1 - depth * 0.075) * (side ? 0.78 : 1);
        const sliceWidth = sliceEnd - sliceX;

        for (let localX = 0; localX <= sliceWidth; localX += 1)
        {
            sliceWallCoordinates[localX] = wallCoordinateOnPlane(
                sliceX + localX + 0.5,
                player,
                side,
                mapX,
                mapY,
                stepX,
                stepY
            );
        }

        for (let y = Math.max(0, drawStart); y < Math.min(RENDER_H, drawEnd); y += 1)
        {
            const v = (y - drawStart) / lineHeight;
            const brickRow = Math.floor(v * BRICK_ROWS);
            const brickY = (v * BRICK_ROWS) % 1;
            const horizontalJointWidth = Math.min(
                0.09,
                0.035 + (BRICK_ROWS / lineHeight) * 0.25
            );
            const horizontalJointDistance = Math.min(brickY, 1 - brickY);
            const horizontalMortar = horizontalJointDistance < horizontalJointWidth;
            for (let x = sliceX; x < sliceEnd; x += 1)
            {
                const localX = x - sliceX;
                const rowOffset = (brickRow & 1) * 0.5;
                const brickX = (
                    sliceWallCoordinates[localX] * BRICK_COLUMNS +
                    rowOffset
                ) % 1;
                const nextBrickX = (
                    sliceWallCoordinates[localX + 1] * BRICK_COLUMNS +
                    rowOffset
                ) % 1;
                let brickFootprint = Math.abs(nextBrickX - brickX);
                brickFootprint = Math.min(brickFootprint, 1 - brickFootprint);
                const verticalJointWidth = Math.min(
                    0.34,
                    brickFootprint *
                    state.wallAppearance.verticalMortarWidth *
                    state.wallAppearance.verticalCapture
                );
                const verticalJointDistance = Math.min(brickX, 1 - brickX);
                const verticalMortar = verticalJointDistance < verticalJointWidth;
                const mortar = horizontalMortar || verticalMortar;
                const baseIntensity = mortar ?
                    Math.max(0.48, distanceLight * 0.88) :
                    0;
                setScenePixel(
                    pixels,
                    (y * RENDER_W + x) * 4,
                    baseIntensity,
                    mortar ? PALETTE.cyan : PALETTE.black,
                    PALETTE.black
                );
            }
        }
    }

    sceneContext.putImageData(image, 0, 0);
    renderObjects(zBuffer, horizon);
    renderCast(now);
    cmykDiffusionPass();
}

function cmykDiffusionPass()
{
    ditherContext.clearRect(0, 0, DITHER_W, DITHER_H);
    ditherContext.drawImage(scene, 0, 0, DITHER_W, DITHER_H);
    const image = ditherContext.getImageData(0, 0, DITHER_W, DITHER_H);
    const data = image.data;

    let currentError = diffusionErrorA;
    let nextError = diffusionErrorB;
    currentError.fill(0);
    nextError.fill(0);

    for (let y = 0; y < DITHER_H; y += 1)
    {
        const leftToRight = (y & 1) === 0;
        const start = leftToRight ? 0 : DITHER_W - 1;
        const end = leftToRight ? DITHER_W : -1;
        const step = leftToRight ? 1 : -1;

        for (let x = start; x !== end; x += step)
        {
            const pixelIndex = (y * DITHER_W + x) * 4;
            const errorIndex = (x + 1) * 3;

            const red = Math.max(0, Math.min(255, data[pixelIndex] + currentError[errorIndex]));
            const green = Math.max(0, Math.min(255, data[pixelIndex + 1] + currentError[errorIndex + 1]));
            const blue = Math.max(0, Math.min(255, data[pixelIndex + 2] + currentError[errorIndex + 2]));

            const redIndex = Math.round(red * 31 / 255);
            const greenIndex = Math.round(green * 31 / 255);
            const blueIndex = Math.round(blue * 31 / 255);
            const lookupIndex = (
                (redIndex << 10) |
                (greenIndex << 5) |
                blueIndex
            );
            const nearest = DIFFUSION_PALETTE[DIFFUSION_LOOKUP[lookupIndex]];

            data[pixelIndex] = nearest[0];
            data[pixelIndex + 1] = nearest[1];
            data[pixelIndex + 2] = nearest[2];

            const neighbor = errorIndex + step * 3;
            const belowLeft = errorIndex - step * 3;
            const below = errorIndex;
            const belowRight = errorIndex + step * 3;

            const errors = [
                (red - nearest[0]) * 0.58,
                (green - nearest[1]) * 0.58,
                (blue - nearest[2]) * 0.58
            ];

            for (let channel = 0; channel < 3; channel += 1)
            {
                const error = errors[channel];
                currentError[neighbor + channel] += error * 7 / 16;
                nextError[belowLeft + channel] += error * 3 / 16;
                nextError[below + channel] += error * 5 / 16;
                nextError[belowRight + channel] += error / 16;
            }
        }

        const oldCurrent = currentError;
        currentError = nextError;
        nextError = oldCurrent;
        nextError.fill(0);
    }

    ditherContext.putImageData(image, 0, 0);
    display.clearRect(0, 0, DISPLAY_W, DISPLAY_H);
    display.drawImage(ditherCanvas, 0, 0, DISPLAY_W, DISPLAY_H);
}

function explosionFrameIndex(object) {
    const index = Math.floor(Math.max(0, state.now - object.explodedAt) / (state.bomb.explosionFrameMs || 90));
    return Math.min(index, state.bomb.explosionFrames.length - 1);
}

function explosionRotation(object) {
    if(!explosionRotations.has(object)) {
        explosionRotations.set(object, state.bomb.explosionFrames.map(() => Math.random() * Math.PI * 2));
    }
    return explosionRotations.get(object)[explosionFrameIndex(object)];
}

function partMotion(motion, time, index) {
    if(!motion) return { x: 0, y: 0, rotation: 0 };
    const phase = (motion.phase || 0) + index * 2.4;
    return {
        x: Math.sin(time * (0.0013 + index * 0.00008) + phase) * motion.x,
        y: Math.sin(time * (0.0016 + index * 0.00007) + phase + 0.7) * motion.y,
        rotation: Math.sin(time * (0.001 + index * 0.00009) + phase) * motion.rotation
    };
}

function chainPoses(parts, movements, time) {
    const poses = new Map();
    for(const chain of parts.chains || []) {
        const parentIndex = parts.layers.findIndex(layer => layer.id === chain.parent);
        const parent = parts.layers[parentIndex];
        const motion = movements[parentIndex] || { x: 0, y: 0, rotation: 0 };
        const pivot = parent ? { x: parent.x + parent.width * (parent.pivot?.[0] ?? 0.5), y: parent.y + parent.height * (parent.pivot?.[1] ?? 0.5) } : chain.anchor;
        let rotation = motion.rotation;
        const dx = chain.anchor.x - pivot.x, dy = chain.anchor.y - pivot.y;
        let previous = { x: pivot.x + motion.x + dx * Math.cos(rotation) - dy * Math.sin(rotation),
            y: pivot.y + motion.y + dx * Math.sin(rotation) + dy * Math.cos(rotation) };
        let rest = chain.anchor;
        poses.set(chain.id, chain.points.map((point, index) => {
            // Delay each joint's local rotation, then propagate it down the chain.
            // Links keep their lengths, and the hand shares the final joint's pose.
            if(!reducedMotion) rotation += Math.sin((time - index * chain.delayMs) * Math.PI * 2 / chain.periodMs) * chain.rotation;
            const dx = point.x - rest.x, dy = point.y - rest.y;
            const pose = { x: previous.x + dx * Math.cos(rotation) - dy * Math.sin(rotation),
                y: previous.y + dx * Math.sin(rotation) + dy * Math.cos(rotation), rotation };
            previous = pose; rest = point;
            return pose;
        }));
    }
    return poses;
}

function characterImage(object, images = state.images, visualNow = state.visualNow) {
    const parts = object.parts;
    const speaking = window.DungeonStandards?.speech.activeSpeaker === (object.speakerId || object.id);
    const frame = Math.floor(visualNow / (parts.talkFrameMs || 180));
    const layers = parts.layers.map(layer => {
        const idleFrame = Math.floor((reducedMotion ? 0 : visualNow) / (layer.frameMs || 240));
        const path = speaking && layer.talkFrames?.length ? layer.talkFrames[frame % layer.talkFrames.length] :
            layer.idleFrames?.length ? layer.idleFrames[idleFrame % layer.idleFrames.length] : layer.image;
        return { ...layer, path, source: images.get(path) };
    });
    if(layers.some(layer => !layer.source?.complete || !layer.source.naturalWidth)) return null;
    const padding = parts.padding || 0;
    if(!characterSprites.has(parts)) {
        const canvas = document.createElement("canvas");
        canvas.width = parts.width + padding * 2;
        canvas.height = parts.height + padding * 2;
        characterSprites.set(parts, { canvas });
    }
    const cached = characterSprites.get(parts);
    const motion = reducedMotion ? null : parts.wiggle;
    const time = !reducedMotion && (motion || parts.chains?.length) ? visualNow : 0;
    const key = `${object.tint || ""}|${layers.map(layer => layer.path).join("|")}`;
    if(cached.key === key && cached.time === time && cached.themeVersion === themeVersion) return cached.canvas;
    const sprite = cached.canvas;
    const context = sprite.getContext("2d");
    context.clearRect(0, 0, sprite.width, sprite.height);
    const movements = layers.map((_, index) => partMotion(motion, time, index));
    const chains = chainPoses(parts, movements, time);
    // Tint each source once, then animate into one reusable canvas per character.
    // This keeps the world and party view in sync without caching every pose.
    for(const [index, layer] of layers.entries()) {
        const tint = layer.tint === undefined ? object.tint : layer.tint;
        const source = tint || layer.invert ? tintedImage(layer.source, tint, layer.invert) : layer.source;
        const pivotX = layer.width * (layer.pivot?.[0] ?? 0.5);
        const pivotY = layer.height * (layer.pivot?.[1] ?? 0.5);
        const movement = movements[index];
        const pose = chains.get(layer.chain)?.[layer.joint] || {
            x: layer.x + pivotX + movement.x, y: layer.y + pivotY + movement.y, rotation: movement.rotation
        };
        context.save();
        context.translate(padding + pose.x, padding + pose.y);
        context.rotate(pose.rotation);
        if(layer.flipX) context.scale(-1, 1);
        context.drawImage(source, layer.flipX ? pivotX - layer.width : -pivotX, -pivotY, layer.width, layer.height);
        context.restore();
    }
    Object.assign(cached, { key, time, themeVersion });
    return sprite;
}

function objectImage(object, images = state.images, visualNow = state.visualNow) {
    if(object.parts) return characterImage(object, images, visualNow);
    if(object.kind === "bomb-pickup" && !object.image) return bombPileImage(object, images);
    let path = object.image;
    if(["threshold", "magic-door"].includes(object.kind) && object.frames?.length) {
        path = object.frames[object.frameIndex ?? (object.open ? object.frames.length - 1 : 0)];
    }
    if(object.kind === "force-field" && object.frames?.length) {
        path = object.frames[Math.floor(visualNow / (object.frameMs || 180)) % object.frames.length];
    }
    if(object.kind === "teleport-effect" && object.frames?.length) {
        const index = Math.floor(Math.max(0, state.now - object.createdAt) / object.frameMs);
        path = object.frames[Math.min(index, object.frames.length - 1)];
    }
    if (object.phase === "lit" && state.bomb.litFrames?.length) {
        const index = Math.floor((state.now - object.createdAt) / (state.bomb.litFrameMs || 180));
        path = state.bomb.litFrames[index % state.bomb.litFrames.length];
    }
    if (object.phase === "exploding") {
        if(!state.bomb.explosionFrames?.length) return null;
        path = state.bomb.explosionFrames[explosionFrameIndex(object)];
    }
    const image = images.get(path);
    return image?.complete && image.naturalWidth ? image : null;
}

function bombPileImage(object, images) {
    const source = images.get(state.bomb?.litFrames?.[0] || state.bomb?.image);
    if(!source?.complete || !source.naturalWidth) return null;
    const count = Math.min(10, Math.max(1, Math.floor(Number(object.quantity) || 3)));
    if(!bombPileSprites.has(source)) bombPileSprites.set(source, new Map());
    const piles = bombPileSprites.get(source);
    if(piles.has(count)) return piles.get(count);
    const rows = count === 2 ? 1 : Math.ceil((Math.sqrt(count * 8 + 1) - 1) / 2);
    const columns = count === 2 ? 2 : rows;
    const size = 128;
    const pile = document.createElement("canvas");
    pile.width = size + (columns - 1) * 70;
    pile.height = size + (rows - 1) * 40;
    const context = pile.getContext("2d");
    let remaining = count;
    for(let row = 0; row < rows; row++) {
        const inRow = Math.min(remaining, count === 2 ? 2 : row + 1);
        const left = (pile.width - size - (inRow - 1) * 70) / 2;
        for(let column = 0; column < inRow; column++) context.drawImage(source, left + column * 70, row * 40, size, size);
        remaining -= inRow;
    }
    piles.set(count, pile);
    return pile;
}

function drawMarker(context, label, x, y, width, height, exploding = false) {
    context.fillStyle = colorToHex(PALETTE.black);
    context.fillRect(x, y, width, height);
    context.strokeStyle = colorToHex(exploding ? PALETTE.white : PALETTE.yellow);
    context.lineWidth = Math.max(1, width / 30);
    context.strokeRect(x, y, width, height);
    context.fillStyle = context.strokeStyle;
    if(window.DungeonUI && !window.DungeonUI.fontLoaded) return;
    context.font = `${Math.max(5, Math.min(height * 0.42, width / Math.max(3, label.length) * 1.5))}px "Dungeon Dialogue"`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, x + width / 2, y + height / 2, width * 0.92);
}

// Luminance tint, alpha, blend, lift and float match Igoe's first encounter.
function tintedImage(source, tint, invert = false) {
    // A layer can keep its own coloring, such as inverted hair over a tinted face.
    if (!tintedImages.has(source)) tintedImages.set(source, new Map());
    const variants = tintedImages.get(source);
    const key = `${tint || "original"}${invert ? ":inverted" : ""}`;
    if (variants.has(key)) return variants.get(key);
    const output = document.createElement("canvas");
    output.width = source.naturalWidth || source.width;
    output.height = source.naturalHeight || source.height;
    const context = output.getContext("2d", { willReadFrequently: true });
    context.drawImage(source, 0, 0);
    const pixels = context.getImageData(0, 0, output.width, output.height);
    const color = PALETTE[tint];
    for (let index = 0; index < pixels.data.length; index += 4) {
        if (!pixels.data[index + 3]) continue;
        if (invert) {
            pixels.data[index] = 255 - pixels.data[index];
            pixels.data[index + 1] = 255 - pixels.data[index + 1];
            pixels.data[index + 2] = 255 - pixels.data[index + 2];
        }
        if (color) {
            const light = (pixels.data[index] * 0.2126 + pixels.data[index + 1] * 0.7152 + pixels.data[index + 2] * 0.0722) / 255;
            pixels.data[index] = color[0] * light;
            pixels.data[index + 1] = color[1] * light;
            pixels.data[index + 2] = color[2] * light;
        }
    }
    context.putImageData(pixels, 0, 0);
    variants.set(key, output);
    return output;
}

function spriteImage(object, source) {
    if(object.parts) return source; // Composed parts already carry their theme tint.
    const tint = object.beholder ? appearance.tint : object.tint || (object.kind === "portal" ? portalAppearance.color :
        object.phase !== "exploding" && ["dropped-bomb", "bomb-pickup", "door-supplies"].includes(object.kind) ? "yellow" : null);
    return source && tint ? tintedImage(source, tint) : source;
}

function renderPortrait(canvas, object, images, visualNow) {
    const context = canvas.getContext("2d");
    const image = spriteImage(object, objectImage(object, images, visualNow));
    const aspect = image ? (image.naturalWidth || image.width) / (image.naturalHeight || image.height) : 1.7;
    const height = Math.min(canvas.height * 0.9, canvas.width * 0.9 / aspect);
    const width = height * aspect;
    const left = (canvas.width - width) / 2, top = (canvas.height - height) / 2;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.globalAlpha = object.beholder ? appearance.opacity : 1;
    context.imageSmoothingEnabled = false;
    if (image) context.drawImage(image, left, top, width, height);
    else drawMarker(context, object.label || "?", left, top, width, height);
    context.restore();
}

function createShadowTexture() {
    const texture = document.createElement("canvas");
    texture.width = 128; texture.height = 48;
    const context = texture.getContext("2d");
    const image = context.createImageData(128, 48);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 128; x++) {
        const distance = Math.hypot((x + 0.5 - 64) / 64, (y + 0.5 - 24) / 24);
        if (distance >= 1) continue;
        let noise = Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263);
        noise = Math.imul(noise ^ (noise >>> 13), 1274126177);
        noise ^= noise >>> 16;
        if ((noise >>> 0) / 4294967295 > 0.56 * (1 - distance) ** 0.58) continue;
        const index = (y * 128 + x) * 4;
        image.data.set([...PALETTE.black, Math.round(255 * (0.58 + (1 - distance) * 0.42))], index);
    }
    context.putImageData(image, 0, 0);
    return texture;
}

function drawThreshold(left, top, width, height, open, context = sceneContext) {
    context.fillStyle = colorToHex(PALETTE.yellow);
    const timber = Math.max(2, width * 0.065);
    context.fillRect(left, top, timber, height);
    context.fillRect(left + width - timber, top, timber, height);
    context.fillRect(left, top, width, timber);
    context.fillRect(left, top + height - timber, width, timber);
    if(!open) {
        context.fillStyle = colorToHex(PALETTE.black);
        context.fillRect(left + timber, top + timber, width - timber * 2, height - timber * 2);
        context.fillStyle = colorToHex(PALETTE.yellow);
        for(let plank = 1; plank < 5; plank++) context.fillRect(left + width * plank / 5, top + timber, Math.max(1, timber / 3), height - timber * 2);
        context.fillRect(left + width * 0.77, top + height * 0.52, timber, timber);
    }
    context.fillStyle = colorToHex(PALETTE.white);
    for (const offset of [0.25, 0.7]) context.fillRect(left + timber / 2, top + height * offset, timber * 1.5, timber);
}

function drawVampire(left, top, width, height) {
    const rect = (x, y, w, h, color) => { sceneContext.fillStyle = colorToHex(color); sceneContext.fillRect(left + x * width, top + y * height, w * width, h * height); };
    // Angular cloak, high collar, pale face and two visible fangs.
    sceneContext.fillStyle = colorToHex(PALETTE.magenta);
    sceneContext.beginPath();
    sceneContext.moveTo(left + width * 0.5, top + height * 0.16);
    sceneContext.lineTo(left + width * 0.04, top + height);
    sceneContext.lineTo(left + width * 0.96, top + height);
    sceneContext.closePath(); sceneContext.fill();
    rect(0.3, 0.35, 0.4, 0.55, PALETTE.black);
    rect(0.16, 0.18, 0.68, 0.12, PALETTE.magenta);
    rect(0.34, 0.04, 0.32, 0.32, PALETTE.white);
    rect(0.32, 0, 0.36, 0.1, PALETTE.black);
    rect(0.39, 0.17, 0.06, 0.045, PALETTE.magenta);
    rect(0.55, 0.17, 0.06, 0.045, PALETTE.magenta);
    rect(0.4, 0.26, 0.2, 0.075, PALETTE.black);
    rect(0.42, 0.26, 0.035, 0.045, PALETTE.white);
    rect(0.545, 0.26, 0.035, 0.045, PALETTE.white);
}

function drawForceField(left, top, width, height, context = sceneContext) {
    const edge = Math.max(2, width * 0.035);
    context.fillStyle = colorToHex(PALETTE.black);
    context.fillRect(left, top, width, height);
    context.fillStyle = colorToHex(PALETTE.cyan);
    for(let line = 0; line <= 8; line++) context.fillRect(left, top + height * line / 8, width, edge);
    for(let line = 0; line <= 5; line++) context.fillRect(left + width * line / 5, top, edge, height);
    context.globalAlpha = 1;
    context.strokeStyle = colorToHex(PALETTE.magenta);
    context.lineWidth = edge;
    context.strokeRect(left, top, width, height);
}

function drawTeleport(left, top, width, height, object) {
    const progress = Math.max(0, Math.min(1, (state.now - object.createdAt) / (object.expiresAt - object.createdAt)));
    sceneContext.translate(left + width / 2, top + height / 2);
    sceneContext.rotate(Math.PI / 4);
    sceneContext.lineWidth = Math.max(2, width * 0.025);
    for(let ring = 0; ring < 3; ring++) {
        const size = width * (0.25 + ring * 0.16 + (reducedMotion ? 0.2 : progress * 0.3));
        sceneContext.strokeStyle = colorToHex(ring % 2 ? PALETTE.white : PALETTE.magenta);
        sceneContext.strokeRect(-size / 2, -size / 2, size, size);
    }
}

// Doors are a plane spanning one whole tile. Use the same rays and ceiling /
// floor projection as the walls, so no gap appears at either side or overhead.
function renderBarrier(object, image, zBuffer, horizon) {
    const normal = object.normal || (tileAt(object.x - 1, object.y) === "#" && tileAt(object.x + 1, object.y) === "#" ? "y" :
        tileAt(object.x, object.y - 1) === "#" && tileAt(object.x, object.y + 1) === "#" ? "x" : "y");
    const player = state.player;
    const crossAxis = normal === "x" ? "y" : "x";
    const edge = Math.floor(object[crossAxis]);
    const size = barrierTexture.width;
    barrierContext.clearRect(0, 0, size, size);
    if(image) {
        const isWall = object.kind === "exit-seal" || object.kind === "masonry", isPortal = object.kind === "force-field";
        // Wall/portal cutouts sit on solid brick-colored backing, like arrival.
        // The door's opening remains clear so the real hallway shows through.
        if(isWall || isPortal || (object.frames?.length && object.frameIndex === 0)) {
            barrierContext.fillStyle = colorToHex(PALETTE.black);
            barrierContext.fillRect(0, 0, size, size);
        }
        const tint = isWall ? "cyan" : isPortal ? portalAppearance.color : "yellow";
        barrierContext.drawImage(tintedImage(image, tint), 0, 0, size, size);
    }
    else if(object.kind === "force-field") drawForceField(0, 0, size, size, barrierContext);
    else if(object.kind === "masonry") {
        barrierContext.fillStyle = colorToHex(PALETTE.black);
        barrierContext.fillRect(0, 0, size, size);
        barrierContext.strokeStyle = colorToHex(PALETTE.cyan);
        barrierContext.lineWidth = 3;
        for(let row = 0; row < 8; row++) for(let column = -1; column < 4; column++) {
            barrierContext.strokeRect(column * 64 + (row % 2) * 32, row * 32, 64, 32);
        }
    }
    else if(object.kind === "exit-seal") drawMarker(barrierContext, object.label, 0, 0, size, size);
    else drawThreshold(0, 0, size, size, object.open, barrierContext);
    if(object.kind === "masonry") {
        const progress = Math.max(0, Math.min(1, (state.now - object.startedAt) / (object.finishesAt - object.startedAt)));
        const rows = Math.min(8, 1 + Math.floor(progress * 8));
        barrierContext.clearRect(0, 0, size, size * (8 - rows) / 8);
    }
    for(let x = 0; x < RENDER_W; x++) {
        const angle = player.dir + ((2 * (x + 0.5)) / RENDER_W - 1) * FOV / 2;
        const ray = { x: Math.cos(angle), y: Math.sin(angle) };
        const distance = (object[normal] - player[normal]) / ray[normal];
        const hit = player[crossAxis] + distance * ray[crossAxis];
        const depth = distance * Math.cos(angle - player.dir);
        if(distance <= 0 || depth < 0.01 || depth > zBuffer[x] + 0.015 || hit < edge || hit >= edge + 1) continue;
        const height = RENDER_H / depth;
        const sourceX = Math.min(size - 1, Math.floor((hit - edge) * size));
        sceneContext.drawImage(barrierTexture, sourceX, 0, 1, size, x, horizon - height / 2, 1, height);
    }
}

function renderObjects(zBuffer, horizon) {
    const player = state.player;
    const forwardX = Math.cos(player.dir), forwardY = Math.sin(player.dir);
    const visible = state.objects.map(object => {
        const dx = object.x - player.x, dy = object.y - player.y;
        return { object, depth: dx * forwardX + dy * forwardY, side: dx * -forwardY + dy * forwardX };
    }).filter(entry => entry.depth > 0.08).sort((a, b) => b.depth - a.depth);
    for (const { object, depth, side } of visible) {
        const source = objectImage(object);
        if(["threshold", "magic-door", "force-field", "exit-seal", "masonry"].includes(object.kind)) {
            renderBarrier(object, source, zBuffer, horizon);
            continue;
        }
        const exploding = object.phase === "exploding";
        const image = spriteImage(object, source);
        const pulse = object.phase === "lit" ? 1 + Math.sin(state.now / 80) * 0.07 : 1;
        const safeDepth = object.beholder ? Math.max(0.82, depth) : depth;
        const projection = object.beholder ? CAMERA_PLANE : RENDER_H;
        const height = Math.min(RENDER_H * 1.72, projection * (object.height || 0.3) / safeDepth) * pulse * (exploding ? (object.explosionScale ?? 2.6) : 1);
        const aspect = image ? (image.naturalWidth || image.width) / (image.naturalHeight || image.height) : ["threshold", "magic-door", "force-field", "exit-seal"].includes(object.kind) ? 0.8 : object.kind === "monster" ? 0.65 : 1.7;
        const width = height * aspect;
        const now = reducedMotion ? 0 : state.visualNow;
        const floatX = object.beholder && !reducedMotion ? (Math.sin(now * 0.00135) + Math.sin(now * 0.00217 + 1.7) * 0.42) * width * 0.052 : 0;
        const floatY = object.beholder && !reducedMotion ? (Math.sin(now * 0.00168 + 0.6) + Math.sin(now * 0.00273) * 0.36) * height * 0.048 : 0;
        const centerX = RENDER_W / 2 + side / depth * CAMERA_PLANE + floatX;
        const left = centerX - width / 2;
        const dialogueLift = object.beholder && object.speaking ? height * 0.18 * Math.max(0, Math.min(1, (2.5 - safeDepth) / 1.6)) : 0;
        const top = object.centerHeight !== undefined ? horizon + RENDER_H * (0.5 - object.centerHeight) / depth - height / 2 : object.beholder ? horizon + CAMERA_PLANE * 0.48 / safeDepth - height - height * 0.14 - floatY - dialogueLift : horizon + RENDER_H * 0.5 / depth - height;
        const rotation = exploding && image ? explosionRotation(object) : 0;
        // Clip against walls using the rotated bounds so the corners stay visible.
        const clipWidth = Math.abs(Math.cos(rotation)) * width + Math.abs(Math.sin(rotation)) * height;
        const clipLeft = centerX - clipWidth / 2;
        if (clipLeft > RENDER_W || clipLeft + clipWidth < 0) continue;
        sceneContext.save();
        sceneContext.beginPath();
        for (let x = Math.max(0, Math.floor(clipLeft)); x < Math.min(RENDER_W, clipLeft + clipWidth); x += 1) {
            if (depth < zBuffer[x] - 0.08) sceneContext.rect(x, 0, 1, RENDER_H);
        }
        sceneContext.clip();
        if (object.beholder) {
            shadowTexture ||= createShadowTexture();
            const shadowHeight = Math.max(8, height * 0.11);
            sceneContext.globalAlpha = appearance.shadowOpacity;
            sceneContext.imageSmoothingEnabled = false;
            sceneContext.drawImage(shadowTexture, centerX - width * 0.43, horizon + CAMERA_PLANE * 0.5 / safeDepth - shadowHeight / 2, width * 0.86, shadowHeight);
            sceneContext.globalAlpha = appearance.opacity;
            sceneContext.globalCompositeOperation = appearance.blend;
        } else if (object.kind === "portal") {
            sceneContext.globalAlpha = 1;
            sceneContext.fillStyle = colorToHex(PALETTE.black);
            sceneContext.fillRect(left, top, width, height);
            sceneContext.globalCompositeOperation = portalAppearance.blend;
            sceneContext.imageSmoothingEnabled = true;
        }
        if (image && exploding) {
            sceneContext.translate(centerX, top + height / 2);
            sceneContext.rotate(rotation);
            sceneContext.drawImage(image, -width / 2, -height / 2, width, height);
        } else if (image) sceneContext.drawImage(image, left, top, width, height);
        else if (object.kind === "threshold" || object.kind === "magic-door") drawThreshold(left, top, width, height, object.open);
        else if (object.kind === "monster") drawVampire(left, top, width, height);
        else if (object.kind === "force-field") drawForceField(left, top, width, height);
        else if (object.kind === "teleport-effect") drawTeleport(left, top, width, height, object);
        else if (object.kind !== "portal") drawMarker(sceneContext, exploding ? "BOOM" : object.label || "?", left, top, width, height, exploding);
        sceneContext.restore();
    }
}

function renderCast(now) {
    if (!state.casting) return;
    const elapsed = now - state.casting.start;
    const amount = Math.min(1, elapsed / 700);
    const hand = state.images.get(state.bomb.handImage);
    const lift = Math.sin(Math.PI * amount) * 185;
    if (hand?.complete && hand.naturalWidth) {
        const width = 260, height = width * hand.naturalHeight / hand.naturalWidth;
        sceneContext.drawImage(hand, RENDER_W / 2 - width / 2, RENDER_H - lift, width, height);
    }
    // The released bomb travels from the hand to its floor position.
    if (elapsed >= 140 && elapsed < 470) {
        const progress = (elapsed - 140) / 330;
        const size = 55 - progress * 20;
        const x = RENDER_W / 2 - size / 2;
        const y = RENDER_H - 150 - Math.sin(progress * Math.PI) * 45 + progress * 30;
        const bomb = objectImage({ image: state.bomb.image, phase: "lit", createdAt: state.casting.start });
        if (bomb) sceneContext.drawImage(tintedImage(bomb, "yellow"), x, y, size, size);
        else drawMarker(sceneContext, "BOMB", x, y, size, size * 0.6);
    }
}

return {
    applyTheme,
    renderPortrait,
    render(player, cameraBob, objects, images, casting, now, bomb, visualNow = now) {
        Object.assign(state, { player, cameraBob, objects, images, casting, now, bomb, visualNow });
        state.exitOpen = objects.some(object => object.kind === "magic-door" && (object.open || object.frameIndex > 0));
        renderWorld(now);
    }
};
};
