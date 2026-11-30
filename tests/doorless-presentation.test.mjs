import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const rendererSource = fs.readFileSync('private/dungeons/doorless-dungeon/src/renderer.js', 'utf8');

// Inspect the real canvas compositing commands without claiming screenshot QA.
function rendererHarness(portalSettings = null, options = {}, map = ['###', '#.#', '#.#', '###'], reducedMotion = false) {
    const surfaces = [];
    function surface() {
        const canvas = { width: 0, height: 0 };
        const calls = [];
        let pixels;
        const stack = [];
        const context = {
            calls, fills: [], clears: [], globalAlpha: 1, globalCompositeOperation: 'source-over',
            transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
            createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
            putImageData: image => { pixels = image; },
            getImageData: () => ({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
            drawImage(image, ...coordinates) {
                if (image.pixels) pixels = { width: image.naturalWidth, height: image.naturalHeight, data: image.pixels };
                else if (image.readPixels?.()) pixels = image.readPixels();
                calls.push({ image, coordinates, alpha: this.globalAlpha, blend: this.globalCompositeOperation, transform: { ...this.transform } });
            },
            save() { stack.push([this.globalAlpha, this.globalCompositeOperation, { ...this.transform }]); },
            restore() { [this.globalAlpha, this.globalCompositeOperation, this.transform] = stack.pop(); },
            translate(x, y) { this.transform.x += x; this.transform.y += y; },
            rotate(angle) { this.transform.rotation += angle; },
            scale(x, y) { this.transform.scaleX *= x; this.transform.scaleY *= y; },
            fillRect(...coordinates) { this.fills.push({ coordinates, color: this.fillStyle, alpha: this.globalAlpha }); },
            beginPath() {}, rect() {}, clip() {}, clearRect(...coordinates) { this.clears.push(coordinates); }, strokeRect() {}, fillText() {},
            moveTo() {}, lineTo() {}, closePath() {}, fill() {}
        };
        canvas.getContext = () => context;
        canvas.readPixels = () => pixels;
        surfaces.push(canvas);
        return canvas;
    }
    const document = { createElement: surface, documentElement: { style: { setProperty() {} } } };
    const window = { matchMedia: () => ({ matches: reducedMotion }), localStorage: { getItem: () => JSON.stringify(portalSettings) } };
    const context = vm.createContext({ window, document, Uint8Array, Uint8ClampedArray, Float32Array });
    vm.runInContext(rendererSource.replace('    applyTheme,', '    applyTheme, inspect: { state, renderObjects, renderCast, frameDepth, tintedImages, objectImage, barrierTexture },'), context);
    const renderer = window.createDoorlessRenderer(surface(), map, options);
    const image = { src: 'test.png', complete: true, naturalWidth: 1, naturalHeight: 1, pixels: new Uint8ClampedArray([255, 255, 255, 128]) };
    const { state, renderObjects } = renderer.inspect;
    Object.assign(state, { player: { x: 1.5, y: 2.5, dir: -Math.PI / 2 }, images: new Map([['test.png', image]]), now: 0, visualNow: 0 });
    const scene = surfaces[1].getContext('2d');
    return { renderer, state, image, scene, window, draw() { scene.calls.length = 0; renderObjects(new Float32Array(760).fill(20), 240); return [...scene.calls]; }, cast(now) { scene.calls.length = 0; state.now = now; renderer.inspect.renderCast(now); return [...scene.calls]; } };
}

test('masonry rises in solid brick rows, keeps the wall tint, and never fades the scene', () => {
    const h = rendererHarness();
    h.state.objects = [{ kind: 'masonry', x: 1.5, y: 1.5, image: 'test.png', startedAt: 0, finishesAt: 1500 }];
    h.renderer.applyTheme({ background: '#000000', foreground: '#ffffff', colors: ['#00ffff', '#ff00ff', '#ffff00'] });
    const texture = h.renderer.inspect.barrierTexture.getContext('2d');
    for(const [now, clearHeight] of [[0, 224], [750, 96], [1499, 0]]) {
        h.state.now = now;
        const draws = h.draw();
        assert.ok(draws.length > 0);
        assert.ok(draws.every(draw => draw.alpha === 1 && draw.blend === 'source-over'));
        assert.deepEqual(texture.clears.at(-1), [0, 0, 256, clearHeight]);
        assert.equal(texture.fills.at(-1).alpha, 1);
        assert.deepEqual([...texture.calls.at(-1).image.readPixels().data], [0, 255, 255, 128]);
    }
});

test('Beholder matches the first episode transparency, tint, shadow and floating', () => {
    const h = rendererHarness();
    h.state.objects = [{ x: 1.5, y: 1.5, height: 0.84, image: 'test.png', beholder: true }];
    const [shadow, sprite] = h.draw();
    assert.equal(shadow.alpha, 0.22);
    assert.equal(shadow.image.width, 128);
    assert.equal(shadow.image.height, 48);
    assert.ok(shadow.image.readPixels().data.some((value, index) => index % 4 === 3 && value > 0 && value < 255));
    assert.equal(sprite.alpha, 0.75);
    assert.equal(sprite.blend, 'source-over');
    assert.deepEqual([...sprite.image.readPixels().data], [255, 43, 214, 128], 'magenta tint retains source transparency');
    h.state.visualNow = 420;
    const next = h.draw()[1];
    assert.notEqual(next.coordinates[0], sprite.coordinates[0], 'horizontal float continues between idle frames');
    assert.notEqual(next.coordinates[1], sprite.coordinates[1], 'vertical float continues between idle frames');
    const restingTop = next.coordinates[1];
    h.state.objects[0].speaking = true;
    assert.ok(h.draw()[1].coordinates[1] < restingTop, 'speech lifts the floating body above bottom dialogue');
    h.renderer.applyTheme({ colors: ['#00ffff', '#aa22cc', '#ffff00'] });
    assert.deepEqual([...h.draw()[1].image.readPixels().data], [170, 34, 204, 128], 'theme changes invalidate cached sprite tint');
    h.scene.calls.length = 0;
    h.renderer.renderPortrait({ width: 320, height: 360, getContext: () => h.scene }, h.state.objects[0], h.state.images, 420);
    assert.equal(h.scene.calls[0].alpha, 0.75, 'the party portrait uses the same transparency');
    assert.equal(h.scene.globalAlpha, 1, 'Beholder transparency does not leak into other sprites');
});

test('assembled characters share the Beholder tint at full opacity in the world and centered party portraits', () => {
    const h = rendererHarness();
    h.image.pixels[3] = 255;
    const character = { x: 1.5, y: 1.5, height: 0.7, tint: 'magenta', parts: {
        width: 256, height: 512, layers: [{ image: 'test.png', x: 0, y: 0, width: 256, height: 512 }]
    } };
    h.state.objects = [character];
    const [sprite] = h.draw();
    assert.equal(sprite.alpha, 1);
    assert.equal(sprite.image.width, 256);
    assert.equal(sprite.image.height, 512);
    assert.deepEqual([...sprite.image.readPixels().data], [255, 43, 214, 255]);
    const portrait = { width: 320, height: 360, getContext: () => h.scene };
    h.scene.calls.length = 0;
    h.renderer.renderPortrait(portrait, character, h.state.images, 0);
    const [draw] = h.scene.calls;
    assert.equal(draw.image, sprite.image, 'party art reuses the same tinted composition');
    assert.equal(draw.alpha, 1);
    assert.equal(draw.coordinates[0] + draw.coordinates[2] / 2, 160);
    assert.equal(draw.coordinates[1] + draw.coordinates[3] / 2, 180);

    // A different composition must not collide with a canvas lacking a src URL.
    h.state.images.set('dim.png', { ...h.image, src: 'dim.png', pixels: new Uint8ClampedArray([100, 100, 100, 255]) });
    h.state.objects = [{ ...character, parts: { ...character.parts, layers: [{ image: 'dim.png', x: 0, y: 0, width: 256, height: 512 }] } }];
    assert.deepEqual([...h.draw()[0].image.readPixels().data], [100, 17, 84, 255]);
    h.renderer.applyTheme({ colors: ['#00ffff', '#aa22cc', '#ffff00'] });
    h.state.objects = [character];
    assert.deepEqual([...h.draw()[0].image.readPixels().data], [170, 34, 204, 255], 'theme changes recolor the composition');
});

test('both supplied characters wiggle each part independently, mirror the second arm, and animate only the speaking face', () => {
    const scope = { window: {} };
    vm.runInNewContext(fs.readFileSync('private/dungeons/doorless-dungeon/src/scene.js', 'utf8'), scope);
    for (const [index, character] of scope.window.DOORLESS_SCENE.characters.slice(0, 2).entries()) {
        const h = rendererHarness();
        const paths = [...new Set(character.parts.layers.flatMap(layer => [layer.image, ...(layer.talkFrames || [])]))];
        h.image.pixels[3] = 255;
        h.state.images = new Map(paths.map(src => [src, { ...h.image, src }]));
        h.state.objects = [{ ...character, x: 1.5, y: 1.5 }];
        const canvas = h.draw()[0].image;
        const context = canvas.getContext('2d');
        const count = character.parts.layers.length;
        const resting = context.calls.slice(-count);
        assert.equal(canvas.width, character.parts.width + 16, 'padding leaves room for movement');
        assert.ok(resting.every(draw => draw.alpha === 1));
        assert.deepEqual(resting.map(draw => draw.transform.scaleX), index === 1 ? [1, -1, 1, 1, 1] : [1, 1, 1]);
        assert.deepEqual([...canvas.readPixels().data], index === 1 ? [0, 217, 255, 255] : [255, 43, 214, 255]);

        const cachedTints = h.renderer.inspect.tintedImages.size;
        for (let time = 200; time <= 3000; time += 200) {
            h.state.visualNow = time;
            assert.equal(h.draw()[0].image, canvas, 'animation reuses one composition canvas');
        }
        assert.equal(h.renderer.inspect.tintedImages.size, cachedTints, 'poses do not accumulate tinted canvases');
        const moving = context.calls.slice(-count);
        const displacements = moving.map((draw, layer) => {
            assert.notDeepEqual(draw.transform, resting[layer].transform, `part ${layer} moves`);
            assert.ok(Math.abs(draw.transform.rotation) <= 0.014, 'rotation stays below one degree');
            return [draw.transform.x - resting[layer].transform.x, draw.transform.y - resting[layer].transform.y];
        });
        assert.equal(new Set(displacements.map(value => JSON.stringify(value))).size, count, 'each part follows its own motion');

        const face = character.parts.layers.at(-1);
        const sourcePath = draw => draw.image.getContext('2d').calls[0].image.src;
        h.window.DungeonStandards = { speech: { activeSpeaker: character.id } };
        h.state.visualNow = 180;
        h.draw();
        assert.equal(sourcePath(context.calls.at(-1)), face.talkFrames[1]);
        h.state.visualNow = 360;
        h.draw();
        assert.equal(sourcePath(context.calls.at(-1)), face.talkFrames[0]);
        h.window.DungeonStandards.speech.activeSpeaker = null;
        h.state.visualNow = 540;
        h.draw();
        assert.equal(sourcePath(context.calls.at(-1)), face.image);

        h.renderer.applyTheme({ colors: ['#2255cc', '#aa22cc', '#ffff00'] });
        assert.deepEqual([...h.draw()[0].image.readPixels().data], index === 1 ? [34, 85, 204, 255] : [170, 34, 204, 255]);
        const quiet = rendererHarness(null, {}, undefined, true);
        quiet.state.images = h.state.images;
        quiet.state.objects = h.state.objects;
        const still = quiet.draw()[0].image;
        const stillContext = still.getContext('2d');
        const draws = stillContext.calls.length;
        assert.ok(stillContext.calls.every(draw => draw.transform.rotation === 0));
        quiet.state.visualNow = 1000;
        assert.equal(quiet.draw()[0].image, still);
        assert.equal(stillContext.calls.length, draws, 'reduced motion keeps the idle pose still');
    }
});

test('Guy 03 layers inverted hair with the character tint over both faces while preserving transparency', () => {
    const scope = { window: {} };
    vm.runInNewContext(fs.readFileSync('private/dungeons/doorless-dungeon/src/scene.js', 'utf8'), scope);
    const character = scope.window.DOORLESS_SCENE.characters[2];
    const h = rendererHarness();
    const paths = [...new Set(character.parts.layers.flatMap(layer => [layer.image, ...(layer.talkFrames || [])]))];
    h.state.images = new Map(paths.map(src => [src, { ...h.image, src }]));
    const hair = character.parts.layers.at(-1);
    const face = character.parts.layers.find(layer => layer.talkFrames);
    const hairPixels = new Uint8ClampedArray([255, 255, 255, 255, 64, 128, 192, 128, 7, 11, 13, 0]);
    h.state.images.set(hair.image, { ...h.image, src: hair.image, naturalWidth: 3, pixels: hairPixels });
    h.state.objects = [{ ...character, x: 1.5, y: 1.5 }];
    const sprite = h.draw()[0].image;
    const context = sprite.getContext('2d');
    const calls = () => context.calls.slice(-character.parts.layers.length);
    const sourcePath = call => call.image.getContext('2d').calls[0].image.src;
    assert.equal(sourcePath(calls().at(-1)), hair.image, 'hair is drawn on top of the face');
    assert.equal(sourcePath(calls().at(-2)), face.image);
    assert.deepEqual([...calls().at(-2).image.readPixels().data], [255, 242, 56, 128]);
    const inverted = [0, 0, 0, 255, 136, 129, 30, 128, 7, 11, 13, 0];
    assert.deepEqual([...calls().at(-1).image.readPixels().data], inverted);
    assert.deepEqual([...hairPixels], [255, 255, 255, 255, 64, 128, 192, 128, 7, 11, 13, 0], 'the supplied source stays unchanged');
    const rest = calls().map(call => call.transform);
    h.window.DungeonStandards = { speech: { activeSpeaker: character.id } };
    h.state.visualNow = 180;
    assert.equal(h.draw()[0].image, sprite);
    assert.equal(sourcePath(calls().at(-2)), face.talkFrames[1]);
    assert.deepEqual([...calls().at(-1).image.readPixels().data], inverted);
    assert.ok(calls().every((call, index) => JSON.stringify(call.transform) !== JSON.stringify(rest[index])), 'hair and body keep their subtle motion');
    h.renderer.applyTheme({ colors: ['#00ffff', '#ff00ff', '#2255cc'] });
    h.draw();
    assert.deepEqual([...calls().at(-2).image.readPixels().data], [34, 85, 204, 128]);
    assert.deepEqual([...calls().at(-1).image.readPixels().data], [0, 0, 0, 255, 18, 45, 109, 128, 7, 11, 13, 0], 'inverted hair follows the body theme');
});

test('ground bomb pickups clump copies of the first frame and keep that frame throughout the fuse animation clock', () => {
    const h = rendererHarness();
    const frames = ['assets/items/bomb__01.png', 'assets/items/bomb__02.png'];
    const sources = frames.map(src => ({ ...h.image, src }));
    h.state.images = new Map(frames.map((path, index) => [path, sources[index]]));
    h.state.bomb = { image: frames[0], litFrames: frames, litFrameMs: 180 };
    for(const quantity of [1, 3, 5]) {
        h.state.objects = [{ x: 1.5, y: 1.5, height: 0.3, kind: 'bomb-pickup', quantity }];
        const tinted = h.draw()[0].image;
        const pile = tinted.getContext('2d').calls[0].image;
        const copies = pile.getContext('2d').calls;
        assert.equal(copies.length, quantity);
        assert.ok(copies.every(copy => copy.image === sources[0]));
        assert.ok(quantity === 1 ? pile.width === 128 : pile.width < quantity * 128, 'a single bomb stays whole and multiple bombs overlap in a compact clump');
        assert.deepEqual([...tinted.readPixels().data], [255, 242, 56, 128]);
        h.state.now = 540;
        assert.equal(h.draw()[0].image, tinted, 'the pile stays on the first frame and reuses its canvas');
    }
    h.renderer.applyTheme({ colors: ['#00ffff', '#ff00ff', '#2255cc'] });
    assert.deepEqual([...h.draw()[0].image.readPixels().data], [34, 85, 204, 128]);
});

test('arrival portal honors stored tint while keeping full opacity and normal compositing', () => {
    const h = rendererHarness();
    h.state.objects = [{ x: 1.5, y: 1.5, height: 1, image: 'test.png', kind: 'portal' }];
    const [portal] = h.draw();
    assert.equal(portal.alpha, 1);
    assert.equal(portal.blend, 'source-over');
    assert.deepEqual([...portal.image.readPixels().data], [255, 43, 214, 128]);
    const customized = rendererHarness({ color: 'cyan', opacity: 0.8, blend: 'screen' });
    customized.state.objects = h.state.objects;
    const [other] = customized.draw();
    assert.equal(other.alpha, 1);
    assert.equal(other.blend, 'source-over');
    assert.deepEqual([...other.image.readPixels().data], [0, 217, 255, 128]);
});

test('doorways span the entire tile from either orientation, including at close range', () => {
    for(const normal of ['x', 'y']) for(const distance of [0.4, 1, 2]) {
        const h = rendererHarness();
        h.state.player = normal === 'y' ? { x: 1.5, y: 1.5 + distance, dir: -Math.PI / 2 } : { x: 1.5 + distance, y: 1.5, dir: Math.PI };
        h.state.objects = [{ x: 1.5, y: 1.5, normal, kind: 'threshold', open: false, height: 1 }];
        const slices = h.draw();
        const expected = [];
        for(let x = 0; x < 760; x++) {
            const cross = distance * Math.tan(((2 * (x + 0.5)) / 760 - 1) * Math.PI / 6);
            if(Math.abs(cross) < 0.5) expected.push(x);
        }
        assert.deepEqual(slices.map(slice => slice.coordinates[4]), expected, `${normal} plane at ${distance} tiles`);
        for(const slice of slices) {
            assert.ok(Math.abs(slice.coordinates[7] - 480 / distance) < 0.00001, 'ceiling-to-floor height matches the walls');
            assert.ok(Math.abs(slice.coordinates[5] - (240 - 240 / distance)) < 0.00001);
            assert.equal(slice.alpha, 1);
        }
    }
});

test('supplied door frames leave the open passage clear while the wall and second portal use solid theme backing', () => {
    const scope = { window: {} };
    vm.runInNewContext(fs.readFileSync('private/dungeons/doorless-dungeon/src/scene.js', 'utf8'), scope);
    const scene = scope.window.DOORLESS_SCENE, h = rendererHarness();
    const paths = [...scene.door.frames, ...scene.exit.forceFieldFrames, scene.exit.sealedImage];
    h.state.images = new Map(paths.map(src => [src, { ...h.image, src }]));
    const barrier = h.renderer.inspect.barrierTexture.getContext('2d');
    const lastPath = () => barrier.calls.at(-1).image.getContext('2d').calls[0].image.src;
    const pixels = () => [...barrier.calls.at(-1).image.readPixels().data];
    const draw = object => { h.state.objects = [{ x: 1.5, y: 1.5, ...object }]; h.draw(); };
    for(const kind of ['threshold', 'magic-door']) {
        for(const frameIndex of [0, 1, 2, 3, 4, 3, 2, 1, 0]) {
            const previousFills = barrier.fills.length;
            draw({ kind, frames: scene.door.frames, frameIndex });
            assert.equal(lastPath(), scene.door.frames[frameIndex]);
            assert.deepEqual(pixels(), [255, 242, 56, 128]);
            assert.equal(barrier.fills.length - previousFills, frameIndex === 0 ? 1 : 0, 'opening frames reveal the actual scene through their cutout');
        }
    }
    for(const [background, colors] of [['#030508', ['#00d9ff', '#ff2bd6', '#fff238']], ['#112233', ['#cc3311', '#3355ee', '#77aa22']]]) {
        h.renderer.applyTheme({ background, colors });
        draw({ kind: 'exit-seal', image: scene.exit.sealedImage });
        assert.equal(lastPath(), scene.exit.sealedImage);
        assert.deepEqual(pixels().slice(0, 3), colors[0].slice(1).match(/../g).map(value => parseInt(value, 16)), 'white wall art matches the wall-line accent');
        assert.deepEqual(barrier.fills.at(-1), { coordinates: [0, 0, 256, 256], color: background, alpha: 1 });
        for(const time of [0, 180, 360, 540, 720]) {
            h.state.visualNow = time;
            draw({ kind: 'force-field', frames: scene.exit.forceFieldFrames, frameMs: 180 });
            assert.equal(lastPath(), scene.exit.forceFieldFrames[time / 180 % 4]);
            assert.deepEqual(pixels().slice(0, 3), colors[1].slice(1).match(/../g).map(value => parseInt(value, 16)), 'second portal shares the arrival tint');
            assert.deepEqual(barrier.fills.at(-1), { coordinates: [0, 0, 256, 256], color: background, alpha: 1 });
        }
    }
});

test('the vampire assembles eight yellow segments per arm, mirrored pink hands, blue torso, and animated cape and face', () => {
    const scope = { window: {} };
    vm.runInNewContext(fs.readFileSync('private/dungeons/doorless-dungeon/src/scene.js', 'utf8'), scope);
    const vampire = scope.window.DOORLESS_SCENE.objects.find(object => object.kind === 'monster');
    const h = rendererHarness();
    const paths = [...new Set(vampire.parts.layers.flatMap(layer => [layer.image, ...(layer.talkFrames || []), ...(layer.idleFrames || [])]))];
    h.state.images = new Map(paths.map(src => [src, { ...h.image, src }]));
    h.state.objects = [{ ...vampire, x: 1.5, y: 1.5 }];
    const composition = h.draw()[0].image, context = composition.getContext('2d');
    const draws = () => context.calls.slice(-vampire.parts.layers.length);
    const source = draw => draw.image.getContext('2d').calls[0].image.src;
    const matching = part => draws().filter(draw => source(draw).includes(part));
    const arms = matching('armBALL');
    assert.equal(arms.length, 16);
    assert.equal(arms.filter(draw => draw.transform.x < composition.width / 2).length, 8);
    assert.equal(arms.filter(draw => draw.transform.x > composition.width / 2).length, 8);
    const hands = matching('__hand');
    assert.deepEqual(hands.map(draw => draw.transform.scaleX), [-1, 1], 'thumbs face inward on the raised hands');
    for(const [part, tint] of [['armBALL', [255, 242, 56]], ['__head', [255, 43, 214]], ['__hand', [255, 43, 214]], ['__torso', [0, 217, 255]]]) {
        for(const draw of matching(part)) {
            assert.deepEqual([...draw.image.readPixels().data], [...tint, 128]);
            assert.equal(draw.alpha, 1);
        }
    }
    for(const [time, frame] of [[240, '02'], [480, '03'], [720, '01']]) {
        h.state.visualNow = time; h.draw();
        assert.ok(source(matching('__cape')[0]).endsWith(`__${frame}.png`));
    }
    h.window.DungeonStandards = { speech: { activeSpeaker: 'vampire' } };
    h.state.visualNow = 180; h.draw();
    assert.ok(source(matching('__head')[0]).endsWith('__02.png'));
    h.window.DungeonStandards.speech.activeSpeaker = null;
    h.draw();
    assert.ok(source(matching('__head')[0]).endsWith('__01.png'));
    h.renderer.applyTheme({ colors: ['#112233', '#445566', '#778899'] });
    h.draw();
    for(const [part, color] of [['__head', [68, 85, 102]], ['__hand', [68, 85, 102]], ['__torso', [17, 34, 51]], ['armBALL', [119, 136, 153]]]) {
        assert.deepEqual([...matching(part)[0].image.readPixels().data], [...color, 128]);
    }
    h.scene.calls.length = 0;
    h.renderer.renderPortrait({ width: 320, height: 360, getContext: () => h.scene }, vampire, h.state.images, h.state.visualNow);
    assert.equal(h.scene.calls[0].image, composition, 'P and the pursuing vampire share one composition');
});

test('vampire arms grow toward the hands and pass a delayed wave through connected local joints', () => {
    const scope = { window: {} };
    vm.runInNewContext(fs.readFileSync('private/dungeons/doorless-dungeon/src/scene.js', 'utf8'), scope);
    const vampire = scope.window.DOORLESS_SCENE.objects.find(object => object.kind === 'monster');
    const parts = vampire.parts, h = rendererHarness();
    const paths = [...new Set(parts.layers.flatMap(layer => [layer.image, ...(layer.idleFrames || []), ...(layer.talkFrames || [])]))];
    h.state.images = new Map(paths.map(src => [src, { ...h.image, src }]));
    h.state.objects = [{ ...vampire, x: 1.5, y: 1.5 }];
    const snapshot = time => {
        h.state.visualNow = time;
        const sprite = h.draw()[0].image;
        const calls = sprite.getContext('2d').calls.slice(-parts.layers.length);
        return parts.layers.map((layer, index) => ({ layer, ...calls[index] }));
    };
    const armAt = (draws, chain) => draws.filter(draw => draw.layer.chain === chain.id && draw.layer.image.includes('armBALL'));
    const localTurns = (draws, chain) => {
        let parentRotation = draws.find(draw => draw.layer.id === chain.parent).transform.rotation;
        return armAt(draws, chain).map(draw => {
            const turn = draw.transform.rotation - parentRotation;
            parentRotation = draw.transform.rotation;
            return turn;
        });
    };
    for(const chain of parts.chains) {
        const rest = snapshot(0), balls = armAt(rest, chain);
        assert.ok(balls[0].coordinates[2] > 44, 'even the shoulder ball is larger than before');
        assert.ok(balls.slice(1).every((ball, index) => ball.coordinates[2] > balls[index].coordinates[2]), 'each successive ball grows');
        const firstTurns = localTurns(snapshot(250), chain);
        const laterTurns = localTurns(snapshot(250 + chain.delayMs), chain);
        for(let index = 1; index < balls.length; index++) {
            assert.ok(Math.abs(laterTurns[index] - firstTurns[index - 1]) < 1e-9, 'each local bend follows its predecessor after the configured delay');
        }
        assert.ok(new Set(firstTurns.map(turn => turn.toFixed(6))).size > 1, 'the joints do not all sway in phase');
    }
    for(let time = 0; time <= 4400; time += 100) {
        const draws = snapshot(time);
        for(const chain of parts.chains) {
            const balls = armAt(draws, chain);
            for(let index = 1; index < balls.length; index++) {
                const actual = Math.hypot(balls[index].transform.x - balls[index - 1].transform.x, balls[index].transform.y - balls[index - 1].transform.y);
                const expected = Math.hypot(chain.points[index].x - chain.points[index - 1].x, chain.points[index].y - chain.points[index - 1].y);
                assert.ok(Math.abs(actual - expected) < 1e-8, 'undulating never pulls linked segments apart');
            }
            const hand = draws.find(draw => draw.layer.chain === chain.id && draw.layer.image.includes('__hand'));
            const wrist = balls.at(-1).transform;
            for(const key of ['x', 'y', 'rotation']) assert.equal(hand.transform[key], wrist[key], 'the hand follows the final joint, including rotation');
        }
        for(const draw of draws.filter(draw => draw.layer.chain)) {
            const [left, top, width, height] = draw.coordinates, transform = draw.transform;
            for(const [x, y] of [[left, top], [left + width, top], [left, top + height], [left + width, top + height]]) {
                const scaledX = x * transform.scaleX, scaledY = y * transform.scaleY;
                const px = transform.x + scaledX * Math.cos(transform.rotation) - scaledY * Math.sin(transform.rotation);
                const py = transform.y + scaledX * Math.sin(transform.rotation) + scaledY * Math.cos(transform.rotation);
                assert.ok(px >= 0 && px <= parts.width + parts.padding * 2 && py >= 0 && py <= parts.height + parts.padding * 2, 'moving hands and balls stay inside the sprite canvas');
            }
        }
    }
    const quiet = rendererHarness(null, {}, undefined, true);
    quiet.state.images = h.state.images; quiet.state.objects = h.state.objects;
    const still = quiet.draw()[0].image, context = still.getContext('2d');
    const count = context.calls.length;
    quiet.state.visualNow = 2000; quiet.draw();
    assert.equal(context.calls.length, count, 'reduced motion holds the authored arm curve and cape');
});

test('wood uses its pickup image and teleport effects play all four supplied frames at full opacity', () => {
    const scope = { window: {} };
    vm.runInNewContext(fs.readFileSync('private/dungeons/doorless-dungeon/src/scene.js', 'utf8'), scope);
    const scene = scope.window.DOORLESS_SCENE, h = rendererHarness();
    const wood = scene.objects.find(object => object.kind === 'door-supplies');
    const paths = [wood.image, ...scene.monster.teleportFrames];
    for(const path of paths) assert.equal(fs.existsSync(`private/dungeons/doorless-dungeon/${path}`), true);
    h.state.images = new Map(paths.map(src => [src, { ...h.image, src }]));
    h.state.objects = [{ ...wood, x: 1.5, y: 1.5 }];
    const [pickup] = h.draw();
    assert.equal(pickup.image.getContext('2d').calls[0].image.src, wood.image);
    assert.deepEqual([...pickup.image.readPixels().data], [255, 242, 56, 128]);
    h.state.objects = [{ kind: 'teleport-effect', x: 1.5, y: 1.5, height: 0.9, tint: 'magenta',
        frames: scene.monster.teleportFrames, frameMs: scene.monster.teleportFrameMs, createdAt: 1000, expiresAt: 1450 }];
    for(const [time, index] of [[1000, 0], [1100, 1], [1200, 2], [1300, 3], [1449, 3]]) {
        h.state.now = time;
        const [effect] = h.draw();
        assert.equal(effect.image.getContext('2d').calls[0].image.src, scene.monster.teleportFrames[index]);
        assert.equal(effect.alpha, 1);
        assert.deepEqual([...effect.image.readPixels().data], [255, 43, 214, 128]);
    }
    h.renderer.applyTheme({ colors: ['#ff0000', '#00ff00', '#0000ff'] });
    assert.deepEqual([...h.draw()[0].image.readPixels().data], [0, 255, 0, 128]);
    h.state.objects = [{ ...wood, x: 1.5, y: 1.5 }];
    assert.deepEqual([...h.draw()[0].image.readPixels().data], [0, 0, 255, 128]);
});

test('bomb art alternates with the theme third accent during the drop and fuse, then uses the explosion fallback', () => {
    const h = rendererHarness();
    const frames = ['assets/items/bomb__01.png', 'assets/items/bomb__02.png'];
    const images = frames.map(src => ({ ...h.image, src }));
    h.state.images = new Map(frames.map((name, index) => [name, images[index]]));
    h.state.bomb = { image: frames[0], litFrames: frames, litFrameMs: 180, explosionFrames: [] };
    const bomb = { x: 1.5, y: 1.5, height: 0.3, kind: 'dropped-bomb', phase: 'lit', createdAt: 0, image: frames[0] };
    h.state.objects = [bomb];
    const usesFrame = (call, frame) => call.image.getContext?.('2d').calls.some(draw => draw.image === images[frame]);
    for(const [time, frame] of [[0, 0], [180, 1], [360, 0]]) {
        h.state.now = time;
        const sprite = h.draw().find(call => usesFrame(call, frame));
        assert.ok(sprite);
        assert.deepEqual([...sprite.image.readPixels().data], [255, 242, 56, 128], 'yellow tint preserves sprite transparency');
    }
    h.state.casting = { start: 0 };
    assert.ok(h.cast(180).some(call => usesFrame(call, 1)));
    assert.ok(h.cast(360).some(call => usesFrame(call, 0)));
    h.renderer.applyTheme({ colors: ['#ff0000', '#00ff00', '#2255cc'] });
    assert.deepEqual([...h.draw()[0].image.readPixels().data], [34, 85, 204, 128], 'floor sprite follows the third theme accent');
    assert.deepEqual([...h.cast(180)[0].image.readPixels().data], [34, 85, 204, 128], 'airborne sprite uses the same tint');
    bomb.phase = 'exploding';
    assert.ok(h.draw().every(call => !usesFrame(call, 0) && !usesFrame(call, 1)), 'lit art must not replace the default explosion');
});

test('opening the exit reveals the destination hallway through the doorway before the camera crosses it', () => {
    const h = rendererHarness(null, {
        exit: { x: 1, y: 0 },
        hallway: { map: ['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'], spawn: { x: 2.5, y: 6.5 } }
    }, ['#.#', '#.#', '#.#', '###']);
    const door = { x: 1.5, y: 0.5, normal: 'y', kind: 'magic-door', open: false };
    const render = () => {
        h.renderer.render(h.state.player, 0, [door], h.state.images, null, 0, {});
        return h.renderer.inspect.frameDepth[380];
    };
    const closedDepth = render();
    door.open = true;
    assert.ok(render() > closedDepth + 3, 'rays see the distant hallway while the player is still outside the door');
    h.state.player.y = -0.5;
    assert.ok(render() > 3, 'the same hallway continues when the camera moves through the door');
    h.state.player.y = 2.5;
    door.open = false;
    assert.equal(render(), closedDepth, 'closing the door restores the sealed boundary');
});
