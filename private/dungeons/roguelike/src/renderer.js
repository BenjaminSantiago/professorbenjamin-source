"use strict";

// Focused renderer adapted from igoes-beholder/src/app.js. Keep its wall,
// checker-floor, ceiling and Floyd-Steinberg diffusion appearance intact.
window.createRoguelikeRenderer = function(canvas, map) {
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
const state = { player: null, cameraBob: 0, objects: [], images: null, casting: null,
    bomb: null, now: 0, wallAppearance: { verticalMortarWidth: 2, verticalCapture: 0.5 } };
function tileAt(x, y) { return map[Math.floor(y)]?.[Math.floor(x)] ?? "#"; }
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

function objectImage(object) {
    let path = object.image;
    if (object.phase === "lit" && state.bomb.litFrames?.length) {
        const index = Math.floor((state.now - object.createdAt) / (state.bomb.litFrameMs || 180));
        path = state.bomb.litFrames[index % state.bomb.litFrames.length];
    }
    if (object.phase === "exploding" && state.bomb.explosionFrames?.length) {
        const index = Math.floor((state.now - object.explodedAt) / (state.bomb.explosionFrameMs || 90));
        path = state.bomb.explosionFrames[Math.min(index, state.bomb.explosionFrames.length - 1)];
    }
    const image = state.images.get(path);
    return image?.complete && image.naturalWidth ? image : null;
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

function renderObjects(zBuffer, horizon) {
    const player = state.player;
    const forwardX = Math.cos(player.dir), forwardY = Math.sin(player.dir);
    const visible = state.objects.map((object) => {
        const dx = object.x - player.x, dy = object.y - player.y;
        return { object, depth: dx * forwardX + dy * forwardY, side: dx * -forwardY + dy * forwardX };
    }).filter((entry) => entry.depth > 0.08).sort((a, b) => b.depth - a.depth);
    for (const { object, depth, side } of visible) {
        const image = objectImage(object);
        const exploding = object.phase === "exploding";
        const pulse = object.phase === "lit" ? 1 + Math.sin(state.now / 80) * 0.07 : 1;
        const height = Math.min(RENDER_H * 1.7, RENDER_H * (object.height || 0.3) / depth) * pulse * (exploding ? 2 : 1);
        const width = height * (image ? image.naturalWidth / image.naturalHeight : 1.7);
        const left = RENDER_W / 2 + side / depth * CAMERA_PLANE - width / 2;
        const top = horizon + RENDER_H * 0.5 / depth - height;
        if (left > RENDER_W || left + width < 0) continue;
        sceneContext.save();
        sceneContext.beginPath();
        for (let x = Math.max(0, Math.floor(left)); x < Math.min(RENDER_W, left + width); x += 1) {
            if (depth < zBuffer[x] - 0.08) sceneContext.rect(x, 0, 1, RENDER_H);
        }
        sceneContext.clip();
        if (image) sceneContext.drawImage(image, left, top, width, height);
        else drawMarker(sceneContext, exploding ? "BOOM" : object.label || "?", left, top, width, height, exploding);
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
        const bomb = state.images.get(state.bomb.image || state.bomb.litFrames?.[0]);
        if (bomb?.complete && bomb.naturalWidth) sceneContext.drawImage(bomb, x, y, size, size);
        else drawMarker(sceneContext, "BOMB", x, y, size, size * 0.6);
    }
}

return {
    applyTheme,
    render(player, cameraBob, objects, images, casting, now, bomb) {
        Object.assign(state, { player, cameraBob, objects, images, casting, now, bomb });
        renderWorld(now);
    }
};
};

