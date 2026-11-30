"use strict"

const THEME_MESSAGE = "professorbenjamin:theme";
const FOCUS_MESSAGE = "professorbenjamin:focus";
const DUNGEON_STATE_MESSAGE = "professorbenjamin:dungeon-state";
const DUNGEON_CLOSE_MESSAGE = "professorbenjamin:dungeon-close";
const dungeonStandards = window.DungeonStandards;
const reducedDungeonMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const DISPLAY_W                         = 760;
const DISPLAY_H                         = 480;
const RENDER_W                          = 760;
const RENDER_H                          = 480;
const DITHER_W                          = 760;
const DITHER_H                          = 480;
const RAY_SLICE_WIDTH                   = 8;
const BRICK_COLUMNS                     = 4;
const BRICK_ROWS                        = 8;
const FOV                               = Math.PI / 3;
const CAMERA_PLANE                      = (RENDER_W / 2) / Math.tan(FOV / 2);
const MOVE_MS                           = dungeonStandards.MOVE_MS;
const TURN_MS                           = dungeonStandards.TURN_MS;
const ENTITY_HEIGHT                     = 0.84;
const ENTITY_WALL_OCCLUSION_BIAS        = 0.08;
const ENTITY_DIALOGUE_LIFT_FACTOR       = 0.18;
const ENTITY_FRAME_LIFT_FACTOR          = 0.14;
const INTERACT_DISTANCE                 = 3.35;
const INTERACTION_SPEECH_RATE           = dungeonStandards.SPEECH_FAST_RATE;
const COMPANION_MOVE_DELAY              = 2;
const CONSTRUCT_FADE_STAGGER_MS         = 160;
const CONSTRUCT_FADE_DURATION_MS        = 360;
const CONSTRUCT_LOSS_FADE_MS            = 420;
const CONSTRUCT_TRANSLATE_MS            = 260;
const RETALIATION_CHANCE                = 0.9;
const RETALIATION_CONSTRUCT_LOSS_CHANCE = 0.3;
const TWO_HP_DAMAGE_CHANCE              = 0.3;
const RETALIATION_MESSAGE_MS            = 1450;
const RETALIATION_PROJECTILE_MS         = 680;
const DEFLECT_WINDOW_MS                 = 300;
const DEFLECT_PROJECTILE_MS             = 420;
const FATAL_PROJECTILE_MS               = 880;
const DEATH_FADE_MS                     = dungeonStandards.DEATH_FADE_MS;
const JOIN_UPDATE_MS                    = 1800;
const JOURNEY_MESSAGE_MS                = 1500;
const JOURNEY_FADE_MS                   = 950;
const JOURNEY_EXIT_X                    = 2;
const JOURNEY_EXIT_Y                    = 8;
const ARRIVAL_LINE                      = "THE BEHOLDER OF IGOE AWAITS!";
const JOIN_UPDATE_LINE                  = "THE BEHOLDER OF IGOE JOINS YOUR PARTY!";
const JOURNEY_LINE                      = "YOUR JOURNEY OF INTERACTION BEGINS!";
const PROJECTILE_FRAME_MS               = 400;
const PROJECTILE_DURATION_MS            = 520;
const PROJECTILE_FRAME_FILES            = [
    "projectile__frame00.png",
    "projectile__frame01.png"
];
const PORTAL_FRAME_MS = 180;
const PORTAL_FRAME_FILES = [
    "portal__00.png",
    "portal__01.png",
    "portal__02.png",
    "portal__03.png"
];
const CASTING_HAND_FILE          = "hand.png";
const CASTING_HAND_MS            = 700;
const PROJECTILE_LAUNCH_DELAY_MS = 190;
const DEBUG_CAST_PAUSE_MS        = 120;
const DEBUG_CAST_MAX_DISTANCE    = 4.5;
const CAST_EFFECT_TINT           = "cyan";
const CONSTRUCT_STORAGE_KEY      = "igoes-beholder:construct-settings";
const PORTAL_STORAGE_KEY         = "igoes-beholder:portal-settings";
const DEBUG_EXPORT_STORAGE_KEY   = "igoes-beholder:debug-settings-export";
const ENTITY_IDLE_FRAME_MS       = 480;
const ENTITY_TALK_FRAME_MS       = 180;
const PLAYER_MAX_HP              = 5;
const ENTITY_IDLE_FRAME_FILES    = [
    "IGOE__idle__00.png",
    "IGOE__idle__01.png"
];
const ENTITY_TALK_FRAME_FILES = [
    "IGOE__talk__01.png",
    "IGOE__talk__02.png"
];

const MAP = [
    "###############",
    "#########....##",
    "#####........##",
    "#####.###....##",
    "##....#########",
    "##.############",
    "##.############",
    "##.############",
    "###############"
];

const BODY_PARTS = [
{
    id    : "second-eye",
    file  : "eye.png",
    label : "OTHER EYE",
    color : "#ff2bd6",
    z     : 3,
    mirror: false,
    line  : "Drat! I can now see depthfully with two eyes!"
},
{
    id    : "nose",
    file  : "nose.png",
    label : "NOSE",
    color : "#00d9ff",
    z     : 3,
    mirror: false,
    line  : "Oh no! The richness of chemical interactions is now present to me with a nose!"
},
{
    id    : "body",
    file  : "body.png",
    label : "BODY",
    color : "#ff2bd6",
    z     : 4,
    mirror: false,
    line  : "Egads! I am now situated in space via a body!"
},
{
    id    : "legs",
    file  : "foot_and_leg.png",
    label : "LEGS + FEET",
    color : "#fff238",
    z     : 1,
    mirror: true,
    line  : "Gadzooks! Locomotion via my feet and legs allows me a more three dimensional experience!"
},
{
    id    : "hands",
    file  : "hand_and_arm.png",
    label : "HANDS + ARMS",
    color : "#00d9ff",
    z     : 1,
    mirror: true,
    line  : "Curses! I can more robustly manipulate and tactilly experience the external world!"
}];

const OPENING_LINES = [
    "I am the Beholder of Igoe. I am what a computer could see in 2004, when the tome Physical Computing was first published.",
    "My one eye sees the output of one monitor, my two ears here the output of stereo sound, my one mouth can speak through a microphone line input, my one fingerstalk can click a mouse",
    "Your pursuit of richer computing experiences is futile, gird your fragile spirit for interaction!"
];
const JOIN_LINE = "By the makers! I now at last, see the possibility of what richer software and hardware interaction might bring! Might I spread the word of your ways by joining your party?";
const REJECTION_LINE = "Interaction is your life, and shall be your death!";
const RETALIATION_LINES = [
    "The rich interactive experiences I could create are too much to bare!",
    "I reject this!",
    "No!",
    "Have at thee!",
    "Take this!",
    "Interact with this!"
];

const PALETTE = 
{
    black  : [3, 5, 8],
    deep   : [10, 17, 22],
    cyan   : [0, 217, 255],
    magenta: [255, 43, 214],
    yellow : [255, 242, 56],
    white  : [245, 255, 248]
};
const BAYER_2 = [0, 2, 3, 1];
let DITHER_INKS = [
    PALETTE.cyan,
    PALETTE.magenta,
    PALETTE.yellow,
    PALETTE.white
].map((color) => (
{
    color,
    denominator: color[0] ** 2 + color[1] ** 2 + color[2] ** 2
}));
let DIFFUSION_PALETTE = [
    PALETTE.black,
    PALETTE.deep,
    PALETTE.cyan,
    PALETTE.magenta,
    PALETTE.yellow,
    PALETTE.white,
    [26, 58, 214],
    [18, 192, 112],
    [236, 66, 82]
];
const DIFFUSION_LOOKUP_LEVELS = 32;
let DIFFUSION_LOOKUP = buildDiffusionLookup();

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

    DITHER_INKS = [PALETTE.cyan, PALETTE.magenta, PALETTE.yellow, PALETTE.white].map((color) => ({
        color,
        denominator: color[0] ** 2 + color[1] ** 2 + color[2] ** 2
    }));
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

    BODY_PARTS.forEach((part, index) =>
    {
        part.color = colorToHex([PALETTE.magenta, PALETTE.cyan, PALETTE.magenta, PALETTE.yellow, PALETTE.cyan][index]);
    });

    const root = document.documentElement.style;
    root.setProperty("--d-bg", colorToHex(PALETTE.black));
    root.setProperty("--d-fg", colorToHex(PALETTE.white));
    root.setProperty("--d-color-01", colorToHex(PALETTE.cyan));
    root.setProperty("--d-color-02", colorToHex(PALETTE.magenta));
    root.setProperty("--d-color-03", colorToHex(PALETTE.yellow));
    root.setProperty("--d-color-04", colorToHex(fourth));
}

const canvas        = document.getElementById("view");
const display       = canvas.getContext("2d");
const scene         = document.createElement("canvas");
const sceneContext  = scene.getContext("2d");
const ditherCanvas  = document.createElement("canvas");
const ditherContext = ditherCanvas.getContext("2d",
{
    willReadFrequently: true
});
      scene.width                         = RENDER_W;
      scene.height                        = RENDER_H;
      ditherCanvas.width                  = DITHER_W;
      ditherCanvas.height                 = DITHER_H;
      display.imageSmoothingEnabled       = false;
      sceneContext.imageSmoothingEnabled  = true;
      ditherContext.imageSmoothingEnabled = true;
const frameImage                          = sceneContext.createImageData(RENDER_W, RENDER_H);
const frameDepth                          = new Float32Array(RENDER_W);
const sliceWallCoordinates                = new Float32Array(RAY_SLICE_WIDTH + 1);
const diffusionErrorA                     = new Float32Array((DITHER_W + 2) * 3);
const diffusionErrorB                     = new Float32Array((DITHER_W + 2) * 3);
const entityShadowTexture                 = createEntityShadowTexture();

const ui = 
{
    game                       : document.getElementById("game"),
    dungeonProgressStatus      : document.getElementById("dungeonProgressStatus"),
    dungeonLockNotice          : document.getElementById("dungeonLockNotice"),
    arrivalMessage             : document.getElementById("arrivalMessage"),
    controlsHint               : document.getElementById("controlsHint"),
    hpMeter                    : document.getElementById("hpMeter"),
    hpHearts                   : document.getElementById("hpHearts"),
    prompt                     : document.getElementById("encounterPrompt"),
    dialogue                   : document.getElementById("dialogue"),
    text                       : document.getElementById("dialogueText"),
    partMenu                   : document.getElementById("partMenu"),
    action                     : document.getElementById("dialogueAction"),
    debugToggle                : document.getElementById("debugToggle"),
    debugPanel                 : document.getElementById("renderDebug"),
    entityTint                 : document.getElementById("entityTint"),
    entityBlend                : document.getElementById("entityBlend"),
    entityOpacity              : document.getElementById("entityOpacity"),
    entityOpacityValue         : document.getElementById("entityOpacityValue"),
    shadowOpacity              : document.getElementById("shadowOpacity"),
    shadowOpacityValue         : document.getElementById("shadowOpacityValue"),
    partPlacementSelect        : document.getElementById("partPlacementSelect"),
    partPlacementButton        : document.getElementById("partPlacementButton"),
    partPlacementStatus        : document.getElementById("partPlacementStatus"),
    partScale                  : document.getElementById("partScale"),
    partScaleValue             : document.getElementById("partScaleValue"),
    partOffsetX                : document.getElementById("partOffsetX"),
    partOffsetXValue           : document.getElementById("partOffsetXValue"),
    partOffsetY                : document.getElementById("partOffsetY"),
    partOffsetYValue           : document.getElementById("partOffsetYValue"),
    legSeparation              : document.getElementById("legSeparation"),
    legSeparationValue         : document.getElementById("legSeparationValue"),
    handSeparation             : document.getElementById("handSeparation"),
    handSeparationValue        : document.getElementById("handSeparationValue"),
    constructBlend             : document.getElementById("constructBlend"),
    constructOpacity           : document.getElementById("constructOpacity"),
    constructOpacityValue      : document.getElementById("constructOpacityValue"),
    wallLineWidth              : document.getElementById("wallLineWidth"),
    wallLineWidthValue         : document.getElementById("wallLineWidthValue"),
    wallStability              : document.getElementById("wallStability"),
    wallStabilityValue         : document.getElementById("wallStabilityValue"),
    projectileTargetY          : document.getElementById("projectileTargetY"),
    projectileTargetYValue     : document.getElementById("projectileTargetYValue"),
    projectileTrailGap         : document.getElementById("projectileTrailGap"),
    projectileTrailGapValue    : document.getElementById("projectileTrailGapValue"),
    projectileRotationStep     : document.getElementById("projectileRotationStep"),
    projectileRotationStepValue: document.getElementById("projectileRotationStepValue"),
    projectileFadeWait         : document.getElementById("projectileFadeWait"),
    projectileFadeWaitValue    : document.getElementById("projectileFadeWaitValue"),
    projectileTrailFade        : document.getElementById("projectileTrailFade"),
    projectileTrailFadeValue   : document.getElementById("projectileTrailFadeValue"),
    projectileBlend            : document.getElementById("projectileBlend"),
    spellPreviewToggle         : document.getElementById("spellPreviewToggle"),
    ditherToggle               : document.getElementById("ditherToggle"),
    portalPreviewToggle        : document.getElementById("portalPreviewToggle"),
    portalColor                : document.getElementById("portalColor"),
    portalBlend                : document.getElementById("portalBlend"),
    portalOpacity              : document.getElementById("portalOpacity"),
    portalOpacityValue         : document.getElementById("portalOpacityValue"),
    copyDebugSettings          : document.getElementById("copyDebugSettings"),
    copyDebugStatus            : document.getElementById("copyDebugStatus"),
    retaliationMessage         : document.getElementById("retaliationMessage"),
    deathFade                  : document.getElementById("deathFade"),
    deathMessage               : document.getElementById("deathMessage"),
    deathRetry                 : document.getElementById("deathRetry"),
    deathExit                  : document.getElementById("deathExit"),
    debug                      : document.getElementById("debugState")
};

let dungeonLearningState = null;
let portalSettings = { text: JOURNEY_LINE, source: null };
let portalRequest = 0;

async function loadPortalSettings(follow = false)
{
    const request = ++portalRequest;
    const query = new URLSearchParams({ bundle: "igoes-beholder" });
    if(dungeonLearningState?.campaignId) query.set("campaignId", dungeonLearningState.campaignId);
    if(dungeonLearningState?.currentId) query.set("chamberId", dungeonLearningState.currentId);
    if(follow) query.set("follow", "1");
    const response = await fetch(`/api/dungeon/portal?${query}`, { cache: "no-store" });
    const result = await response.json();
    if(!response.ok) throw new Error(result.error || "The portal is unavailable.");
    if(request === portalRequest) {
        portalSettings = result;
        if(!dungeonLearningState && result.source) dungeonLearningState = { campaignId: result.source.campaignId, currentId: result.source.chamberId, role: result.source.role, locked: false, completed: false };
    }
    return result;
}

function applyDungeonLearningState(nextState)
{
    if(!nextState || typeof nextState !== "object" || !Array.isArray(nextState.chambers)) return;
    const currentId = Number(nextState.currentChamberId);
    const current = nextState.chambers.find((chamber) => chamber.id === currentId) || null;
    const locked = Boolean(current && !current.unlocked);
    dungeonLearningState = {
        campaignId: Number(nextState.campaign?.id),
        completed : Boolean(current?.completed),
        currentId,
        locked,
        role      : nextState.viewer?.role || null
    };
    loadPortalSettings().catch(() => {});

    ui.game.classList.toggle("learning-locked", locked);
    ui.dungeonLockNotice.classList.toggle("hidden", !locked);
    ui.dungeonProgressStatus.hidden = false;
    ui.dungeonProgressStatus.textContent = current
        ? `${nextState.campaign?.name || "DUNGEON"}\n${current.title}${locked ? " · LOCKED" : ""}`
        : `${nextState.campaign?.name || "DUNGEON"}`;

    if(locked)
    {
        state.motion = null;
        state.cameraBob = 0;
        pauseDungeonSpeech();
    }
}

function clampStoredNumber(value, minimum, maximum, fallback)
{
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.max(minimum, Math.min(maximum, number));
}

function readStoredConstructSettings()
{
    const defaults = {
        blend: "screen",
        opacity: 0.75,
        scales:
        {
            "second-eye": 0.25,
            nose: 0.25,
            body: 0.35,
            legs: 0.25,
            hands: 0.4
        },
        offsets:
        {
            "second-eye":
            {
                x: 48,
                y: 35
            },
            nose:
            {
                x: -4,
                y: 69
            },
            body:
            {
                x: -4,
                y: 145
            },
            legs:
            {
                x: -6,
                y: 204
            },
            hands:
            {
                x: -9,
                y: 158
            }
        },
        separations:
        {
            legs: 135,
            hands: 245
        }
    };
    try
    {
        const stored = JSON.parse(
            window.localStorage.getItem(CONSTRUCT_STORAGE_KEY) || "null"
        );
        if (!stored || typeof stored !== "object") return defaults;
        const allowedBlends = new Set([
            "source-over",
            "screen",
            "lighten",
            "overlay",
            "soft-light",
            "multiply"
        ]);
        if (allowedBlends.has(stored.blend)) defaults.blend = stored.blend;
        defaults.opacity = clampStoredNumber(
            stored.opacity,
            0.1,
            1,
            defaults.opacity
        );
        for (const part of BODY_PARTS)
        {
            defaults.scales[part.id] = clampStoredNumber(
                stored.scales?.[part.id],
                0.25,
                2,
                defaults.scales[part.id]
            );
            defaults.offsets[part.id] = {
                x: Math.round(clampStoredNumber(
                    stored.offsets?.[part.id]?.x,
                    -512,
                    512,
                    defaults.offsets[part.id].x
                )),
                y: Math.round(clampStoredNumber(
                    stored.offsets?.[part.id]?.y,
                    -512,
                    512,
                    defaults.offsets[part.id].y
                ))
            };
        }
        defaults.separations.legs = Math.round(clampStoredNumber(
            stored.separations?.legs,
            0,
            500,
            defaults.separations.legs
        ));
        defaults.separations.hands = Math.round(clampStoredNumber(
            stored.separations?.hands,
            0,
            500,
            defaults.separations.hands
        ));
        return defaults;
    }
    catch (_error)
    {
        return defaults;
    }
}

const storedConstructSettings = readStoredConstructSettings();

function readStoredPortalSettings()
{
    const defaults = {
        preview: false,
        color: "magenta",
        blend: "source-over",
        opacity: 0.62
    };
    try
    {
        const stored = JSON.parse(
            window.localStorage.getItem(PORTAL_STORAGE_KEY) || "null"
        );
        if (!stored || typeof stored !== "object") return defaults;
        if (["cyan", "magenta", "yellow"].includes(stored.color))
        {
            defaults.color = stored.color;
        }
        if ([
                "source-over",
                "screen",
                "lighten",
                "overlay",
                "soft-light",
                "multiply"
            ].includes(stored.blend))
        {
            defaults.blend = stored.blend;
        }
        defaults.opacity = clampStoredNumber(
            stored.opacity,
            0.1,
            1,
            defaults.opacity
        );
        defaults.preview = Boolean(stored.preview);
        return defaults;
    }
    catch (_error)
    {
        return defaults;
    }
}

const storedPortalSettings = readStoredPortalSettings();

const state = {
    player:
    {
        x: 2.5,
        y: 7.5,
        dir: -Math.PI / 2,
        hp: PLAYER_MAX_HP
    },
    entity:
    {
        x              : 11.1,
        y              : 2.5,
        granted        : new Set(),
        composite      : null,
        compositeFrames: 
        {
            idle: [],
            talk: []
        },
        constructFade      : null,
        screenBounds       : null,
        baseScreenBounds   : null,
        constructBounds    : null,
        constructLift      : 0,
        constructLiftTarget: 0,
        renderedPartIds    : [],
        partLosses         : 
        {},
        imageDirty  : true,
        joined      : false,
        followMotion: null,
        followQueue : [],
    },
    motion           : null,
    cameraBob        : 0,
    encounterStarted : false,
    encounterComplete: false,
    voiceReady       : false,
    voiceLoading     : false,
    voiceFailed      : false,
    voiceWaiters     : new Set(),
    speechPaused     : false,
    speechNeedsGesture: false,
    dialogue         : 
    {
        open              : false,
        typing            : false,
        fullText          : "",
        visibleCount      : 0,
        lastTypeAt        : 0,
        typingStartsAt    : 0,
        characterInterval : 42,
        speechStarted     : false,
        speechStartedAt   : 0,
        speechRate        : 1,
        speechDone        : false,
        token             : 0,
        onAdvance         : null,
        partsAfter        : false,
        finaleChoicesAfter: false,

    },
    audio:
    {
        context: null,
        speechPlayback: null
    },
    baseImage: null,
    baseFrames:
    {
        idle: [],
        talk: []
    },
    partImages:
    {},
    partDisplayImages:
    {},
    partDisplayLayers:
    {},
    partContentCenters:
    {},
    partContentBounds:
    {},
    projectileImages:
    {},
    projectileDisplayImages:
    {},
    projectileFrames       : [],
    projectileDisplayFrames: [],
    projectileRotationCache: new Map(),
    portalFrames           : [],
    portalDisplayFrames    : [],
    castingHandImage       : null,
    castingHandDisplayImage: null,
    castingHand            : null,
    speechCache            : new Map(),
    projectileBusy         : false,
    worldProjectile        : null,
    projectileAfterimages  : [],
    retaliation            : 
    {
        active       : false,
        resumeAt     : 0,
        messageUntil : 0,
        lostPartId   : null,
        lastLineIndex: -1
    },
    death:
    {
        phase    : "none",
        startedAt: 0
    },
    journey:
    {
        phase           : "none",
        messageUntil    : 0,
        startedAt       : 0,
        completionStatus: "idle",
        closeRequested  : false
    },
    spellPreview:
    {
        enabled   : false,
        nextCastAt: 0
    },
    renderMode      : "diffusion",
    debugVisible    : false,
    entityAppearance: 
    {
        tint         : "magenta",
        blend        : "source-over",
        opacity      : 0.75,
        shadowOpacity: 0.22
    },
    wallAppearance:
    {
        verticalMortarWidth: 2,
        verticalCapture    : 0.5
    },
    projectileAppearance:
    {
        targetYOffset      : -70,
        trailInterval      : 70,
        rotationStepDegrees: 12,
        fadeWait           : 50,
        trailFade          : 420,
        blend              : "screen"
    },
    portalAppearance:
    {
        preview: storedPortalSettings.preview,
        color  : storedPortalSettings.color,
        blend  : storedPortalSettings.blend,
        opacity: storedPortalSettings.opacity
    },
    partPlacement:
    {
        armed    : false,
        previewId: null,
        offsets  : storedConstructSettings.offsets
    },
    constructAppearance:
    {
        blend      : storedConstructSettings.blend,
        opacity    : storedConstructSettings.opacity,
        scales     : storedConstructSettings.scales,
        separations: storedConstructSettings.separations
    },
    lastFrame: performance.now()
};

function tileAt(x, y)
{
    const row = MAP[Math.floor(y)];
    return row?.[Math.floor(x)] ?? "#";
}

function isJourneyExit(x, y)
{
    return (
        Math.floor(x) === JOURNEY_EXIT_X &&
        Math.floor(y) === JOURNEY_EXIT_Y
    );
}

function normalizeAngle(angle)
{
    let result = angle;
    while (result <= -Math.PI) result += Math.PI * 2;
    while (result > Math.PI) result -= Math.PI * 2;
    return result;
}

function lerp(a, b, amount)
{
    return a + (b - a) * amount;
}

function easeInOut(amount)
{
    return dungeonStandards.ease(amount);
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

/*
    Beginner raycasting walkthrough (closest match to this code):
    https://lodev.org/cgtutor/raycasting.html

    Make Your Own Raycaster Part 1
    https://www.youtube.com/watch?v=gYRrGTC7GtA 
*/
function renderWorld(now)
{
    const image  = frameImage;
    const pixels = image.data;
   
    const zBuffer = frameDepth;
    const horizon = Math.round(RENDER_H / 2 + state.cameraBob);
    const player  = state.player;

    const portalSlices = [];
    const portalVisible = (
        state.entity.joined ||
        state.portalAppearance.preview
    );

    // FLOOR & CEILING 
    for (let y = 0; y < RENDER_H; y += 1)
    {
        for (let x = 0; x < RENDER_W; x += 1)
        {
            const pixelIndex = (y * RENDER_W + x) * 4;
            if (y <= horizon)
            {
                // Convert screen X from 0..RENDER_W to roughly -1..1, then use it
                // to fan the ray across the player's field of view.
                const screenRatio = (2 * x) / RENDER_W - 1;
                const rayAngle = player.dir + screenRatio * (FOV / 2);

                // Rays near the sides of the view travel diagonally. This cosine
                // correction keeps projected distances perpendicular to the camera.
                const correction = Math.max(0.2, Math.cos(rayAngle - player.dir));

                // Rows close to the horizon represent faraway points; rows near the
                // top of the screen represent points closer to the camera.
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

            // The floor uses the same projection as the ceiling, mirrored below the
            // horizon. Its slightly different fade makes it brighter near the player.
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

    // PHASE 2: CAST RAYS THROUGH THE MAP
    //
    // Instead of casting one ray for every pixel column, this renderer casts one
    // ray for each RAY_SLICE_WIDTH-wide strip. A wider strip is faster and gives
    // the walls their deliberately chunky visual style.
    for (let sliceX = 0; sliceX < RENDER_W; sliceX += RAY_SLICE_WIDTH)
    {
        const sliceEnd = Math.min(RENDER_W, sliceX + RAY_SLICE_WIDTH);
        const sliceCenter = Math.min(
            RENDER_W - 1,
            sliceX + RAY_SLICE_WIDTH / 2
        );
        // Aim this ray through the center of its screen strip. cos(angle) gives
        // the ray's horizontal/X direction; sin(angle) gives its vertical/Y
        // direction on the top-down map. These are directions, not screen pixels.
        const cameraX = (2 * sliceCenter) / RENDER_W - 1;
        const rayAngle = player.dir + cameraX * (FOV / 2);
        const rayX = Math.cos(rayAngle);
        const rayY = Math.sin(rayAngle);

        // The grid-walking algorithm starts in the map square containing the
        // player. Math.floor removes the within-square fraction: for example,
        // player position (2.5, 7.5) is inside map square (2, 7).
        let mapX = Math.floor(player.x);
        let mapY = Math.floor(player.y);

        // deltaX answers: after crossing one vertical grid line, how much farther
        // along this ray is the NEXT vertical grid line? deltaY asks the same thing
        // for horizontal grid lines. The ratio matters more than the exact units.
        // A ray that is nearly horizontal crosses vertical lines frequently, but
        // takes a long time to reach a horizontal line (so deltaY will be large).
        const deltaX = Math.abs(1 / (rayX || 0.000001));
        const deltaY = Math.abs(1 / (rayY || 0.000001));

        // stepX/stepY say which neighbor comes next: right/down (+1) or left/up
        // (-1). sideX/sideY are the distances to the FIRST vertical/horizontal
        // grid lines the ray could cross from the player's exact position.
        const stepX = rayX < 0 ? -1 : 1;
        const stepY = rayY < 0 ? -1 : 1;
        let sideX = rayX < 0 ? (player.x - mapX) * deltaX : (mapX + 1 - player.x) * deltaX;
        let sideY = rayY < 0 ? (player.y - mapY) * deltaY : (mapY + 1 - player.y) * deltaY;
        let side = 0;

        // This is the actual raycast. Compare the next possible vertical crossing
        // with the next possible horizontal crossing:
        //
        //   sideX < sideY  -> the ray reaches a vertical line first; move mapX
        //   sideY <= sideX -> the ray reaches a horizontal line first; move mapY
        //
        // After moving, add deltaX or deltaY so that value now points to the next
        // grid line of that kind. Repeat until the newly entered square is "#".
        // The 64-step limit is just protection against a broken, unenclosed map.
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

        // Calculate the exact distance from the player to the wall face just hit.
        const rayDistance = side === 0 ?
            (mapX - player.x + (1 - stepX) / 2) / (rayX || 0.000001) :
            (mapY - player.y + (1 - stepY) / 2) / (rayY || 0.000001);

        // Raw ray distances are longer near the edges of the view. Multiplying by
        // this cosine converts them to camera-perpendicular depth and removes the
        // classic curved-wall/fisheye distortion.
        const depth = Math.max(0.05, rayDistance * Math.cos(rayAngle - player.dir));

        // Every pixel column covered by this chunky ray slice sees the same wall.
        for (let x = sliceX; x < sliceEnd; x += 1) zBuffer[x] = depth;

        // Perspective is implemented with the simple inverse relationship below:
        //
        //   apparent wall height = screen height / distance
        //
        // A wall 2 units away is half as tall as a wall 1 unit away; a wall 4
        // units away is one quarter as tall. That shrinking creates depth.
        const lineHeight = Math.min(RENDER_H * 5, RENDER_H / depth);
        const drawStart = Math.floor(horizon - lineHeight / 2);
        const drawEnd = Math.ceil(horizon + lineHeight / 2);
        // The journey exit occupies a wall cell geometrically, but its wall strip
        // is replaced with an animated portal when that portal should be visible.
        const journeyVoidHit = (
            portalVisible &&
            mapX === JOURNEY_EXIT_X &&
            mapY === JOURNEY_EXIT_Y
        );
        if (journeyVoidHit)
        {
            for (
                let y = Math.max(0, drawStart); y < Math.min(RENDER_H, drawEnd); y += 1
            )
            {
                for (let x = sliceX; x < sliceEnd; x += 1)
                {
                    setScenePixel(
                        pixels,
                        (y * RENDER_W + x) * 4,
                        0,
                        PALETTE.black,
                        PALETTE.black
                    );
                }
            }
            // Save the projected rectangle and horizontal wall coordinate. The
            // animated portal image will use these after ImageData is on the canvas.
            portalSlices.push(
            {
                left: sliceX,
                top: drawStart,
                width: sliceEnd - sliceX,
                height: lineHeight,
                sourceU: wallCoordinateOnPlane(
                    sliceCenter + 0.5,
                    player,
                    side,
                    mapX,
                    mapY,
                    stepX,
                    stepY
                )
            });
            continue;
        }
        // PHASE 3: PAINT THE WALL SLICE
        //
        // Far walls are darker. Y-side faces receive extra shading so adjacent
        // wall directions remain visually distinct.
        const distanceLight = Math.max(0.17, 1 - depth * 0.075) * (side ? 0.78 : 1);
        const sliceWidth = sliceEnd - sliceX;

        // Find the fractional hit position along the wall for every column in the
        // strip. This is a texture coordinate (0..1), used here to align bricks.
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

        // Walk over the projected wall rectangle. v locates the current pixel from
        // the top (0) to the bottom (1) of the wall, selecting a brick row.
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
                // Offset every other row by half a brick to create a running bond.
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
                // Only mortar receives the bright cyan ink; brick interiors stay dark.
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

    // PHASE 4: COMPOSITE THE FRAME
    //
    // Move the low-level pixel buffer to the canvas first, then layer animated
    // canvas images in depth-aware order. The hand is last because it is a
    // first-person overlay rather than an object located in the world.
    sceneContext.putImageData(image, 0, 0);
    renderPortalTexture(portalSlices, now);
    renderEntity(zBuffer, horizon, now);
    renderWorldProjectile(zBuffer, horizon, now);
    renderProjectileAfterimages(zBuffer, horizon, now);
    renderCastingHand(now);
    // The selected post-process converts the composed scene to the final limited
    // palette and copies it to the visible display canvas.
    if (state.renderMode === "diffusion")
    {
        cmykDiffusionPass();
    }
    else
    {
        patternDitherPass();
    }
}

function renderPortalTexture(slices, now)
{
    if (!slices.length || !state.portalDisplayFrames.length) return;
    const frameIndex = (
        Math.floor(now / PORTAL_FRAME_MS) %
        state.portalDisplayFrames.length
    );
    const image = state.portalDisplayFrames[frameIndex];
    if (!image) return;

    sceneContext.save();
    sceneContext.globalAlpha = state.portalAppearance.opacity;
    sceneContext.globalCompositeOperation = state.portalAppearance.blend;
    sceneContext.imageSmoothingEnabled = true;
    for (const slice of slices)
    {
        sceneContext.globalAlpha = 1;
        sceneContext.globalCompositeOperation = "source-over";
        sceneContext.fillStyle = colorToHex(PALETTE.black);
        sceneContext.fillRect(slice.left, slice.top, slice.width, slice.height);
        sceneContext.globalAlpha = state.portalAppearance.opacity;
        sceneContext.globalCompositeOperation = state.portalAppearance.blend;
        const sourceX = Math.max(
            0,
            Math.min(
                image.width - 1,
                Math.floor(slice.sourceU * image.width)
            )
        );
        sceneContext.drawImage(
            image,
            sourceX,
            0,
            1,
            image.height,
            slice.left,
            slice.top,
            slice.width,
            slice.height
        );
    }
    sceneContext.restore();
}

function patternDitherPass()
{
    ditherContext.clearRect(0, 0, DITHER_W, DITHER_H);
    ditherContext.drawImage(scene, 0, 0, DITHER_W, DITHER_H);
    const image = ditherContext.getImageData(0, 0, DITHER_W, DITHER_H);
    const data = image.data;
    for (let y = 0; y < DITHER_H; y += 1)
    {
        for (let x = 0; x < DITHER_W; x += 1)
        {
            const index = (y * DITHER_W + x) * 4;
            const oldRed = data[index];
            const oldGreen = data[index + 1];
            const oldBlue = data[index + 2];
            let ink = DITHER_INKS[0].color;
            let coverage = 0;
            let bestDistance = Number.POSITIVE_INFINITY;

            for (const candidate of DITHER_INKS)
            {
                const color = candidate.color;
                const amount = Math.max(0, Math.min(
                    1,
                    (oldRed * color[0] + oldGreen * color[1] + oldBlue * color[2]) /
                    candidate.denominator
                ));
                const red = oldRed - color[0] * amount;
                const green = oldGreen - color[1] * amount;
                const blue = oldBlue - color[2] * amount;
                const distance = red * red + green * green + blue * blue;
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    ink = color;
                    coverage = amount;
                }
            }

            const threshold = (BAYER_2[(x & 1) + ((y & 1) << 1)] + 0.5) / 4;
            const color = coverage >= threshold ? ink : PALETTE.black;
            data[index] = color[0];
            data[index + 1] = color[1];
            data[index + 2] = color[2];
        }
    }

    ditherContext.putImageData(image, 0, 0);
    display.clearRect(0, 0, DISPLAY_W, DISPLAY_H);
    display.drawImage(ditherCanvas, 0, 0, DISPLAY_W, DISPLAY_H);
}

/*
    LEARNING GUIDE FOR ERROR-DIFFUSION DITHERING

    The scene contains millions of possible RGB colors, but DIFFUSION_PALETTE
    contains only nine colors. Replacing every source pixel with its nearest
    palette color is called "quantization." Quantization alone creates harsh
    bands, because many subtly different colors collapse to the same result.

    Error diffusion softens those bands. After choosing a palette color, this
    function asks: "How much red, green, and blue did this replacement lose?"
    It adds fractions of that lost color to neighboring pixels that have not
    been processed yet. No pixel regains the exact missing color, but clusters
    of available colors make the eye perceive intermediate tones.

    Despite this function's name, it does not convert RGB values into true
    CMYK channels. It converts RGB pixels to the CMYK-inspired colors listed in
    DIFFUSION_PALETTE, plus black, white, deep blue, green, and red.

    Beginner overview of color reduction and error diffusion:
    https://imagemagick.org/command-line-options/#dither

    Canvas ImageData and its flat RGBA pixel array:
    https://developer.mozilla.org/en-US/docs/Web/API/ImageData

    Original Floyd-Steinberg paper information (advanced/optional):
    https://isgwww.cs.uni-magdeburg.de/~stefans/npr/entry-Floyd-1976-AAS.html

    Why alternating scan direction is called a serpentine raster:
    https://opg.optica.org/abstract.cfm?uri=OAM-1991-ML7
*/
function cmykDiffusionPass()
{
    // Copy the completely rendered scene into a canvas whose pixels we are
    // allowed to read and rewrite. getImageData returns one flat array in this
    // order: red, green, blue, alpha, red, green, blue, alpha, and so on.
    ditherContext.clearRect(0, 0, DITHER_W, DITHER_H);
    ditherContext.drawImage(scene, 0, 0, DITHER_W, DITHER_H);
    const image = ditherContext.getImageData(0, 0, DITHER_W, DITHER_H);
    const data = image.data;

    // Each error buffer holds three numbers (R, G, B) for every X position.
    // currentError contains corrections waiting for this row; nextError
    // collects corrections for the row below. The arrays have one spare pixel
    // on each side, which lets the code address diagonal neighbors at the
    // image edges without special left-edge and right-edge conditions.
    let currentError = diffusionErrorA;
    let nextError = diffusionErrorB;
    currentError.fill(0);
    nextError.fill(0);

    // Work through the image one horizontal row at a time.
    for (let y = 0; y < DITHER_H; y += 1)
    {
        // Even rows travel left-to-right; odd rows travel right-to-left. This
        // back-and-forth path is a "serpentine" scan. It prevents all rows from
        // pushing their color errors in one visible horizontal direction.
        const leftToRight = (y & 1) === 0;
        const start = leftToRight ? 0 : DITHER_W - 1;
        const end = leftToRight ? DITHER_W : -1;
        const step = leftToRight ? 1 : -1;

        for (let x = start; x !== end; x += step)
        {
            // ImageData uses four slots per pixel (RGBA), while the error
            // buffers use three (RGB). The +1 selects the padded buffer slot.
            const pixelIndex = (y * DITHER_W + x) * 4;
            const errorIndex = (x + 1) * 3;

            // Add error received from earlier pixels, then clamp each channel
            // to the legal 8-bit color range of 0 through 255.
            const red = Math.max(0, Math.min(255, data[pixelIndex] + currentError[errorIndex]));
            const green = Math.max(0, Math.min(255, data[pixelIndex + 1] + currentError[errorIndex + 1]));
            const blue = Math.max(0, Math.min(255, data[pixelIndex + 2] + currentError[errorIndex + 2]));

            // Reduce 0..255 to 0..31 for each channel. Those three five-bit
            // numbers form a quick address into the precomputed lookup table:
            //
            //     RRRRR GGGGG BBBBB
            //
            // The lookup table answers which of the nine palette colors is
            // closest, avoiding nine color-distance calculations per pixel.
            const redIndex = Math.round(red * 31 / 255);
            const greenIndex = Math.round(green * 31 / 255);
            const blueIndex = Math.round(blue * 31 / 255);
            const lookupIndex = (
                (redIndex << 10) |
                (greenIndex << 5) |
                blueIndex
            );
            const nearest = DIFFUSION_PALETTE[DIFFUSION_LOOKUP[lookupIndex]];

            // Quantize: replace the original RGB value with that palette color.
            // Alpha is intentionally left unchanged.
            data[pixelIndex] = nearest[0];
            data[pixelIndex + 1] = nearest[1];
            data[pixelIndex + 2] = nearest[2];

            // Locate the four neighbors that have not been processed yet.
            // Because step is -1 on reverse rows, "neighbor" and both diagonal
            // directions automatically mirror along with the scan direction.
            const neighbor = errorIndex + step * 3;
            const belowLeft = errorIndex - step * 3;
            const below = errorIndex;
            const belowRight = errorIndex + step * 3;

            // Quantization error = corrected source color - chosen palette
            // color. Standard Floyd-Steinberg passes all of that error onward.
            // This renderer keeps only 58%, an artistic adjustment that makes
            // the dither less aggressive and leaves slightly cleaner shapes.
            const errors = [
                (red - nearest[0]) * 0.58,
                (green - nearest[1]) * 0.58,
                (blue - nearest[2]) * 0.58
            ];

            // Distribute the error with the Floyd-Steinberg weights. When the
            // current row moves left-to-right, the neighborhood looks like:
            //
            //                  current pixel     7/16 -> next pixel
            //                    3/16     5/16     1/16
            //                  below-left below below-right
            //
            // The fractions add to 16/16. This loop performs that same work
            // independently for red, green, and blue.
            for (let channel = 0; channel < 3; channel += 1)
            {
                const error = errors[channel];
                currentError[neighbor + channel] += error * 7 / 16;
                nextError[belowLeft + channel] += error * 3 / 16;
                nextError[below + channel] += error * 5 / 16;
                nextError[belowRight + channel] += error / 16;
            }
        }

        // The row below now becomes the current row. Reuse the old array for
        // future errors instead of allocating two new large arrays every frame.
        const oldCurrent = currentError;
        currentError = nextError;
        nextError = oldCurrent;
        nextError.fill(0);
    }

    // Write the altered pixels back to the dither canvas, then scale/copy that
    // finished image to the canvas the player actually sees.
    ditherContext.putImageData(image, 0, 0);
    display.clearRect(0, 0, DISPLAY_W, DISPLAY_H);
    display.drawImage(ditherCanvas, 0, 0, DISPLAY_W, DISPLAY_H);
}

function constructOpacity(part, now, placementPreview)
{
    if (placementPreview) return 1;
    let opacity = 1;
    const fade = state.entity.constructFade;
    if (fade)
    {
        const partIndex = BODY_PARTS.findIndex(
            (candidate) => candidate.id === part.id
        );
        const fadeStart = fade.start + partIndex * fade.stagger;
        if (now > fadeStart)
        {
            opacity = Math.min(
                opacity,
                Math.max(0, 1 - (now - fadeStart) / fade.duration)
            );
        }
    }
    const loss = state.entity.partLosses[part.id];
    if (loss)
    {
        opacity = Math.min(
            opacity,
            Math.max(0, 1 - (now - loss.start) / loss.duration)
        );
    }
    return opacity;
}

function constructCompositeBounds(parts, visibilityForPart = () => 1)
{
    const bounds = {
        left: 0,
        top: 0,
        right: 256,
        bottom: 256
    };
    for (const part of parts)
    {
        const visibility = Math.max(
            0,
            Math.min(1, visibilityForPart(part))
        );
        const offset = state.partPlacement.offsets[part.id] ||
        {
            x: 0,
            y: 0
        };
        const scale = state.constructAppearance.scales[part.id] || 1;
        const center = state.partContentCenters[part.id] ||
        {
            x: 128,
            y: 128
        };
        const separation = state.constructAppearance.separations[part.id] || 0;
        const layerLeft = center.x + offset.x - center.x * scale;
        const layerTop = center.y + offset.y - center.y * scale;
        const layers = state.partDisplayLayers[part.id] || [
        {
            direction: 0,
            bounds: state.partContentBounds[part.id] ||
            {
                left: 0,
                top: 0,
                right: 256,
                bottom: 256
            }
        }];
        for (const layer of layers)
        {
            const content = layer.bounds ||
            {
                left: 0,
                top: 0,
                right: 256,
                bottom: 256
            };
            const separationShift = constructSideSeparation(
                part,
                layer.direction,
                separation,
                scale
            );
            const contentLeft = (
                layerLeft + content.left * scale + separationShift
            );
            const contentRight = (
                layerLeft + content.right * scale + separationShift
            );
            const contentTop = layerTop + content.top * scale;
            const contentBottom = layerTop + content.bottom * scale;
            bounds.left = Math.min(bounds.left, contentLeft * visibility);
            bounds.right = Math.max(
                bounds.right,
                256 + (contentRight - 256) * visibility
            );
            bounds.top = Math.min(bounds.top, contentTop * visibility);
            bounds.bottom = Math.max(
                bounds.bottom,
                256 + (contentBottom - 256) * visibility
            );
        }
    }
    return bounds;
}

function constructSideSeparation(part, direction, separation, scale = 1)
{
    return direction * separation * scale;
}

function bodyPartAttachmentScreenPoint(part)
{
    const entity = state.entity;
    const base = entity.baseScreenBounds;
    if (!base) return null;

    const renderedParts = entity.renderedPartIds
        .map((partId) => BODY_PARTS.find((candidate) => candidate.id === partId))
        .filter(Boolean);
    if (!renderedParts.some((candidate) => candidate.id === part.id))
    {
        renderedParts.push(part);
    }
    const targetBounds = constructCompositeBounds(renderedParts);
    const currentLowerOverflow = entity.constructLift || 0;
    const targetLowerOverflow = Math.max(0, targetBounds.bottom - 256);
    const prospectiveLift = (
        Math.max(0, targetLowerOverflow - currentLowerOverflow) /
        256 *
        base.height
    );
    const center = state.partContentCenters[part.id] ||
    {
        x: 128,
        y: 128
    };
    const offset = state.partPlacement.offsets[part.id] ||
    {
        x: 0,
        y: 0
    };
    return {
        x: base.left + (center.x + offset.x) / 256 * base.width,
        y: (
            base.top -
            prospectiveLift +
            (center.y + offset.y) / 256 * base.height
        )
    };
}

function renderEntityLayer(
    image,
    zBuffer,
    depth,
    left,
    top,
    projectedWidth,
    projectedHeight,
    opacity,
    blend,
    layerOpacity = state.entityAppearance.opacity
)
{
    if (
        !image ||
        opacity <= 0 ||
        left > RENDER_W ||
        left + projectedWidth < 0
    ) return;
    const startX = Math.max(0, Math.floor(left));
    const endX = Math.min(RENDER_W - 1, Math.ceil(left + projectedWidth));
    sceneContext.save();
    sceneContext.globalAlpha = layerOpacity * opacity;
    sceneContext.globalCompositeOperation = blend;
    for (let x = startX; x <= endX; x += 1)
    {
        if (depth + ENTITY_WALL_OCCLUSION_BIAS >= zBuffer[x]) continue;
        const sourceX = Math.max(
            0,
            Math.min(
                image.width - 1,
                Math.floor(((x - left) / projectedWidth) * image.width)
            )
        );
        sceneContext.drawImage(
            image,
            sourceX,
            0,
            1,
            image.height,
            x,
            top,
            1,
            projectedHeight
        );
    }
    sceneContext.restore();
}

function renderEntity(zBuffer, horizon, now)
{
    const entity = state.entity;
    if (entity.imageDirty) rebuildEntityComposite();
    const worldX = entity.x;
    const worldY = entity.y;
    const dx = worldX - state.player.x;
    const dy = worldY - state.player.y;
    const forwardX = Math.cos(state.player.dir);
    const forwardY = Math.sin(state.player.dir);
    const rightX = -forwardY;
    const rightY = forwardX;
    const depth = dx * forwardX + dy * forwardY;
    const side = dx * rightX + dy * rightY;

    if (depth <= 0.08)
    {
        entity.screenBounds = null;
        entity.baseScreenBounds = null;
        entity.constructBounds = null;
        entity.renderedPartIds = [];
        return;
    }

    const baseScreenX = RENDER_W / 2 + (side / depth) * CAMERA_PLANE;
    const safeDepth = Math.max(0.82, depth);
    const projectedHeight = Math.min(RENDER_H * 1.72, (CAMERA_PLANE * ENTITY_HEIGHT) / safeDepth);
    const speaking = (
        state.dialogue.open &&
        state.dialogue.speechStarted &&
        !state.dialogue.speechDone
    );
    const frames = speaking ?
        entity.compositeFrames.talk :
        entity.compositeFrames.idle;
    const frameDuration = speaking ?
        ENTITY_TALK_FRAME_MS :
        ENTITY_IDLE_FRAME_MS;
    const animationTime = speaking ?
        Math.max(0, now - state.dialogue.speechStartedAt) :
        now;
    const frameIndex = frames.length ?
        Math.floor(animationTime / frameDuration) % frames.length :
        0;
    const image = frames[frameIndex] || entity.composite;
    const aspect = image ? image.width / image.height : 1;
    const projectedWidth = projectedHeight * aspect;
    const floatX = (
        Math.sin(now * 0.00135) +
        Math.sin(now * 0.00217 + 1.7) * 0.42
    ) * projectedWidth * 0.052;
    const floatY = (
        Math.sin(now * 0.00168 + 0.6) +
        Math.sin(now * 0.00273) * 0.36
    ) * projectedHeight * 0.048;
    const screenX = baseScreenX + floatX;
    const groundLift = projectedHeight * ENTITY_FRAME_LIFT_FACTOR;
    const groundY = horizon + (CAMERA_PLANE * 0.5) / safeDepth;
    const closeDialogueAmount = state.dialogue.open ?
        Math.max(0, Math.min(1, (2.5 - safeDepth) / 1.6)) :
        0;
    const placementPreviewId = state.debugVisible ?
        state.partPlacement.previewId :
        null;
    const visibleParts = BODY_PARTS.filter(
        (part) => (
            entity.granted.has(part.id) ||
            part.id === placementPreviewId
        )
    );
    const compositeBounds = constructCompositeBounds(
        visibleParts,
        (part) => (
            part.id === placementPreviewId ?
            1 :
            constructOpacity(part, now, false)
        )
    );
    entity.constructBounds = compositeBounds;
    entity.renderedPartIds = visibleParts.map((part) => part.id);
    const targetConstructLift = Math.max(0, compositeBounds.bottom - 256);
    const liftElapsed = Math.max(0, Math.min(64, now - state.lastFrame));
    const liftAmount = 1 - Math.exp(
        -liftElapsed / CONSTRUCT_TRANSLATE_MS
    );
    entity.constructLift = lerp(
        entity.constructLift,
        targetConstructLift,
        liftAmount
    );
    if (Math.abs(entity.constructLift - targetConstructLift) < 0.05)
    {
        entity.constructLift = targetConstructLift;
    }
    entity.constructLiftTarget = targetConstructLift;
    const lowerConstructLift = (
        entity.constructLift / 256 * projectedHeight
    );
    const dialogueLift = (
        projectedHeight *
        ENTITY_DIALOGUE_LIFT_FACTOR *
        closeDialogueAmount
    );
    const top = (
        horizon +
        (CAMERA_PLANE * 0.48) / safeDepth -
        projectedHeight -
        groundLift -
        floatY -
        dialogueLift -
        lowerConstructLift
    );
    const left = screenX - projectedWidth / 2;
    entity.baseScreenBounds = {
        left,
        top,
        width: projectedWidth,
        height: projectedHeight
    };
    entity.screenBounds = {
        left: left + compositeBounds.left / 256 * projectedWidth,
        top: top + compositeBounds.top / 256 * projectedHeight,
        width: (
            (compositeBounds.right - compositeBounds.left) /
            256 *
            projectedWidth
        ),
        height: (
            (compositeBounds.bottom - compositeBounds.top) /
            256 *
            projectedHeight
        )
    };

    renderEntityShadow(
        zBuffer,
        depth,
        screenX,
        groundY,
        projectedWidth * 0.86,
        Math.max(8, projectedHeight * 0.11)
    );

    const renderConstruct = (part) =>
    {
        const offset = state.partPlacement.offsets[part.id] ||
        {
            x: 0,
            y: 0
        };
        const scale = state.constructAppearance.scales[part.id] || 1;
        const center = state.partContentCenters[part.id] ||
        {
            x: 128,
            y: 128
        };
        const layerWidth = projectedWidth * scale;
        const layerHeight = projectedHeight * scale;
        const placedCenterX = (
            left +
            ((center.x + offset.x) / 256) * projectedWidth
        );
        const placedCenterY = (
            top +
            ((center.y + offset.y) / 256) * projectedHeight
        );
        const layerLeft = placedCenterX - (center.x / 256) * layerWidth;
        const layerTop = placedCenterY - (center.y / 256) * layerHeight;
        const placementPreview = part.id === placementPreviewId;
        const opacity = constructOpacity(part, now, placementPreview);
        const separation = state.constructAppearance.separations[part.id] || 0;
        const layers = state.partDisplayLayers[part.id] || [
        {
            image: state.partDisplayImages[part.id],
            direction: 0
        }];
        for (const layer of layers)
        {
            const separationShift = (
                constructSideSeparation(part, layer.direction, separation, scale) *
                projectedWidth / 256
            );
            renderEntityLayer(
                layer.image,
                zBuffer,
                depth,
                layerLeft + separationShift,
                layerTop,
                layerWidth,
                layerHeight,
                opacity,
                state.constructAppearance.blend,
                state.constructAppearance.opacity
            );
        }
    };

    for (const part of visibleParts.filter((candidate) => candidate.z < 2))
    {
        renderConstruct(part);
    }
    renderEntityLayer(
        image,
        zBuffer,
        depth,
        left,
        top,
        projectedWidth,
        projectedHeight,
        1,
        state.entityAppearance.blend
    );
    for (const part of visibleParts.filter((candidate) => candidate.z >= 2))
    {
        renderConstruct(part);
    }
}

function renderEntityShadow(
    zBuffer,
    depth,
    centerX,
    centerY,
    shadowWidth,
    shadowHeight
)
{
    const texture = entityShadowTexture;
    const left = centerX - shadowWidth / 2;
    const top = centerY - shadowHeight / 2;
    const startX = Math.max(0, Math.floor(left));
    const endX = Math.min(RENDER_W - 1, Math.ceil(left + shadowWidth));
    sceneContext.save();
    sceneContext.globalAlpha = state.entityAppearance.shadowOpacity;
    sceneContext.imageSmoothingEnabled = false;

    for (let x = startX; x <= endX; x += 1)
    {
        if (depth + ENTITY_WALL_OCCLUSION_BIAS >= zBuffer[x]) continue;
        const sourceX = Math.max(
            0,
            Math.min(
                texture.width - 1,
                Math.floor(((x - left) / shadowWidth) * texture.width)
            )
        );
        sceneContext.drawImage(
            texture,
            sourceX,
            0,
            1,
            texture.height,
            x,
            top,
            1,
            shadowHeight
        );
    }
    sceneContext.restore();
}

function createEntityShadowTexture()
{
    const texture        = document.createElement("canvas");
          texture.width  = 128;
          texture.height = 48;
    const context        = texture.getContext("2d");
    const image          = context.createImageData(texture.width, texture.height);
    const data           = image.data;

    for (let y = 0; y < texture.height; y += 1)
    {
        for (let x = 0; x < texture.width; x += 1)
        {
            const normalizedX = (x + 0.5 - texture.width / 2) / (texture.width / 2);
            const normalizedY = (y + 0.5 - texture.height / 2) / (texture.height / 2);
            const distance = Math.sqrt(
                normalizedX * normalizedX +
                normalizedY * normalizedY
            );
            if (distance >= 1) continue;

            const density = 0.56 * ((1 - distance) ** 0.58);
            const random = shadowBitmapNoise(x, y);
            if (random > density) continue;

            const index = (y * texture.width + x) * 4;
            data[index] = PALETTE.black[0];
            data[index + 1] = PALETTE.black[1];
            data[index + 2] = PALETTE.black[2];
            data[index + 3] = Math.round(255 * (0.58 + (1 - distance) * 0.42));
        }
    }

    context.putImageData(image, 0, 0);
    return texture;
}

function shadowBitmapNoise(x, y)
{
    let value = Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263);
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    value ^= value >>> 16;
    return (value >>> 0) / 4294967295;
}

function sampleWorldProjectile(projectile, sampleTime, repeatIndex = null)
{
    const amount = Math.max(
        0,
        Math.min(1, (sampleTime - projectile.start) / projectile.duration)
    );
    const rotationIndex = repeatIndex ?? (
        Math.max(0, sampleTime - projectile.start) / projectile.trailInterval
    );
    const easedAmount = easeInOut(amount);
    return {
        part: projectile.part,
        amount,
        worldX: lerp(projectile.fromX, projectile.toX, amount),
        worldY: lerp(projectile.fromY, projectile.toY, amount),
        worldZ: projectile.fromZ,
        toX: projectile.toX,
        toY: projectile.toY,
        targetsEntity: Boolean(projectile.targetsEntity),
        screenPath: Boolean(projectile.screenPath),
        screenX: projectile.screenPath ?
            lerp(projectile.fromScreenX, projectile.toScreenX, easedAmount) :
            0,
        screenY: projectile.screenPath ?
            lerp(projectile.fromScreenY, projectile.toScreenY, easedAmount) :
            0,
        screenSize: projectile.screenPath ?
            lerp(projectile.startSize, projectile.endSize, easedAmount) :
            0,
        impactType: projectile.impactType || null,
        angle: (
            rotationIndex *
            projectile.rotationStepDegrees *
            Math.PI / 180
        ),
        frameIndex: Math.floor(
            Math.max(0, sampleTime - projectile.start) / PROJECTILE_FRAME_MS
        ) % PROJECTILE_FRAME_FILES.length,
        createdAt: sampleTime,
        fadeStartsAt: (
            projectile.start +
            projectile.duration +
            projectile.fadeWait +
            rotationIndex * projectile.trailInterval
        ),
        preview: Boolean(projectile.preview)
    };
}

function projectileImageFor(sample)
{
    const animatedFrame = (
            state.projectileDisplayFrames[0] &&
            state.projectileDisplayFrames[1]
        ) ?
        state.projectileDisplayFrames[sample.frameIndex] :
        null;
    return (
        animatedFrame ||
        state.projectileDisplayImages[sample.part.id] ||
        state.projectileImages[sample.part.id]
    );
}

function rotateProjectileImage(image, angle, cacheKey)
{
    const cached = state.projectileRotationCache.get(cacheKey);
    if (cached) return cached;
    const cosine        = Math.abs(Math.cos(angle));
    const sine          = Math.abs(Math.sin(angle));
    const width         = Math.ceil(image.width * cosine + image.height * sine);
    const height        = Math.ceil(image.width * sine + image.height * cosine);
    const output        = document.createElement("canvas");
          output.width  = width;
          output.height = height;
    const context       = output.getContext("2d");
    context.translate(width / 2, height / 2);
    context.rotate(angle);
    context.drawImage(image, -image.width / 2, -image.height / 2);
    state.projectileRotationCache.set(cacheKey, output);
    return output;
}

function renderProjectileSample(zBuffer, horizon, sample, opacity = 1)
{
    if (sample.screenPath)
    {
        renderScreenProjectileSample(sample, opacity);
        return;
    }
    const dx = sample.worldX - state.player.x;
    const dy = sample.worldY - state.player.y;
    const forwardX = Math.cos(state.player.dir);
    const forwardY = Math.sin(state.player.dir);
    const rightX = -forwardY;
    const rightY = forwardX;
    const depth = dx * forwardX + dy * forwardY;
    const side = dx * rightX + dy * rightY;
    if (depth <= 0.08) return;

    let screenX = RENDER_W / 2 + (side / depth) * CAMERA_PLANE;
    let centerY = (
        horizon +
        (CAMERA_PLANE * (0.5 - sample.worldZ)) / depth +
        state.projectileAppearance.targetYOffset * sample.amount
    );
    if (sample.targetsEntity)
    {
        const attachmentTarget = bodyPartAttachmentScreenPoint(sample.part);
        const endpointDx = sample.toX - state.player.x;
        const endpointDy = sample.toY - state.player.y;
        const endpointDepth = endpointDx * forwardX + endpointDy * forwardY;
        if (attachmentTarget && endpointDepth > 0.08)
        {
            const endpointSide = endpointDx * rightX + endpointDy * rightY;
            const endpointScreenX = (
                RENDER_W / 2 +
                (endpointSide / endpointDepth) * CAMERA_PLANE
            );
            const endpointCenterY = (
                horizon +
                (CAMERA_PLANE * (0.5 - sample.worldZ)) / endpointDepth +
                state.projectileAppearance.targetYOffset
            );
            screenX += (
                attachmentTarget.x - endpointScreenX
            ) * sample.amount;
            centerY += (
                attachmentTarget.y - endpointCenterY
            ) * sample.amount;
        }
    }
    const sourceImage = projectileImageFor(sample);
    if (!sourceImage) return;
    const angleStep = Math.round(sample.angle * 100);
    const image = rotateProjectileImage(
        sourceImage,
        sample.angle,
        `${sample.part.id}:${sample.frameIndex}:${angleStep}`
    );
    const projectedHeight = Math.max(
        24,
        Math.min(138, (CAMERA_PLANE * 0.22) / Math.max(0.22, depth))
    );
    const projectedWidth = projectedHeight * (image.width / image.height);
    const left = screenX - projectedWidth / 2;
    const top = centerY - projectedHeight / 2;
    const startX = Math.max(0, Math.floor(left));
    const endX = Math.min(RENDER_W - 1, Math.ceil(left + projectedWidth));

    sceneContext.save();
    sceneContext.globalAlpha = state.entityAppearance.opacity * opacity;
    sceneContext.globalCompositeOperation = state.projectileAppearance.blend;
    for (let x = startX; x <= endX; x += 1)
    {
        if (depth >= zBuffer[x]) continue;
        const sourceX = Math.max(
            0,
            Math.min(
                image.width - 1,
                Math.floor(((x - left) / projectedWidth) * image.width)
            )
        );
        sceneContext.drawImage(
            image,
            sourceX,
            0,
            1,
            image.height,
            x,
            top,
            1,
            projectedHeight
        );
    }
    sceneContext.restore();
}

function renderScreenProjectileSample(sample, opacity)
{
    const sourceImage = projectileImageFor(sample);
    if (!sourceImage) return;
    const angleStep = Math.round(sample.angle * 100);
    const image = rotateProjectileImage(
        sourceImage,
        sample.angle,
        `screen:${sample.part.id}:${sample.frameIndex}:${angleStep}`
    );
    const height = sample.screenSize;
    const width = height * (image.width / image.height);
    sceneContext.save();
    sceneContext.globalAlpha = state.entityAppearance.opacity * opacity;
    sceneContext.globalCompositeOperation = state.projectileAppearance.blend;
    sceneContext.drawImage(
        image,
        sample.screenX - width / 2,
        sample.screenY - height / 2,
        width,
        height
    );
    sceneContext.restore();
}

function renderProjectileAfterimages(zBuffer, horizon, now)
{
    for (
        let index = state.projectileAfterimages.length - 1; index >= 0; index -= 1
    )
    {
        const sample = state.projectileAfterimages[index];
        const fadeAge = Math.max(0, now - sample.fadeStartsAt);
        const opacity = now < sample.fadeStartsAt ?
            1 :
            Math.max(
                0,
                1 - fadeAge / state.projectileAppearance.trailFade
            );
        if (opacity > 0) renderProjectileSample(zBuffer, horizon, sample, opacity);
    }
}

function renderWorldProjectile(zBuffer, horizon, now)
{
    const projectile = state.worldProjectile;
    if (!projectile || now < projectile.start) return;
    renderProjectileSample(
        zBuffer,
        horizon,
        sampleWorldProjectile(projectile, now)
    );
}

function renderCastingHand(now)
{
    const gesture = state.castingHand;
    const image = state.castingHandDisplayImage;
    if (!gesture || !image) return;
    const amount = Math.max(
        0,
        Math.min(1, (now - gesture.start) / gesture.duration)
    );
    if (amount >= 1)
    {
        state.castingHand = null;
        return;
    }

    const riseEnd = 0.28;
    const visibility = amount < riseEnd ?
        easeInOut(amount / riseEnd) :
        1 - easeInOut((amount - riseEnd) / (1 - riseEnd));
    const drawSize = RENDER_H * 0.46;
    const hiddenTop = RENDER_H + 6;
    const raisedTop = RENDER_H - drawSize * 0.72;
    const top = lerp(hiddenTop, raisedTop, visibility);
    const left = RENDER_W / 2 - drawSize / 2;

    sceneContext.save();
    sceneContext.globalAlpha = state.entityAppearance.opacity;
    sceneContext.globalCompositeOperation = state.entityAppearance.blend;
    sceneContext.imageSmoothingEnabled = true;
    sceneContext.drawImage(
        image,
        left,
        top,
        drawSize,
        drawSize
    );
    sceneContext.restore();
}

function canMoveTo(x, y)
{
    if (
        tileAt(x, y) === "#" &&
        !(state.entity.joined && isJourneyExit(x, y))
    ) return false;
    if (state.entity.joined) return true;
    const entityDistance = Math.hypot(x - state.entity.x, y - state.entity.y);
    return entityDistance >= 0.9;
}

function requestMove(direction)
{
    if (
        state.motion ||
        state.dialogue.open ||
        state.retaliation.active ||
        state.death.phase !== "none" ||
        ["ending-message", "fading", "complete"].includes(
            state.journey.phase
        )
    ) return;
    fadeControls();
    ensureAudio();
    const stepX = Math.round(Math.cos(state.player.dir)) * direction;
    const stepY = Math.round(Math.sin(state.player.dir)) * direction;
    const targetX = state.player.x + stepX;
    const targetY = state.player.y + stepY;
    if (!canMoveTo(targetX, targetY))
    {
        playFootstep(0.035);
        return;
    }

    state.motion = {
        type: "move",
        start: performance.now(),
        duration: MOVE_MS,
        fromX: state.player.x,
        fromY: state.player.y,
        toX: targetX,
        toY: targetY
    };
    if (state.entity.joined)
    {
        recordCompanionTrailStep();
    }
    playFootstep(0.075);
}

function recordCompanionTrailStep()
{
    const entity = state.entity;
    entity.followQueue.push(
    {
        x: state.player.x,
        y: state.player.y
    });
    if (entity.followQueue.length < COMPANION_MOVE_DELAY) return;
    const target = entity.followQueue.shift();

    entity.followMotion = {
        start: performance.now() + 35,
        duration: MOVE_MS * 0.78,
        points: [
            {
                x: entity.x,
                y: entity.y
            },
            target
        ]
    };
}

function requestTurn(direction)
{
    if (
        state.motion ||
        state.dialogue.open ||
        state.retaliation.active ||
        state.death.phase !== "none" ||
        ["ending-message", "fading", "complete"].includes(
            state.journey.phase
        )
    ) return;
    fadeControls();
    ensureAudio();
    state.motion = {
        type: "turn",
        start: performance.now(),
        duration: TURN_MS,
        fromDir: state.player.dir,
        toDir: state.player.dir + direction * Math.PI / 2
    };
}

function updateMotion(now)
{
    if (!state.motion)
    {
        state.cameraBob = lerp(state.cameraBob, 0, 0.24);
        return;
    }

    const motion = state.motion;
    const amount = Math.min(1, (now - motion.start) / motion.duration);
    const eased = easeInOut(amount);
    if (motion.type === "move")
    {
        state.player.x = lerp(motion.fromX, motion.toX, eased);
        state.player.y = lerp(motion.fromY, motion.toY, eased);
        state.cameraBob = dungeonStandards.cameraBob("move", amount, reducedDungeonMotion);
        if (
            state.entity.joined &&
            isJourneyExit(motion.toX, motion.toY) &&
            eased >= 0.48
        )
        {
            state.player.x = lerp(motion.fromX, motion.toX, 0.48);
            state.player.y = lerp(motion.fromY, motion.toY, 0.48);
            beginJourneyEnding(now);
            return;
        }
    }
    else
    {
        state.player.dir = lerp(motion.fromDir, motion.toDir, eased);
        state.cameraBob = dungeonStandards.cameraBob("turn", amount, reducedDungeonMotion);
    }

    if (amount >= 1)
    {
        if (motion.type === "turn") state.player.dir = normalizeAngle(motion.toDir);
        state.motion = null;
        state.cameraBob = 0;
    }
}

function updateCompanionMotion(now)
{
    const motion = state.entity.followMotion;
    if (!motion || now < motion.start) return;
    const amount = Math.min(1, (now - motion.start) / motion.duration);
    const segmentCount = Math.max(1, motion.points.length - 1);
    const segmentPosition = Math.min(
        segmentCount,
        amount * segmentCount
    );
    const segmentIndex = Math.min(
        segmentCount - 1,
        Math.floor(segmentPosition)
    );
    const segmentAmount = easeInOut(segmentPosition - segmentIndex);
    const from = motion.points[segmentIndex];
    const to = motion.points[segmentIndex + 1];
    state.entity.x = lerp(from.x, to.x, segmentAmount);
    state.entity.y = lerp(from.y, to.y, segmentAmount);
    if (amount >= 1)
    {
        state.entity.x = motion.points.at(-1).x;
        state.entity.y = motion.points.at(-1).y;
        state.entity.followMotion = null;
    }
}

function updateWorldProjectile(now)
{
    state.projectileAfterimages = state.projectileAfterimages.filter(
        (sample) => (
            now - sample.fadeStartsAt < state.projectileAppearance.trailFade
        )
    );
    const projectile = state.worldProjectile;
    if (!projectile)
    {
        if (
            state.spellPreview.enabled &&
            !state.projectileBusy &&
            now >= state.spellPreview.nextCastAt
        )
        {
            launchDebugCast(now);
        }
        return;
    }
    if (now < projectile.start) return;

    const sampleThrough = Math.min(
        now,
        projectile.start + projectile.duration
    );
    while (projectile.nextTrailAt <= sampleThrough)
    {
        state.projectileAfterimages.push(
            sampleWorldProjectile(
                projectile,
                projectile.nextTrailAt,
                projectile.trailCopyIndex
            )
        );
        projectile.lastTrailAt = projectile.nextTrailAt;
        projectile.trailCopyIndex += 1;
        projectile.nextTrailAt += projectile.trailInterval;
    }

    if (now - projectile.start < projectile.duration) return;
    const targetTime = projectile.start + projectile.duration;
    if (projectile.lastTrailAt < targetTime)
    {
        state.projectileAfterimages.push(
            sampleWorldProjectile(
                projectile,
                targetTime,
                projectile.trailCopyIndex
            )
        );
    }
    state.worldProjectile = null;
    if (projectile.impactType === "fatal")
    {
        triggerPlayerDeath(now);
    }
    else if (projectile.impactType === "deflected")
    {
        resolveDeflectedRetaliation(now);
    }
    else if (projectile.impactType === "retaliation")
    {
        resolveRetaliationImpact(now);
    }
    else if (projectile.preview)
    {
        state.spellPreview.nextCastAt = now + DEBUG_CAST_PAUSE_MS;
    }
    else
    {
        grantPart(projectile.part);
    }
}

function ensureAudio()
{
    dungeonStandards.speech.unlock();
    window.DungeonAudio?.unlock();
    if (state.audio.context)
    {
        if (state.audio.context.state === "suspended") state.audio.context.resume();
        return state.audio.context;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    state.audio.context = new AudioContextClass();
    return state.audio.context;
}

function playFootstep(volume)
{
    window.DungeonAudio?.step(false, volume / 0.075);
}

function entityInFront()
{
    const dx = state.entity.x - state.player.x;
    const dy = state.entity.y - state.player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > INTERACT_DISTANCE) return false;
    const facing = (dx * Math.cos(state.player.dir) + dy * Math.sin(state.player.dir)) / Math.max(0.001, distance);
    return facing > 0.72 && hasLineOfSight();
}

function hasLineOfSight()
{
    const dx = state.entity.x - state.player.x;
    const dy = state.entity.y - state.player.y;
    const steps = Math.ceil(Math.hypot(dx, dy) * 8);
    for (let i = 1; i < steps; i += 1)
    {
        const amount = i / steps;
        if (tileAt(state.player.x + dx * amount, state.player.y + dy * amount) === "#") return false;
    }
    return true;
}

function updatePrompt()
{
    const visible = !state.dialogue.open &&
        !state.encounterComplete &&
        !state.retaliation.active &&
        state.death.phase === "none" &&
        entityInFront();
    ui.prompt.classList.toggle("hidden", !visible);
}

function interact()
{
    ensureAudio();
    if (state.journey.phase === "complete")
    {
        restartEncounter();
        return;
    }
    if (state.death.phase === "dead")
    {
        return;
    }
    if (state.death.phase !== "none") return;
    if (state.dialogue.open)
    {
        advanceDialogue();
        return;
    }
    if (!state.encounterComplete && entityInFront()) startEncounter();
}

function startEncounter()
{
    if (state.encounterStarted) return;
    state.encounterStarted = true;
    showOpeningDialogue(0);
}

function showOpeningDialogue(index)
{
    const isLastLine = index === OPENING_LINES.length - 1;
    showDialogue(
    {
        text: OPENING_LINES[index],
        speak: true,
        partsAfter: isLastLine,
        onAdvance: isLastLine ?
            null :
            () => showOpeningDialogue(index + 1)
    });
}

function showDialogue(
{
    text,
    action = "CONTINUE",
    speaker = "beholder",
    onAdvance = null,
    partsAfter = false,
    finaleChoicesAfter = false
})
{
    const now = performance.now();
    const token = state.dialogue.token + 1;
    state.dialogue.open = true;
    state.dialogue.typing = true;
    state.dialogue.fullText = text;
    state.dialogue.visibleCount = 0;
    state.dialogue.lastTypeAt = now;
    state.dialogue.typingStartsAt = Number.POSITIVE_INFINITY;
    state.dialogue.characterInterval = 42;
    state.dialogue.speechStarted = false;
    state.dialogue.speechStartedAt = 0;
    state.dialogue.speechRate = 1;
    state.dialogue.speechDone = false;
    state.dialogue.token = token;
    state.dialogue.onAdvance = onAdvance;
    state.dialogue.partsAfter = partsAfter;
    state.dialogue.finaleChoicesAfter = finaleChoicesAfter;

    speakLine(normalizeSpeechText(text), token, speaker);
    ui.dialogue.classList.remove("hidden");
    ui.dialogue.classList.remove("ready");
    ui.text.textContent = "";
    ui.action.textContent = action;
    ui.action.classList.add("hidden");
    ui.partMenu.classList.add("hidden");
    ui.partMenu.replaceChildren();
    ui.prompt.classList.add("hidden");
}

function advanceDialogue()
{
    if (state.speechPaused || document.hidden || dungeonLearningState?.locked) return;
    if (state.dialogue.typing)
    {
        if (!state.dialogue.speechStarted) return;
        state.dialogue.visibleCount = state.dialogue.fullText.length;
        state.dialogue.typing = false;
        ui.text.textContent = state.dialogue.fullText;
        if (!state.dialogue.speechDone) accelerateSpeechPlayback();
        revealDialogueControls();
        return;
    }
    if (state.dialogue.speechStarted && !state.dialogue.speechDone)
    {
        accelerateSpeechPlayback();
        return;
    }
    const focusedAction = ui.partMenu.querySelector(
        ".part-action:focus:not(:disabled)"
    );
    const availablePart = focusedAction || ui.partMenu.querySelector(
        ".part-action:not(:disabled)"
    );
    if (availablePart && !ui.partMenu.classList.contains("hidden"))
    {
        availablePart.click();
        return;
    }
    const next = state.dialogue.onAdvance;
    state.dialogue.onAdvance = null;
    if(state.dialogue.finaleChoicesAfter) {
        state.dialogue.finaleChoicesAfter = false;
        renderFinaleChoices();
        return;
    }
    if(state.dialogue.partsAfter) {
        state.dialogue.partsAfter = false;
        renderPartMenu();
        return;
    }
    if (next) next();
}

function revealDialogueControls()
{
    if (!state.dialogue.open || state.speechPaused || document.hidden || dungeonLearningState?.locked) return;
    if (state.dialogue.typing || !state.dialogue.speechDone) return;
    if (state.dialogue.onAdvance || state.dialogue.partsAfter || state.dialogue.finaleChoicesAfter)
    {
        ui.dialogue.classList.add("ready");
        if (ui.action.textContent) ui.action.classList.remove("hidden");
    }
}

function renderPartMenu()
{
    const availableParts = BODY_PARTS.filter(
        (part) => !state.entity.granted.has(part.id)
    );
    ui.partMenu.replaceChildren();
    if (!availableParts.length)
    {
        offerToJoin();
        return;
    }

    for (const part of BODY_PARTS)
    {
        const attached = state.entity.granted.has(part.id);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "part-action";
        button.classList.toggle("construct-attached", attached);
        button.textContent = attached ?
            `${part.label} · ATTACHED` :
            `RELEASE CONSTRUCT ${part.label}`;
        button.dataset.part = part.id;
        button.disabled = attached || state.projectileBusy;
        ui.partMenu.append(button);
    }
    ui.dialogue.classList.add("hidden");
    ui.partMenu.classList.remove("finale-choice-menu");
    ui.partMenu.classList.remove("hidden");
    focusMenuAction(
        ui.partMenu.querySelector(".part-action:not(:disabled)")
    );
}

function renderFinaleChoices()
{
    const choices = [
    {
        id: "join",
        label: "Beholder joins party"
    },
    {
        id: "reject",
        label: "Reject Beholder"
    }];
    ui.partMenu.replaceChildren();
    for (const choice of choices)
    {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "part-action";
        button.textContent = choice.label;
        button.dataset.finaleChoice = choice.id;
        ui.partMenu.append(button);
    }
    ui.partMenu.classList.add("finale-choice-menu");
    ui.partMenu.classList.remove("hidden");
    focusMenuAction(ui.partMenu.querySelector(".part-action"));
}

function focusMenuAction(button)
{
    if (!button || button.disabled) return false;
    for (const action of ui.partMenu.querySelectorAll(".part-action"))
    {
        action.classList.toggle("menu-selected", action === button);
    }
    button.focus(
    {
        preventScroll: true
    });
    return true;
}

function moveMenuFocus(direction)
{
    if (ui.partMenu.classList.contains("hidden")) return false;
    const actions = [...ui.partMenu.querySelectorAll(
        ".part-action:not(:disabled)"
    )];
    if (!actions.length) return false;
    const focusedIndex = actions.indexOf(document.activeElement);
    const nextIndex = focusedIndex < 0 ?
        0 :
        (focusedIndex + direction + actions.length) % actions.length;
    return focusMenuAction(actions[nextIndex]);
}

function moveSpellMenuFocus(deltaColumn, deltaRow)
{
    if (ui.partMenu.classList.contains("hidden")) return false;
    const columns = 3;
    const actions = [...ui.partMenu.querySelectorAll(".part-action")];
    const available = actions
        .map((button, index) => (
        {
            button,
            row: Math.floor(index / columns),
            column: index % columns
        }))
        .filter((entry) => !entry.button.disabled);
    if (!available.length) return false;

    let current = available.find(
        (entry) => entry.button === document.activeElement
    );
    if (!current)
    {
        current = available.find(
            (entry) => entry.button.classList.contains("menu-selected")
        );
    }
    if (!current) return focusMenuAction(available[0].button);

    const forward = available.filter((entry) =>
    {
        if (entry.button === current.button) return false;
        if (deltaColumn)
        {
            return Math.sign(entry.column - current.column) === deltaColumn;
        }
        return Math.sign(entry.row - current.row) === deltaRow;
    });
    const perpendicularDistance = (entry) => (
        deltaColumn ?
        Math.abs(entry.row - current.row) :
        Math.abs(entry.column - current.column)
    );
    const forwardDistance = (entry) => (
        deltaColumn ?
        Math.abs(entry.column - current.column) :
        Math.abs(entry.row - current.row)
    );
    const rankedForward = forward.sort((first, second) => (
        perpendicularDistance(first) - perpendicularDistance(second) ||
        forwardDistance(first) - forwardDistance(second)
    ));
    if (rankedForward.length)
    {
        return focusMenuAction(rankedForward[0].button);
    }

    const edgeValue = deltaColumn ?
        (deltaColumn > 0 ?
            Math.min(...available.map((entry) => entry.column)) :
            Math.max(...available.map((entry) => entry.column))) :
        (deltaRow > 0 ?
            Math.min(...available.map((entry) => entry.row)) :
            Math.max(...available.map((entry) => entry.row)));
    const wrapped = available
        .filter((entry) => (
            deltaColumn ?
            entry.column === edgeValue :
            entry.row === edgeValue
        ))
        .filter((entry) => entry.button !== current.button)
        .sort((first, second) => (
            perpendicularDistance(first) - perpendicularDistance(second)
        ));
    return wrapped.length ?
        focusMenuAction(wrapped[0].button) :
        false;
}

function handlePartMenuClick(event)
{
    const button = event.target.closest(".part-action");
    if (!button || !ui.partMenu.contains(button) || button.disabled) return;
    if (button.dataset.finaleChoice)
    {
        for (const choice of ui.partMenu.querySelectorAll(".part-action"))
        {
            choice.disabled = true;
        }
        if (button.dataset.finaleChoice === "join")
        {
            joinParty();
        }
        else
        {
            rejectBeholder();
        }
        return;
    }
    const part = BODY_PARTS.find((candidate) => candidate.id === button.dataset.part);
    if (part) launchPart(part, button);
}

function launchPart(part, button)
{
    if (state.projectileBusy || state.entity.granted.has(part.id)) return;
    setDebugSpellPreview(false);
    state.projectileBusy = true;
    for (const candidate of ui.partMenu.querySelectorAll(".part-action"))
    {
        candidate.disabled = true;
    }

    ui.partMenu.classList.add("hidden");
    ui.dialogue.classList.add("hidden");
    const forwardX = Math.cos(state.player.dir);
    const forwardY = Math.sin(state.player.dir);
    const now = performance.now();
    state.castingHand = {
        start: now,
        duration: CASTING_HAND_MS
    };
    const projectileStart = now + PROJECTILE_LAUNCH_DELAY_MS;
    state.projectileAfterimages = [];
    state.worldProjectile = {
        part,
        start: projectileStart,
        duration: PROJECTILE_DURATION_MS,
        nextTrailAt: projectileStart,
        trailInterval: state.projectileAppearance.trailInterval,
        rotationStepDegrees: state.projectileAppearance.rotationStepDegrees,
        fadeWait: state.projectileAppearance.fadeWait,
        trailCopyIndex: 0,
        lastTrailAt: Number.NEGATIVE_INFINITY,
        fromX: state.player.x + forwardX * 0.56,
        fromY: state.player.y + forwardY * 0.56,
        fromZ: 0.4,
        toX: state.entity.x,
        toY: state.entity.y,
        targetsEntity: true,
        preview: false
    };
}

function debugCastTarget(forwardX, forwardY)
{
    const entityX = state.entity.x - state.player.x;
    const entityY = state.entity.y - state.player.y;
    const entityDepth = entityX * forwardX + entityY * forwardY;
    const entitySide = Math.abs(entityX * -forwardY + entityY * forwardX);
    if (entityDepth > 0.7 && entitySide < 1.1 && hasLineOfSight())
    {
        return {
            x: state.entity.x,
            y: state.entity.y,
            entity: true
        };
    }

    let distance = 0.8;
    for (
        let candidate = 0.9; candidate <= DEBUG_CAST_MAX_DISTANCE; candidate += 0.1
    )
    {
        const x = state.player.x + forwardX * candidate;
        const y = state.player.y + forwardY * candidate;
        if (tileAt(x, y) === "#") break;
        distance = candidate;
    }
    return {
        x: state.player.x + forwardX * distance,
        y: state.player.y + forwardY * distance
    };
}

function launchDebugCast(now = performance.now())
{
    if (
        !state.spellPreview.enabled ||
        state.projectileBusy ||
        state.worldProjectile ||
        state.dialogue.open ||
        state.retaliation.active ||
        state.death.phase !== "none"
    ) return;
    const forwardX = Math.cos(state.player.dir);
    const forwardY = Math.sin(state.player.dir);
    const target = debugCastTarget(forwardX, forwardY);
    state.castingHand = {
        start: now,
        duration: CASTING_HAND_MS
    };
    const projectileStart = now + PROJECTILE_LAUNCH_DELAY_MS;
    state.worldProjectile = {
        part: selectedPlacementPart(),
        start: projectileStart,
        duration: PROJECTILE_DURATION_MS,
        nextTrailAt: projectileStart,
        trailInterval: state.projectileAppearance.trailInterval,
        rotationStepDegrees: state.projectileAppearance.rotationStepDegrees,
        fadeWait: state.projectileAppearance.fadeWait,
        trailCopyIndex: 0,
        lastTrailAt: Number.NEGATIVE_INFINITY,
        fromX: state.player.x + forwardX * 0.56,
        fromY: state.player.y + forwardY * 0.56,
        fromZ: 0.4,
        toX: target.x,
        toY: target.y,
        targetsEntity: Boolean(target.entity),
        preview: true
    };
}

function grantPart(part)
{
    state.entity.granted.add(part.id);
    state.entity.imageDirty = true;
    state.projectileBusy = false;
    const hasMoreParts = BODY_PARTS.some((candidate) => !state.entity.granted.has(candidate.id));
    const willRetaliate = hasMoreParts && Math.random() < RETALIATION_CHANCE;
    showDialogue(
    {
        text: part.line,
        speak: true,
        partsAfter: hasMoreParts && !willRetaliate,

        onAdvance: willRetaliate ?
            beginConstructRetaliation :
            hasMoreParts ?
            null :
            offerToJoin
    });
}

function offerToJoin()
{
    startConstructDefeatFade();
    showDialogue(
    {
        text: JOIN_LINE,
        speak: true,
        finaleChoicesAfter: true
    });
}

function rejectBeholder()
{
    ui.partMenu.classList.add("hidden");
    showDialogue(
    {
        text: REJECTION_LINE,
        speak: true,

        onAdvance: launchFatalBeholderAttack
    });
}

function beginConstructRetaliation()
{
    const heldParts = BODY_PARTS.filter(
        (part) => state.entity.granted.has(part.id)
    );
    state.retaliation.active = true;
    state.retaliation.lostPartId = (
            heldParts.length &&
            Math.random() < RETALIATION_CONSTRUCT_LOSS_CHANCE
        ) ?
        heldParts[Math.floor(Math.random() * heldParts.length)].id :
        null;
    let lineIndex;
    if (state.retaliation.lastLineIndex < 0)
    {
        lineIndex = Math.floor(Math.random() * RETALIATION_LINES.length);
    }
    else
    {
        lineIndex = Math.floor(
            Math.random() * (RETALIATION_LINES.length - 1)
        );
        if (lineIndex >= state.retaliation.lastLineIndex) lineIndex += 1;
    }
    state.retaliation.lastLineIndex = lineIndex;
    const line = RETALIATION_LINES[lineIndex];
    showDialogue(
    {
        text: line,
        speak: true,

        onAdvance: launchRetaliationAttack
    });
}

function launchRetaliationAttack()
{
    launchBeholderScreenProjectile("retaliation");
}

function launchFatalBeholderAttack()
{
    launchBeholderScreenProjectile("fatal");
}

function launchBeholderScreenProjectile(impactType)
{
    setDebugSpellPreview(false);
    const now = performance.now();
    const bounds = state.entity.screenBounds;
    const fatal = impactType === "fatal";
    state.projectileBusy = true;
    state.projectileAfterimages = [];
    state.dialogue.open = true;
    ui.dialogue.classList.add("hidden");
    ui.partMenu.classList.add("hidden");
    state.worldProjectile = {
        part: BODY_PARTS[0],
        start: now + 120,
        duration: fatal ? FATAL_PROJECTILE_MS : RETALIATION_PROJECTILE_MS,
        nextTrailAt: now + 120,
        trailInterval: state.projectileAppearance.trailInterval,
        rotationStepDegrees: state.projectileAppearance.rotationStepDegrees,
        fadeWait: 0,
        trailCopyIndex: 0,
        lastTrailAt: Number.NEGATIVE_INFINITY,
        fromX: state.entity.x,
        fromY: state.entity.y,
        fromZ: 0.4,
        toX: state.player.x,
        toY: state.player.y,
        fromScreenX: bounds ?
            bounds.left + bounds.width / 2 :
            RENDER_W / 2,
        fromScreenY: bounds ?
            bounds.top + bounds.height * 0.45 :
            RENDER_H * 0.35,
        toScreenX: RENDER_W / 2,
        toScreenY: RENDER_H / 2,
        startSize: fatal ? 72 : 52,
        endSize: fatal ? RENDER_H * 1.55 : RENDER_H * 0.54,
        screenPath: true,
        impactType,
        targetsEntity: false,
        preview: false
    };
}

function tryDeflectRetaliation(now = performance.now())
{
    const projectile = state.worldProjectile;
    if (
        !projectile ||
        projectile.impactType !== "retaliation" ||
        now < projectile.start
    ) return false;
    const remaining = (
        projectile.start + projectile.duration - now
    );
    if (remaining < 0 || remaining > DEFLECT_WINDOW_MS) return false;

    const current = sampleWorldProjectile(projectile, now);
    const bounds = state.entity.screenBounds;
    state.retaliation.lostPartId = null;
    ui.retaliationMessage.textContent = "PARRY!";
    ui.retaliationMessage.classList.remove("hidden");
    state.castingHand = {
        start: now,
        duration: CASTING_HAND_MS
    };
    state.worldProjectile = {
        ...projectile,
        start: now,
        duration: DEFLECT_PROJECTILE_MS,
        nextTrailAt: now,
        trailCopyIndex: 0,
        lastTrailAt: Number.NEGATIVE_INFINITY,
        fromX: state.player.x,
        fromY: state.player.y,
        toX: state.entity.x,
        toY: state.entity.y,
        fromScreenX: current.screenX,
        fromScreenY: current.screenY,
        toScreenX: bounds ?
            bounds.left + bounds.width / 2 :
            RENDER_W / 2,
        toScreenY: bounds ?
            bounds.top + bounds.height * 0.45 :
            RENDER_H * 0.35,
        startSize: current.screenSize,
        endSize: 52,
        impactType: "deflected"
    };
    return true;
}

function resolveDeflectedRetaliation(now)
{
    state.retaliation.lostPartId = null;
    state.retaliation.messageUntil = 0;
    state.retaliation.resumeAt = 0;
    ui.game.classList.remove("retaliation-impact");
    ui.retaliationMessage.classList.add("hidden");
    showDialogue(
    {
        text: "Okay! So you have some skill!",
        speak: true,

        onAdvance: () =>
        {
            state.retaliation.resumeAt = performance.now();
        }
    });
}

function resolveRetaliationImpact(now)
{
    ui.game.classList.remove("retaliation-impact");
    void ui.game.offsetWidth;
    ui.game.classList.add("retaliation-impact");
    const lostPart = BODY_PARTS.find(
        (part) => part.id === state.retaliation.lostPartId
    );
    const rolledDamage = lostPart ?
        0 :
        Math.random() < TWO_HP_DAMAGE_CHANCE ?
        2 :
        1;
    const damage = Math.min(state.player.hp, rolledDamage);
    state.player.hp = Math.max(0, state.player.hp - damage);
    renderHp();
    if (lostPart)
    {
        state.entity.partLosses[lostPart.id] = {
            start: now,
            duration: CONSTRUCT_LOSS_FADE_MS
        };
        ui.retaliationMessage.textContent = (
            `You remain unharmed but the ${
        lostPart.label.toLowerCase()
      } construct was dessimated!`
        );
    }
    else
    {
        ui.retaliationMessage.textContent = `You lose ${damage} HP`;
    }
    if (state.player.hp <= 0)
    {
        triggerPlayerDeath(now);
        return;
    }
    ui.retaliationMessage.classList.remove("hidden");
    state.retaliation.messageUntil = now + RETALIATION_MESSAGE_MS;
    state.retaliation.resumeAt = state.retaliation.messageUntil;
}

function updateRetaliation(now)
{
    if (!state.retaliation.active) return;
    const projectile = state.worldProjectile;
    if (projectile?.impactType === "retaliation")
    {
        const remaining = projectile.start + projectile.duration - now;
        if (remaining >= 0 && remaining <= DEFLECT_WINDOW_MS)
        {
            ui.retaliationMessage.textContent = "PARRY NOW · SPACE / ENTER / TAP";
            ui.retaliationMessage.classList.remove("hidden");
        }
    }
    const lostPartId = state.retaliation.lostPartId;
    const loss = lostPartId ?
        state.entity.partLosses[lostPartId] :
        null;
    if (loss && now >= loss.start + loss.duration)
    {
        state.entity.granted.delete(lostPartId);
        delete state.entity.partLosses[lostPartId];
    }
    if (!state.retaliation.resumeAt || now < state.retaliation.resumeAt) return;
    ui.retaliationMessage.classList.add("hidden");
    ui.game.classList.remove("retaliation-impact");
    state.retaliation.active = false;
    state.retaliation.resumeAt = 0;
    state.retaliation.messageUntil = 0;
    state.retaliation.lostPartId = null;
    state.projectileBusy = false;
    state.dialogue.open = true;
    state.dialogue.typing = false;
    state.dialogue.speechDone = true;
    state.dialogue.partsAfter = true;
    state.dialogue.finaleChoicesAfter = false;

    renderPartMenu();
}

function triggerPlayerDeath(now)
{
    state.dialogue.token += 1;
    state.death.phase = "fading";
    state.death.startedAt = now;
    state.projectileBusy = false;
    state.retaliation.active = false;
    state.retaliation.resumeAt = 0;
    state.retaliation.messageUntil = 0;
    state.retaliation.lostPartId = null;
    state.dialogue.open = false;
    ui.dialogue.classList.add("hidden");
    ui.partMenu.classList.add("hidden");
    ui.retaliationMessage.classList.add("hidden");
    stopSpeechPlayback();
    if (window.meSpeak) window.meSpeak.stop();
    ui.game.classList.remove(
        "retaliation-impact",
        "death-impact",
        "journey-locked"
    );
    void ui.game.offsetWidth;
    ui.game.classList.add("death-impact");
    ui.deathFade.classList.add("visible");
}

function updateDeathSequence(now)
{
    if (
        state.death.phase !== "fading" ||
        now < state.death.startedAt + DEATH_FADE_MS
    ) return;
    state.death.phase = "dead";
    ui.game.classList.remove("death-impact");
    ui.deathMessage.classList.remove("hidden");
    dungeonStandards.speech.say("You were fatally interacted with by the Beholder of Igoe. Retry, or exit the dungeon.", "narrator");
    ui.deathRetry.focus(
    {
        preventScroll: true
    });
}

function restartEncounter(force = false)
{
    dungeonStandards.speech.stop();
    if (
        force !== true && state.death.phase !== "dead" &&
        state.journey.phase !== "complete"
    ) return;
    stopSpeechPlayback();
    if (window.meSpeak) window.meSpeak.stop();

    state.player.x = 2.5;
    state.player.y = 7.5;
    state.player.dir = -Math.PI / 2;
    state.player.hp = PLAYER_MAX_HP;
    renderHp();
    state.motion = null;
    state.cameraBob = 0;
    state.encounterStarted = false;
    state.encounterComplete = false;

    state.entity.x = 11.1;
    state.entity.y = 2.5;
    state.entity.granted.clear();
    state.entity.constructFade = null;
    state.entity.partLosses = {};
    state.entity.screenBounds = null;
    state.entity.baseScreenBounds = null;
    state.entity.constructBounds = null;
    state.entity.constructLift = 0;
    state.entity.constructLiftTarget = 0;
    state.entity.renderedPartIds = [];
    state.entity.joined = false;
    state.entity.followMotion = null;
    state.entity.followQueue = [];
    state.entity.imageDirty = true;

    state.dialogue.open = false;
    state.dialogue.typing = false;
    state.dialogue.fullText = "";
    state.dialogue.visibleCount = 0;
    state.dialogue.speechStarted = false;
    state.dialogue.speechDone = false;
    state.dialogue.token += 1;
    state.dialogue.onAdvance = null;
    state.dialogue.partsAfter = false;
    state.dialogue.finaleChoicesAfter = false;


    state.projectileBusy = false;
    state.worldProjectile = null;
    state.projectileAfterimages = [];
    state.castingHand = null;
    state.retaliation.active = false;
    state.retaliation.resumeAt = 0;
    state.retaliation.messageUntil = 0;
    state.retaliation.lostPartId = null;
    state.retaliation.lastLineIndex = -1;
    state.death.phase = "none";
    state.death.startedAt = 0;
    state.journey.phase = "none";
    state.journey.messageUntil = 0;
    state.journey.startedAt = 0;
    state.journey.completionStatus = "idle";
    state.journey.closeRequested = false;
    cancelPartPlacement(true);
    setDebugSpellPreview(false);

    ui.dialogue.classList.add("hidden");
    ui.dialogue.classList.remove("ready");
    ui.text.textContent = "";
    ui.action.textContent = "";
    ui.action.classList.add("hidden");
    ui.partMenu.classList.add("hidden");
    ui.partMenu.classList.remove("finale-choice-menu");
    ui.partMenu.replaceChildren();
    ui.prompt.classList.add("hidden");
    ui.retaliationMessage.textContent = "";
    ui.retaliationMessage.classList.add("hidden");
    ui.deathMessage.classList.add("hidden");
    ui.deathFade.classList.remove("visible", "restart-ready");
    ui.game.classList.remove("retaliation-impact", "death-impact");
    ui.arrivalMessage.textContent = ARRIVAL_LINE;
    ui.arrivalMessage.classList.remove("faded");
    ui.controlsHint.classList.remove("faded");
    canvas.focus({ preventScroll: true });
    state.lastFrame = performance.now();
}

function startConstructDefeatFade()
{
    if (state.entity.constructFade) return;
    state.entity.constructFade = {
        start: performance.now(),
        stagger: CONSTRUCT_FADE_STAGGER_MS,
        duration: CONSTRUCT_FADE_DURATION_MS
    };
}

function joinParty()
{
    window.DungeonAudio?.event("party");
    state.entity.joined = true;
    state.entity.followMotion = null;
    state.entity.followQueue = [];
    state.journey.phase = "joined-message";
    state.journey.messageUntil = performance.now() + JOIN_UPDATE_MS;
    ui.arrivalMessage.textContent = JOIN_UPDATE_LINE;
    ui.arrivalMessage.classList.remove("faded");
    finishEncounter();
}

function beginJourneyEnding(now)
{
    if (
        !state.entity.joined ||
        ["ending-message", "fading", "complete"].includes(
            state.journey.phase
        )
    ) return;
    state.motion = null;
    state.cameraBob = 0;
    state.entity.followMotion = null;
    state.entity.followQueue = [];
    state.projectileBusy = false;
    state.worldProjectile = null;
    state.projectileAfterimages = [];
    setDebugSpellPreview(false);
    state.journey.phase = "ending-message";
    state.journey.messageUntil = Number.POSITIVE_INFINITY;
    ui.arrivalMessage.classList.add("faded");
    ui.controlsHint.classList.add("faded");
    ui.dialogue.classList.add("hidden");
    ui.partMenu.classList.add("hidden");
    ui.deathFade.classList.remove("visible", "restart-ready");
    ui.game.classList.add("journey-locked");
    showDialogue({ text: portalSettings.text || JOURNEY_LINE, onAdvance: () => {
        finishEncounter();
        state.journey.messageUntil = performance.now();
    } });
    completeCurrentDungeon();
}

async function completeCurrentDungeon()
{
    if(["saving", "saved"].includes(state.journey.completionStatus)) return;
    if(dungeonLearningState?.role === "admin")
    {
        state.journey.completionStatus = "saved";
        closeCompletedDungeon();
        return;
    }
    const campaignId = Number(dungeonLearningState?.campaignId);
    const chamberId = Number(dungeonLearningState?.currentId);
    if(!Number.isInteger(campaignId) || !Number.isInteger(chamberId))
    {
        state.journey.completionStatus = "error";
        console.error("Igoe's Beholder: no campaign chamber is available to complete.");
        return;
    }

    state.journey.completionStatus = "saving";
    try
    {
        const response = await fetch("/api/dungeon/state",
        {
            method : "POST",
            headers: { "Content-Type": "application/json" },
            body   : JSON.stringify({
                action: "complete",
                campaignId,
                chamberId
            })
        });
        if(!response.ok) throw new Error(`completion request failed (${response.status})`);
        state.journey.completionStatus = "saved";
        dungeonLearningState.completed = true;
        closeCompletedDungeon();
    }
    catch(error)
    {
        state.journey.completionStatus = "error";
        console.error("Igoe's Beholder: dungeon completion failed to save.", error);
    }
}

function requestDungeonClose(reason)
{
    pauseDungeonSpeech();
    window.parent.postMessage({ type: DUNGEON_CLOSE_MESSAGE, reason }, window.location.origin);
}

async function closeCompletedDungeon()
{
    if(
        state.journey.phase !== "complete" ||
        state.journey.completionStatus !== "saved" ||
        state.journey.closeRequested
    ) return;
    state.journey.closeRequested = true;
    try {
        const portal = await loadPortalSettings(true);
        if(portal.unavailable) throw new Error(portal.unavailable);
        if(!portal.destination) { requestDungeonClose("complete"); return; }
        pauseDungeonSpeech();
        window.DungeonAudio?.stop();
        if(window.parent !== window) window.parent.postMessage({ type: "professorbenjamin:dungeon-travel", url: portal.destination.url }, window.location.origin);
        else window.location.assign(portal.destination.url);
    } catch(error) { showPortalError(error.message); }
}

function showPortalError(message)
{
    state.journey.closeRequested = false;
    ui.deathFade.classList.remove("visible", "restart-ready");
    showDialogue({ text: message, action: "TRY PORTAL AGAIN", onAdvance: () => { finishEncounter(); closeCompletedDungeon(); } });
}

function exitEncounter()
{
    stopSpeechPlayback();
    if(window.meSpeak) window.meSpeak.stop();
    requestDungeonClose("exit");
}

function updateJourneySequence(now)
{
    if (
        state.journey.phase === "joined-message" &&
        now >= state.journey.messageUntil
    )
    {
        state.journey.phase = "exit-open";
        ui.arrivalMessage.classList.add("faded");
        return;
    }
    if (
        state.journey.phase === "ending-message" &&
        now >= state.journey.messageUntil
    )
    {
        state.journey.phase = "fading";
        state.journey.startedAt = now;
        ui.deathFade.classList.add("visible");
        return;
    }
    if (
        state.journey.phase === "fading" &&
        now >= state.journey.startedAt + JOURNEY_FADE_MS
    )
    {
        state.journey.phase = "complete";
        ui.arrivalMessage.classList.add("faded");
        ui.deathFade.classList.add("restart-ready");
        closeCompletedDungeon();
    }
}

function finishEncounter()
{
    state.dialogue.token += 1;
    state.dialogue.open = false;
    state.encounterComplete = true;
    ui.dialogue.classList.add("hidden");
    ui.partMenu.classList.add("hidden");
    stopSpeechPlayback();
    if (window.meSpeak) window.meSpeak.stop();
}

function updateTypewriter(now)
{
    if (state.speechPaused || document.hidden || dungeonLearningState?.locked) return;
    if (!state.dialogue.open || !state.dialogue.typing) return;
    if (!state.dialogue.speechStarted || now < state.dialogue.typingStartsAt) return;
    const elapsed = now - state.dialogue.lastTypeAt;
    if (elapsed < state.dialogue.characterInterval) return;
    const characters = Math.floor(elapsed / state.dialogue.characterInterval);
    state.dialogue.lastTypeAt += characters * state.dialogue.characterInterval;
    state.dialogue.visibleCount = Math.min(
        state.dialogue.fullText.length,
        state.dialogue.visibleCount + characters
    );
    ui.text.textContent = state.dialogue.fullText.slice(0, state.dialogue.visibleCount);
    if (state.dialogue.visibleCount >= state.dialogue.fullText.length)
    {
        state.dialogue.typing = false;
        revealDialogueControls();
    }
}

function speakLine(text, token, speaker = "beholder")
{
    if (token !== state.dialogue.token || !state.dialogue.open) return;
    if (state.speechPaused || state.speechNeedsGesture || document.hidden || dungeonLearningState?.locked || !window.meSpeak)
    {
        startSilentTypewriter(token);
        return;
    }
    stopSpeechPlayback();
    dungeonStandards.speech.stop();
    if (!state.voiceReady)
    {
        if (state.voiceFailed)
        {
            startSilentTypewriter(token);
            return;
        }
        state.voiceWaiters.add((ready) =>
        {
            if (token !== state.dialogue.token || !state.dialogue.open) return;
            if (ready) speakLine(text, token, speaker);
            else startSilentTypewriter(token);
        });
        loadVoice();
        return;
    }
    window.meSpeak.stop();
    const cacheKey = JSON.stringify([dungeonStandards.voiceFor(speaker), text]);
    const cached = state.speechCache.get(cacheKey);
    if (cached)
    {
        playPreparedSpeech(text, token, cached);
        return;
    }
    prepareSpeech(text, (prepared) =>
    {
        if (token !== state.dialogue.token || !state.dialogue.open || state.speechPaused || document.hidden) return;
        if (!prepared)
        {
            startSilentTypewriter(token);
            return;
        }
        state.speechCache.set(cacheKey, prepared);
        playPreparedSpeech(text, token, prepared);
    }, speaker);
}

function prepareSpeech(text, callback, speaker = "beholder")
{
    if (!state.voiceReady || !window.meSpeak)
    {
        callback(null);
        return;
    }
    let settled = false;
    const timeout = setTimeout(() => finish(null), 12000);
    function finish(prepared)
    {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        callback(prepared);
    }
    try
    {
        const id = window.meSpeak.speak(text,
        {
            ...dungeonStandards.voiceFor(speaker),
            rawdata: true
        }, (success, _id, stream) =>
        {
            finish(success && stream ?
            {
                stream,
                duration: wavDurationMs(stream)
            } :
            null);
        });
        if (!id) finish(null);
    }
    catch
    {
        finish(null);
    }
}

function playPreparedSpeech(text, token, prepared)
{
    if (token !== state.dialogue.token || !state.dialogue.open || state.speechPaused || state.speechNeedsGesture || document.hidden || dungeonLearningState?.locked) return;
    stopSpeechPlayback();
    const usableDuration = Math.max(700, prepared.duration * 0.92);
    state.dialogue.characterInterval = Math.max(
        24,
        Math.min(64, usableDuration / Math.max(1, text.length))
    );
    const bytes = speechStreamBytes(prepared.stream);
    if (!bytes)
    {
        startSilentTypewriter(token);
        return;
    }

    let url;
    let element;
    try
    {
        url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
        element = new Audio(url);
    }
    catch
    {
        if (url) URL.revokeObjectURL(url);
        startSilentTypewriter(token);
        return;
    }
    element.preload = "auto";
    element.preservesPitch = true;
    element.playbackRate = state.dialogue.speechRate;
    const playback = {
        element,
        url,
        token
    };
    state.audio.speechPlayback = playback;
    const started = () => {
        if(state.audio.speechPlayback !== playback || token !== state.dialogue.token || !state.dialogue.open || state.dialogue.speechStarted) return;
        const now = performance.now();
        state.dialogue.speechStarted = true;
        state.dialogue.speechStartedAt = now;
        state.dialogue.typingStartsAt = now;
        state.dialogue.lastTypeAt = now;
    };
    element.addEventListener("playing", started, { once: true });

    const finish = () =>
    {
        if (state.audio.speechPlayback !== playback) return;
        stopSpeechPlayback();
        if (token !== state.dialogue.token || !state.dialogue.open) return;
        if(!state.dialogue.speechStarted) startSilentTypewriter(token);
        state.dialogue.speechDone = true;
        revealDialogueControls();
    };
    element.addEventListener("ended", finish,
    {
        once: true
    });
    element.addEventListener("error", finish,
    {
        once: true
    });
    playback.endTimer = setTimeout(finish, Math.max(3000, prepared.duration + 2000));
    try
    {
        const playPromise = element.play();
        if (playPromise) playPromise.then(started, finish);
        else started();
    }
    catch
    {
        finish();
    }
}

function speechStreamBytes(stream)
{
    if (stream instanceof ArrayBuffer) return stream;
    if (ArrayBuffer.isView(stream))
    {
        return stream.buffer.slice(
            stream.byteOffset,
            stream.byteOffset + stream.byteLength
        );
    }
    if (Array.isArray(stream)) return Uint8Array.from(stream).buffer;
    return null;
}

function stopSpeechPlayback()
{
    const playback = state.audio.speechPlayback;
    if (!playback) return;
    state.audio.speechPlayback = null;
    clearTimeout(playback.endTimer);
    playback.element.pause();
    playback.element.removeAttribute("src");
    playback.element.load();
    URL.revokeObjectURL(playback.url);
}

function pauseDungeonSpeech()
{
    // A hidden iframe must not finish a late synthesis job into audible speech.
    state.speechPaused = true;
    state.speechNeedsGesture = true;
    state.dialogue.token += 1;
    state.voiceWaiters.clear();
    stopSpeechPlayback();
    dungeonStandards.speech.stop();
    if (state.dialogue.open)
    {
        // The interrupted line becomes an explicit continue action on return.

        if (!state.dialogue.speechDone) startSilentTypewriter(state.dialogue.token);
    }
}

function resumeDungeonSpeech(fromGesture = false)
{
    if (document.hidden || dungeonLearningState?.locked) return;
    if (fromGesture) state.speechNeedsGesture = false;
    if (!state.speechPaused) return;
    state.speechPaused = false;
    if (state.dialogue.open)
    {
        state.dialogue.lastTypeAt = performance.now();
        if (!state.dialogue.typing) revealDialogueControls();
    }
}

function accelerateSpeechPlayback()
{
    state.dialogue.speechRate = INTERACTION_SPEECH_RATE;
    const playback = state.audio.speechPlayback;
    if (playback && playback.token === state.dialogue.token)
    {
        playback.element.playbackRate = INTERACTION_SPEECH_RATE;
    }
}

function startSilentTypewriter(token)
{
    if (token !== state.dialogue.token) return;
    state.dialogue.speechStarted = true;
    state.dialogue.speechStartedAt = performance.now();
    state.dialogue.speechDone = true;
    state.dialogue.typingStartsAt = performance.now();
    state.dialogue.lastTypeAt = state.dialogue.typingStartsAt;
}

function wavDurationMs(stream)
{
    const buffer = speechStreamBytes(stream);
    if (!buffer || buffer.byteLength < 44) return 2600;
    const view = new DataView(buffer);
    const byteRate = view.getUint32(28, true);
    const dataBytes = view.getUint32(40, true);
    return byteRate ? dataBytes / byteRate * 1000 : 2600;
}

function primeSpeechCache()
{
    const lines = [
        ...OPENING_LINES,
        ...BODY_PARTS.map((part) => part.line),
        JOIN_LINE,
        REJECTION_LINE,
        ...RETALIATION_LINES
    ];
    for (const line of lines)
    {
        const spokenLine = normalizeSpeechText(line);
        prepareSpeech(spokenLine, (prepared) =>
        {
            if (prepared) state.speechCache.set(JSON.stringify([dungeonStandards.voiceFor("beholder"), spokenLine]), prepared);
        });
    }
}

function normalizeSpeechText(text)
{
    return text
        .replace(/\b2004\b/g, "two thousand and four")
        .replace(/\b[A-Z]{2,}\b/g, (word) => word.toLowerCase());
}

function loadVoice()
{
    if (state.voiceReady || state.voiceLoading || state.voiceFailed) return;
    state.voiceLoading = true;
    let settled = false;
    const timeout = setTimeout(() => finish(false), 12000);
    function finish(success)
    {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        state.voiceLoading = false;
        state.voiceReady = Boolean(success);
        state.voiceFailed = !success;
        const waiting = [...state.voiceWaiters];
        state.voiceWaiters.clear();
        for (const callback of waiting) callback(state.voiceReady);
        if (success) primeSpeechCache();
        if (!success) console.error("Igoe's Beholder: meSpeak voice failed to load.");
    }
    try
    {
        if (!window.meSpeak) finish(false);
        else window.meSpeak.loadVoice("en/en-us", finish);
    }
    catch
    {
        finish(false);
    }
}

function createFallbackBase()
{
    const fallback = document.createElement("canvas");
    fallback.width = 256;
    fallback.height = 300;
    const context = fallback.getContext("2d");
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 8;
    context.strokeStyle = "#f5fff8";
    context.fillStyle = "#05070a";

    context.beginPath();
    context.arc(128, 112, 68, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    drawEye(context, 101, 107, 28);
    context.fillStyle = "#ff2bd6";
    context.beginPath();
    context.arc(101, 107, 8, 0, Math.PI * 2);
    context.fill();
    return ditherTransparentImage(fallback);
}

function createFallbackPart(part)
{
    const fallback = document.createElement("canvas");
    fallback.width = 256;
    fallback.height = 300;
    const context = fallback.getContext("2d");
    context.fillStyle = part.color;
    context.strokeStyle = "#f5fff8";
    context.lineWidth = 6;

    const ellipse = (x, y, radiusX, radiusY, rotation = 0) =>
    {
        context.beginPath();
        context.ellipse(x, y, radiusX, radiusY, rotation, 0, Math.PI * 2);
        context.fill();
        context.stroke();
    };

    if (part.id === "second-eye")
    {
        ellipse(156, 107, 25, 17);
    }
    else if (part.id === "nose")
    {
        ellipse(128, 143, 13, 23);
    }
    else if (part.id === "hands")
    {
        ellipse(43, 169, 35, 18, -0.35);
        ellipse(213, 169, 35, 18, 0.35);
    }
    else if (part.id === "legs")
    {
        ellipse(100, 248, 16, 47, -0.08);
        ellipse(156, 248, 16, 47, 0.08);
    }
    else if (part.id === "body")
    {
        ellipse(128, 200, 68, 72);
    }
    return ditherTransparentImage(fallback);
}

function createFallbackProjectile(part)
{
    const fallback = document.createElement("canvas");
    fallback.width = 96;
    fallback.height = 64;
    const context = fallback.getContext("2d");
    context.fillStyle = part.color;
    context.strokeStyle = "#f5fff8";
    context.lineWidth = 6;
    context.beginPath();
    context.ellipse(48, 32, 38, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    return fallback;
}

function drawEye(context, x, y, radius)
{
    context.beginPath();
    context.ellipse(x, y, radius, radius * 0.65, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(x, y, radius * 0.36, 0, Math.PI * 2);
    context.stroke();
}

function ditherTransparentImage(source)
{
    const output = document.createElement("canvas");
    output.width = source.width;
    output.height = source.height;
    const context = output.getContext("2d");
    context.drawImage(source, 0, 0);
    return output;
}

function buildEntityComposite(baseFrame)
{
    const composite = document.createElement("canvas");
    composite.width = 256;
    composite.height = 256;
    const context = composite.getContext("2d");
    if (baseFrame)
    {
        context.drawImage(baseFrame, 0, 0, composite.width, composite.height);
    }
    return tintEntityComposite(composite);
}

function buildAttachedConstruct(part, source)
{
    const attachment = document.createElement("canvas");
    attachment.width = 256;
    attachment.height = 256;
    const context = attachment.getContext("2d");
    if (!source) return attachment;
    const flipVertically = part.id === "hands";
    context.drawImage(
        buildConstructSide(source, false, flipVertically),
        0,
        0
    );
    if (part.mirror)
    {
        context.drawImage(
            buildConstructSide(source, true, flipVertically),
            0,
            0
        );
    }
    return attachment;
}

function buildConstructSide(
    source,
    mirrored = false,
    flippedVertically = false
)
{
    const side = document.createElement("canvas");
    side.width = 256;
    side.height = 256;
    const context = side.getContext("2d");
    if (!source) return side;
    context.translate(
        mirrored ? side.width : 0,
        flippedVertically ? side.height : 0
    );
    context.scale(
        mirrored ? -1 : 1,
        flippedVertically ? -1 : 1
    );
    context.drawImage(source, 0, 0, side.width, side.height);
    return side;
}

function findAlphaContentMetrics(source)
{
    const context = source.getContext("2d",
    {
        willReadFrequently: true
    });
    const data = context.getImageData(
        0,
        0,
        source.width,
        source.height
    ).data;
    let minX = source.width;
    let minY = source.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < source.height; y += 1)
    {
        for (let x = 0; x < source.width; x += 1)
        {
            const alpha = data[(y * source.width + x) * 4 + 3];
            if (alpha < 8) continue;
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
        }
    }
    if (maxX < minX || maxY < minY)
    {
        return {
            center:
            {
                x: 128,
                y: 128
            },
            bounds:
            {
                left: 0,
                top: 0,
                right: 256,
                bottom: 256
            }
        };
    }
    return {
        center:
        {
            x: (minX + maxX) / 2,
            y: (minY + maxY) / 2
        },
        bounds:
        {
            left: minX,
            top: minY,
            right: maxX + 1,
            bottom: maxY + 1
        }
    };
}

function tintEntityComposite(source, tint = state.entityAppearance.tint)
{
    if (tint === "original") return source;
    const tintColor = tint === "magenta" ?
        PALETTE.magenta :
        tint === "yellow" ?
        PALETTE.yellow :
        PALETTE.cyan;
    const output = document.createElement("canvas");
    output.width = source.width;
    output.height = source.height;
    const context = output.getContext("2d",
    {
        willReadFrequently: true
    });
    context.drawImage(source, 0, 0);
    const image = context.getImageData(0, 0, output.width, output.height);
    const data = image.data;

    for (let index = 0; index < data.length; index += 4)
    {
        if (!data[index + 3]) continue;
        const luminance = (
            data[index] * 0.2126 +
            data[index + 1] * 0.7152 +
            data[index + 2] * 0.0722
        ) / 255;
        data[index] = tintColor[0] * luminance;
        data[index + 1] = tintColor[1] * luminance;
        data[index + 2] = tintColor[2] * luminance;
    }

    context.putImageData(image, 0, 0);
    return output;
}

function rebuildPortalAppearance()
{
    state.portalDisplayFrames = state.portalFrames.map(
        (frame) => frame ?
        tintEntityComposite(frame, state.portalAppearance.color) :
        null
    );
}

function rebuildEffectAppearance()
{
    state.projectileRotationCache.clear();
    state.projectileDisplayFrames = state.projectileFrames.map(
        (frame) => frame ? tintEntityComposite(frame, CAST_EFFECT_TINT) : null
    );
    for (const part of BODY_PARTS)
    {
        const partSource = state.partImages[part.id];
        if (partSource)
        {
            const attachment = buildAttachedConstruct(part, partSource);
            const attachmentMetrics = findAlphaContentMetrics(attachment);
            state.partContentCenters[part.id] = attachmentMetrics.center;
            state.partContentBounds[part.id] = attachmentMetrics.bounds;
            state.partDisplayImages[part.id] = tintEntityComposite(
                attachment,
                CAST_EFFECT_TINT
            );
            if (part.mirror)
            {
                const flipVertically = part.id === "hands";
                const leftSide = buildConstructSide(
                    partSource,
                    false,
                    flipVertically
                );
                const rightSide = buildConstructSide(
                    partSource,
                    true,
                    flipVertically
                );
                state.partDisplayLayers[part.id] = [
                {
                    image: tintEntityComposite(leftSide, CAST_EFFECT_TINT),
                    direction: -1,
                    bounds: findAlphaContentMetrics(leftSide).bounds
                },
                {
                    image: tintEntityComposite(rightSide, CAST_EFFECT_TINT),
                    direction: 1,
                    bounds: findAlphaContentMetrics(rightSide).bounds
                }];
            }
            else
            {
                state.partDisplayLayers[part.id] = [
                {
                    image: state.partDisplayImages[part.id],
                    direction: 0,
                    bounds: attachmentMetrics.bounds
                }];
            }
        }
        const fallback = state.projectileImages[part.id];
        if (fallback)
        {
            state.projectileDisplayImages[part.id] = tintEntityComposite(
                fallback,
                CAST_EFFECT_TINT
            );
        }
    }
    state.castingHandDisplayImage = state.castingHandImage ?
        tintEntityComposite(state.castingHandImage, CAST_EFFECT_TINT) :
        null;
}

function rebuildEntityComposite()
{
    const fallback = state.baseImage || createFallbackBase();
    const idleBases = ENTITY_IDLE_FRAME_FILES.map(
        (_file, frameIndex) => state.baseFrames.idle[frameIndex] || fallback
    );
    const talkBases = [
        idleBases[0],
        ...ENTITY_TALK_FRAME_FILES.map(
            (_file, frameIndex) => state.baseFrames.talk[frameIndex] || idleBases[0]
        )
    ];

    state.entity.compositeFrames.idle = idleBases.map(
        (baseFrame) => buildEntityComposite(baseFrame)
    );
    state.entity.compositeFrames.talk = talkBases.map(
        (baseFrame) => buildEntityComposite(baseFrame)
    );
    state.entity.composite = state.entity.compositeFrames.idle[0];
    state.entity.imageDirty = false;
}

function loadPartImages()
{
    state.baseImage = createFallbackBase();

    ENTITY_IDLE_FRAME_FILES.forEach((file, frameIndex) =>
    {
        const idleFrame = new Image();
        idleFrame.addEventListener("load", () =>
        {
            state.baseFrames.idle[frameIndex] = ditherTransparentImage(idleFrame);
            state.entity.imageDirty = true;
        });
        idleFrame.src = `assets/parts/${file}`;
    });

    ENTITY_TALK_FRAME_FILES.forEach((file, frameIndex) =>
    {
        const talkFrame = new Image();
        talkFrame.addEventListener("load", () =>
        {
            state.baseFrames.talk[frameIndex] = ditherTransparentImage(talkFrame);
            state.entity.imageDirty = true;
        });
        talkFrame.src = `assets/parts/${file}`;
    });

    BODY_PARTS.forEach((part) =>
    {
        state.partImages[part.id] = createFallbackPart(part);
        state.projectileImages[part.id] = createFallbackProjectile(part);
        const image = new Image();
        image.addEventListener("load", () =>
        {
            state.partImages[part.id] = ditherTransparentImage(image);
            state.entity.imageDirty = true;
            rebuildEffectAppearance();
        });
        image.src = `assets/parts/${part.file}`;

    });

    PROJECTILE_FRAME_FILES.forEach((file, frameIndex) =>
    {
        const projectileFrame = new Image();
        projectileFrame.addEventListener("load", () =>
        {
            state.projectileFrames[frameIndex] = ditherTransparentImage(projectileFrame);
            rebuildEffectAppearance();
        });
        projectileFrame.src = `assets/projectiles/${file}`;
    });

    PORTAL_FRAME_FILES.forEach((file, frameIndex) =>
    {
        const portalFrame = new Image();
        portalFrame.addEventListener("load", () =>
        {
            state.portalFrames[frameIndex] = portalFrame;
            rebuildPortalAppearance();
        });
        portalFrame.src = `assets/portal/${file}`;
    });

    const castingHand = new Image();
    castingHand.addEventListener("load", () =>
    {
        state.castingHandImage = ditherTransparentImage(castingHand);
        rebuildEffectAppearance();
    });
    castingHand.src = `assets/projectiles/${CASTING_HAND_FILE}`;

    rebuildEffectAppearance();
}

function fadeControls()
{
    ui.arrivalMessage.classList.add("faded");
    ui.controlsHint.classList.add("faded");
}

function toggleDitherMode()
{
    const diffusionEnabled = state.renderMode !== "diffusion";
    state.renderMode = diffusionEnabled ? "diffusion" : "pattern";
    ui.ditherToggle.textContent = diffusionEnabled ?
        "DITHER: CMYK DIFFUSION" :
        "DITHER: DOT PATTERN";
    ui.ditherToggle.setAttribute("aria-pressed", diffusionEnabled ? "true" : "false");
}

function setRenderDebugVisibility(visible)
{
    state.debugVisible = Boolean(visible);
    if (!state.debugVisible)
    {
        setDebugSpellPreview(false);
        setPortalPreview(false);
        cancelPartPlacement(true);
    }
    ui.debugPanel.classList.toggle("hidden", !state.debugVisible);
    ui.debugToggle.classList.toggle("hidden", !state.debugVisible);
    ui.debugPanel.hidden = !state.debugVisible;
    ui.debugToggle.hidden = !state.debugVisible;
    ui.debugToggle.setAttribute(
        "aria-expanded",
        state.debugVisible ? "true" : "false"
    );
}

function toggleRenderDebug()
{
    setRenderDebugVisibility(!state.debugVisible);
}

function isDebugShortcut(event)
{
    return (
        event.key.toLowerCase() === "d" &&
        event.shiftKey &&
        event.altKey &&
        (event.ctrlKey || event.metaKey)
    );
}

function dungeonControlKey(event)
{
    if(event.code === "Space" || event.key === " " || event.key === "Spacebar")
    {
        return " ";
    }
    return event.key.toLowerCase();
}

function updateEntityTint()
{
    state.entityAppearance.tint = ui.entityTint.value;
    state.entity.imageDirty = true;
    rebuildEffectAppearance();
}

function updateEntityBlend()
{
    state.entityAppearance.blend = ui.entityBlend.value;
}

function updateEntityOpacity()
{
    const opacity = Number(ui.entityOpacity.value);
    state.entityAppearance.opacity = opacity;
    ui.entityOpacityValue.textContent = `${Math.round(opacity * 100)}%`;
}

function updateShadowOpacity()
{
    const opacity = Number(ui.shadowOpacity.value);
    state.entityAppearance.shadowOpacity = opacity;
    ui.shadowOpacityValue.textContent = `${Math.round(opacity * 100)}%`;
}

function persistConstructSettings()
{
    try
    {
        window.localStorage.setItem(
            CONSTRUCT_STORAGE_KEY,
            JSON.stringify(
            {
                blend: state.constructAppearance.blend,
                opacity: state.constructAppearance.opacity,
                scales: state.constructAppearance.scales,
                offsets: state.partPlacement.offsets,
                separations: state.constructAppearance.separations
            })
        );
    }
    catch (_error)
    {
        // Construct editing still works when storage is unavailable.
    }
}

function persistPortalSettings()
{
    try
    {
        window.localStorage.setItem(
            PORTAL_STORAGE_KEY,
            JSON.stringify(
            {
                preview: state.portalAppearance.preview,
                color: state.portalAppearance.color,
                blend: state.portalAppearance.blend,
                opacity: state.portalAppearance.opacity
            })
        );
    }
    catch (_error)
    {
        // Portal editing still works when storage is unavailable.
    }
}

function initializeConstructControls()
{
    ui.constructBlend.value = state.constructAppearance.blend;
    ui.constructOpacity.value = String(state.constructAppearance.opacity);
    ui.constructOpacityValue.textContent = `${
    Math.round(state.constructAppearance.opacity * 100)
  }%`;
    ui.legSeparation.value = String(
        state.constructAppearance.separations.legs
    );
    ui.legSeparationValue.textContent = `${
    state.constructAppearance.separations.legs
  }PX`;
    ui.handSeparation.value = String(
        state.constructAppearance.separations.hands
    );
    ui.handSeparationValue.textContent = `${
    state.constructAppearance.separations.hands
  }PX`;
    syncPartScaleControl();
    syncPartOffsetControls();
    ui.partPlacementStatus.textContent = placementStatusFor(
        selectedPlacementPart()
    );
}

function initializePortalControls()
{
    ui.portalColor.value = state.portalAppearance.color;
    ui.portalBlend.value = state.portalAppearance.blend;
    ui.portalOpacity.value = String(state.portalAppearance.opacity);
    ui.portalOpacityValue.textContent = `${
    Math.round(state.portalAppearance.opacity * 100)
  }%`;
    setPortalPreview(state.portalAppearance.preview, false);
}

function setPortalPreview(enabled, persist = true)
{
    state.portalAppearance.preview = Boolean(enabled);
    ui.portalPreviewToggle.textContent = state.portalAppearance.preview ?
        "PORTAL PREVIEW: ON" :
        "PORTAL PREVIEW: OFF";
    ui.portalPreviewToggle.setAttribute(
        "aria-pressed",
        state.portalAppearance.preview ? "true" : "false"
    );
    if (persist) persistPortalSettings();
}

function togglePortalPreview()
{
    setPortalPreview(!state.portalAppearance.preview);
}

function updatePortalColor()
{
    state.portalAppearance.color = ui.portalColor.value;
    rebuildPortalAppearance();
    persistPortalSettings();
}

function updatePortalBlend()
{
    state.portalAppearance.blend = ui.portalBlend.value;
    persistPortalSettings();
}

function updatePortalOpacity()
{
    const opacity = Number(ui.portalOpacity.value);
    state.portalAppearance.opacity = opacity;
    ui.portalOpacityValue.textContent = `${Math.round(opacity * 100)}%`;
    persistPortalSettings();
}

function debugSettingsSnapshot()
{
    return {
        entity:
        {
            tint: state.entityAppearance.tint,
            blend: state.entityAppearance.blend,
            opacity: state.entityAppearance.opacity,
            shadowOpacity: state.entityAppearance.shadowOpacity
        },
        constructs:
        {
            blend: state.constructAppearance.blend,
            opacity: state.constructAppearance.opacity,
            scales: state.constructAppearance.scales,
            offsets: state.partPlacement.offsets,
            separations: state.constructAppearance.separations
        },
        walls:
        {
            verticalMortarWidth: state.wallAppearance.verticalMortarWidth,
            verticalCapture: state.wallAppearance.verticalCapture
        },
        projectiles:
        {
            targetYOffset: state.projectileAppearance.targetYOffset,
            trailInterval: state.projectileAppearance.trailInterval,
            rotationStepDegrees: state.projectileAppearance.rotationStepDegrees,
            fadeWait: state.projectileAppearance.fadeWait,
            trailFade: state.projectileAppearance.trailFade,
            blend: state.projectileAppearance.blend
        },
        portal:
        {
            preview: state.portalAppearance.preview,
            color: state.portalAppearance.color,
            blend: state.portalAppearance.blend,
            opacity: state.portalAppearance.opacity
        },
        renderMode: state.renderMode
    };
}

function fallbackCopyText(text)
{
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Clipboard copy was rejected");
}

async function copyCurrentDebugSettings()
{
    const json = JSON.stringify(debugSettingsSnapshot());
    try
    {
        window.localStorage.setItem(DEBUG_EXPORT_STORAGE_KEY, json);
        const storedJson = (
            window.localStorage.getItem(DEBUG_EXPORT_STORAGE_KEY) ||
            json
        );
        if (navigator.clipboard?.writeText)
        {
            try
            {
                await navigator.clipboard.writeText(storedJson);
            }
            catch (_clipboardError)
            {
                fallbackCopyText(storedJson);
            }
        }
        else
        {
            fallbackCopyText(storedJson);
        }
        ui.copyDebugStatus.textContent = "SETTINGS JSON COPIED";
    }
    catch (_error)
    {
        ui.copyDebugStatus.textContent = "COPY FAILED";
    }
}

function selectedPlacementPart()
{
    return BODY_PARTS.find(
        (part) => part.id === ui.partPlacementSelect.value
    ) || BODY_PARTS[0];
}

function placementStatusFor(part)
{
    const offset = state.partPlacement.offsets[part.id] ||
    {
        x: 0,
        y: 0
    };
    const signX = offset.x > 0 ? "+" : "";
    const signY = offset.y > 0 ? "+" : "";
    return `X ${signX}${offset.x} / Y ${signY}${offset.y}`;
}

function formatPartOffset(value)
{
    const sign = value > 0 ? "+" : value < 0 ? "−" : "";
    return `${sign}${Math.abs(value)}PX`;
}

function cancelPartPlacement(clearPreview = false)
{
    state.partPlacement.armed = false;
    if (clearPreview) state.partPlacement.previewId = null;
    ui.partPlacementButton.textContent = "PLACE CONSTRUCT";
    ui.partPlacementButton.setAttribute("aria-pressed", "false");
    ui.partPlacementStatus.textContent = placementStatusFor(
        selectedPlacementPart()
    );
}

function updatePartPlacementSelection()
{
    const part = selectedPlacementPart();
    state.partPlacement.previewId = part.id;
    cancelPartPlacement();
    syncPartScaleControl();
    syncPartOffsetControls();
}

function armPartPlacement()
{
    const part = selectedPlacementPart();
    state.partPlacement.armed = true;
    state.partPlacement.previewId = part.id;
    ui.partPlacementButton.textContent = "CLICK THE BEHOLDER";
    ui.partPlacementButton.setAttribute("aria-pressed", "true");
    ui.partPlacementStatus.textContent = `PLACING: ${part.label}`;
}

function syncPartScaleControl()
{
    const part = selectedPlacementPart();
    const scale = state.constructAppearance.scales[part.id] || 1;
    ui.partScale.value = String(scale);
    ui.partScaleValue.textContent = `${Math.round(scale * 100)}%`;
}

function updatePartScale()
{
    const part = selectedPlacementPart();
    const scale = Number(ui.partScale.value);
    state.constructAppearance.scales[part.id] = scale;
    state.partPlacement.previewId = part.id;
    ui.partScaleValue.textContent = `${Math.round(scale * 100)}%`;
    persistConstructSettings();
}

function syncPartOffsetControls()
{
    const part = selectedPlacementPart();
    const offset = state.partPlacement.offsets[part.id] ||
    {
        x: 0,
        y: 0
    };
    ui.partOffsetX.value = String(offset.x);
    ui.partOffsetY.value = String(offset.y);
    ui.partOffsetXValue.textContent = formatPartOffset(offset.x);
    ui.partOffsetYValue.textContent = formatPartOffset(offset.y);
}

function updatePartOffset()
{
    const part = selectedPlacementPart();
    const offset = {
        x: Number(ui.partOffsetX.value),
        y: Number(ui.partOffsetY.value)
    };
    state.partPlacement.offsets[part.id] = offset;
    state.partPlacement.previewId = part.id;
    ui.partOffsetXValue.textContent = formatPartOffset(offset.x);
    ui.partOffsetYValue.textContent = formatPartOffset(offset.y);
    ui.partPlacementStatus.textContent = placementStatusFor(part);
    persistConstructSettings();
}

function updateLegSeparation()
{
    const separation = Number(ui.legSeparation.value);
    state.constructAppearance.separations.legs = separation;
    state.partPlacement.previewId = "legs";
    ui.legSeparationValue.textContent = `${separation}PX`;
    persistConstructSettings();
}

function updateHandSeparation()
{
    const separation = Number(ui.handSeparation.value);
    state.constructAppearance.separations.hands = separation;
    state.partPlacement.previewId = "hands";
    ui.handSeparationValue.textContent = `${separation}PX`;
    persistConstructSettings();
}

function updateConstructBlend()
{
    state.constructAppearance.blend = ui.constructBlend.value;
    persistConstructSettings();
}

function updateConstructOpacity()
{
    const opacity = Number(ui.constructOpacity.value);
    state.constructAppearance.opacity = opacity;
    ui.constructOpacityValue.textContent = `${Math.round(opacity * 100)}%`;
    persistConstructSettings();
}

function handlePartPlacementClick(event)
{
    if (!state.debugVisible || !state.partPlacement.armed) return;
    const bounds = state.entity.baseScreenBounds;
    if (!bounds)
    {
        ui.partPlacementStatus.textContent = "BEHOLDER NOT VISIBLE";
        return;
    }
    const canvasBounds = canvas.getBoundingClientRect();
    const canvasX = (
        (event.clientX - canvasBounds.left) *
        RENDER_W / canvasBounds.width
    );
    const canvasY = (
        (event.clientY - canvasBounds.top) *
        RENDER_H / canvasBounds.height
    );
    if (
        canvasX < bounds.left ||
        canvasX > bounds.left + bounds.width ||
        canvasY < bounds.top ||
        canvasY > bounds.top + bounds.height
    )
    {
        ui.partPlacementStatus.textContent = "CLICK INSIDE BEHOLDER";
        return;
    }

    const part = selectedPlacementPart();
    const center = state.partContentCenters[part.id] ||
    {
        x: 128,
        y: 128
    };
    const localX = (canvasX - bounds.left) / bounds.width * 256;
    const localY = (canvasY - bounds.top) / bounds.height * 256;
    state.partPlacement.offsets[part.id] = {
        x: Math.round(localX - center.x),
        y: Math.round(localY - center.y)
    };
    state.partPlacement.armed = false;
    ui.partPlacementButton.textContent = "PLACE CONSTRUCT";
    ui.partPlacementButton.setAttribute("aria-pressed", "false");
    syncPartOffsetControls();
    ui.partPlacementStatus.textContent = placementStatusFor(part);
    persistConstructSettings();
    event.preventDefault();
    event.stopPropagation();
}

function updateWallLineWidth()
{
    const width = Number(ui.wallLineWidth.value);
    state.wallAppearance.verticalMortarWidth = width;
    ui.wallLineWidthValue.textContent = `${width}PX`;
}

function updateWallStability()
{
    const capture = Number(ui.wallStability.value);
    state.wallAppearance.verticalCapture = capture;
    ui.wallStabilityValue.textContent = `${Math.round(capture * 100)}%`;
}

function updateProjectileTargetY()
{
    const offset = Number(ui.projectileTargetY.value);
    state.projectileAppearance.targetYOffset = offset;
    const sign = offset < 0 ? "−" : offset > 0 ? "+" : "";
    ui.projectileTargetYValue.textContent = `${sign}${Math.abs(offset)}PX`;
}

function updateProjectileTrailGap()
{
    const interval = Number(ui.projectileTrailGap.value);
    state.projectileAppearance.trailInterval = interval;
    ui.projectileTrailGapValue.textContent = `${interval}MS`;
}

function updateProjectileRotationStep()
{
    const degrees = Number(ui.projectileRotationStep.value);
    state.projectileAppearance.rotationStepDegrees = degrees;
    const sign = degrees > 0 ? "+" : "";
    ui.projectileRotationStepValue.textContent = `${sign}${degrees} DEG`;
}

function updateProjectileFadeWait()
{
    const duration = Number(ui.projectileFadeWait.value);
    state.projectileAppearance.fadeWait = duration;
    ui.projectileFadeWaitValue.textContent = `${duration}MS`;
}

function updateProjectileTrailFade()
{
    const duration = Number(ui.projectileTrailFade.value);
    state.projectileAppearance.trailFade = duration;
    ui.projectileTrailFadeValue.textContent = `${duration}MS`;
}

function updateProjectileBlend()
{
    state.projectileAppearance.blend = ui.projectileBlend.value;
}

function setDebugSpellPreview(enabled)
{
    state.spellPreview.enabled = Boolean(enabled);
    state.spellPreview.nextCastAt = performance.now();
    ui.spellPreviewToggle.textContent = state.spellPreview.enabled ?
        "SPELL PREVIEW: ON" :
        "SPELL PREVIEW: OFF";
    ui.spellPreviewToggle.setAttribute(
        "aria-pressed",
        state.spellPreview.enabled ? "true" : "false"
    );
    if (state.spellPreview.enabled)
    {
        launchDebugCast(performance.now());
        return;
    }
    state.castingHand = null;
    if (state.worldProjectile?.preview) state.worldProjectile = null;
    state.projectileAfterimages = state.projectileAfterimages.filter(
        (sample) => !sample.preview
    );
}

function toggleDebugSpellPreview()
{
    setDebugSpellPreview(!state.spellPreview.enabled);
}

function updateDebugState()
{
    ui.debug.dataset.playerX = state.player.x.toFixed(2);
    ui.debug.dataset.playerY = state.player.y.toFixed(2);
    ui.debug.dataset.direction = state.player.dir.toFixed(3);
    ui.debug.dataset.playerHp = String(state.player.hp);
    ui.debug.dataset.parts = [...state.entity.granted].join(",") || "none";
    ui.debug.dataset.joined = state.entity.joined ? "true" : "false";
    ui.debug.dataset.dialogue = state.dialogue.open ? "open" : "closed";
    ui.debug.dataset.voice = state.voiceReady ? "ready" : "loading";
    ui.debug.dataset.canInteract = entityInFront() ? "true" : "false";
    ui.debug.dataset.dither = state.renderMode;
    ui.debug.dataset.entityTint = state.entityAppearance.tint;
    ui.debug.dataset.entityBlend = state.entityAppearance.blend;
    ui.debug.dataset.entityOpacity = state.entityAppearance.opacity.toFixed(2);
    ui.debug.dataset.shadowOpacity = state.entityAppearance.shadowOpacity.toFixed(2);
    ui.debug.dataset.wallLineWidth = String(state.wallAppearance.verticalMortarWidth);
    ui.debug.dataset.wallStability = state.wallAppearance.verticalCapture.toFixed(2);
    ui.debug.dataset.projectileTargetY = String(state.projectileAppearance.targetYOffset);
    ui.debug.dataset.projectileTrailGap = String(state.projectileAppearance.trailInterval);
    ui.debug.dataset.projectileRotationStep = String(
        state.projectileAppearance.rotationStepDegrees
    );
    ui.debug.dataset.projectileFadeWait = String(
        state.projectileAppearance.fadeWait
    );
    ui.debug.dataset.projectileTrailFade = String(state.projectileAppearance.trailFade);
    ui.debug.dataset.projectileBlend = state.projectileAppearance.blend;
    ui.debug.dataset.portalPreview = state.portalAppearance.preview ? "true" : "false";
    ui.debug.dataset.portalColor = state.portalAppearance.color;
    ui.debug.dataset.portalBlend = state.portalAppearance.blend;
    ui.debug.dataset.portalOpacity = state.portalAppearance.opacity.toFixed(2);
    ui.debug.dataset.spellPreview = state.spellPreview.enabled ? "true" : "false";
    ui.debug.dataset.partPlacement = state.partPlacement.previewId || "none";
    ui.debug.dataset.constructBlend = state.constructAppearance.blend;
    ui.debug.dataset.constructOpacity = state.constructAppearance.opacity.toFixed(2);
    ui.debug.dataset.constructLift = state.entity.constructLift.toFixed(2);
    ui.debug.dataset.constructLiftTarget = state.entity.constructLiftTarget.toFixed(2);
    ui.debug.dataset.constructScale = String(
        state.constructAppearance.scales[selectedPlacementPart().id] || 1
    );
    ui.debug.dataset.legSeparation = String(
        state.constructAppearance.separations.legs
    );
    ui.debug.dataset.handSeparation = String(
        state.constructAppearance.separations.hands
    );
    ui.debug.dataset.retaliation = state.retaliation.active ? "true" : "false";
    ui.debug.dataset.death = state.death.phase;
    ui.debug.dataset.journey = state.journey.phase;
}

function handleKey(event)
{
    const canvasInputActive = (
        document.activeElement === canvas ||
        ui.partMenu.contains(document.activeElement)
    );
    if(!canvasInputActive && !state.retaliation.active) return;
    const key = dungeonControlKey(event);
    if(dungeonLearningState?.locked)
    {
        if(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "enter", " "].includes(key))
        {
            event.preventDefault();
        }
        return;
    }
    if (isDebugShortcut(event))
    {
        event.preventDefault();
        if (!event.repeat) toggleRenderDebug();
        return;
    }
    const handled = [
        "w", "a", "s", "d",
        "arrowup", "arrowdown", "arrowleft", "arrowright",
        "enter", " "
    ].includes(key);
    if (!handled) return;
    event.preventDefault();
    if (event.repeat) return;

    const menuOpen = !ui.partMenu.classList.contains("hidden");
    if (menuOpen)
    {
        const finaleChoices = ui.partMenu.classList.contains(
            "finale-choice-menu"
        );
        if (!finaleChoices)
        {
            if (key === "w" || key === "arrowup")
            {
                moveSpellMenuFocus(0, -1);
                return;
            }
            if (key === "s" || key === "arrowdown")
            {
                moveSpellMenuFocus(0, 1);
                return;
            }
            if (key === "a" || key === "arrowleft")
            {
                moveSpellMenuFocus(-1, 0);
                return;
            }
            if (key === "d" || key === "arrowright")
            {
                moveSpellMenuFocus(1, 0);
                return;
            }
        }
        if (
            finaleChoices &&
            (key === "a" || key === "arrowleft")
        )
        {
            moveMenuFocus(-1);
            return;
        }
        if (
            finaleChoices &&
            (key === "d" || key === "arrowright")
        )
        {
            moveMenuFocus(1);
            return;
        }
    }

    if (key === "enter" || key === " ")
    {
        if (tryDeflectRetaliation()) return;
        interact();
    }
    else if (key === "w" || key === "arrowup")
    {
        requestMove(1);
    }
    else if (key === "s" || key === "arrowdown")
    {
        requestMove(-1);
    }
    else if (key === "a" || key === "arrowleft")
    {
        requestTurn(-1);
    }
    else if (key === "d" || key === "arrowright")
    {
        requestTurn(1);
    }
}

function renderHp()
{
    window.DungeonUI.health(ui.hpMeter, state.player.hp, PLAYER_MAX_HP);
}

//one loop through
//---------------------------------------->
function frame(now)
{
    window.DungeonAudio?.sync({ ambient: !document.hidden && document.hasFocus() && !state.speechPaused && !dungeonLearningState?.locked, speaking: state.dialogue.open && !state.dialogue.speechDone });
    updateMotion(now);
    updateCompanionMotion(now);
    updateWorldProjectile(now);
    updateRetaliation(now);
    updateDeathSequence(now);
    updateJourneySequence(now);
    updateTypewriter(now);
    updatePrompt();
    updateDebugState();
    renderWorld(now);
    state.lastFrame = now;
    requestAnimationFrame(frame);
}
//---------------------------------------->

ui.prompt.addEventListener("click", interact);
ui.action.addEventListener("click", advanceDialogue);
ui.dialogue.addEventListener("click", (event) =>
{
    if (
        !event.target.closest("button") &&
        ui.dialogue.classList.contains("ready")
    )
    {
        advanceDialogue();
    }
});
ui.partMenu.addEventListener("click", handlePartMenuClick);
ui.deathRetry.addEventListener("click", restartEncounter);
ui.deathExit.addEventListener("click", exitEncounter);
ui.debugToggle.addEventListener("click", toggleRenderDebug);
ui.entityTint.addEventListener("change", updateEntityTint);
ui.entityBlend.addEventListener("change", updateEntityBlend);
ui.entityOpacity.addEventListener("input", updateEntityOpacity);
ui.shadowOpacity.addEventListener("input", updateShadowOpacity);
ui.partPlacementSelect.addEventListener("change", updatePartPlacementSelection);
ui.partPlacementButton.addEventListener("click", armPartPlacement);
ui.partScale.addEventListener("input", updatePartScale);
ui.partOffsetX.addEventListener("input", updatePartOffset);
ui.partOffsetY.addEventListener("input", updatePartOffset);
ui.legSeparation.addEventListener("input", updateLegSeparation);
ui.handSeparation.addEventListener("input", updateHandSeparation);
ui.constructBlend.addEventListener("change", updateConstructBlend);
ui.constructOpacity.addEventListener("input", updateConstructOpacity);
ui.wallLineWidth.addEventListener("input", updateWallLineWidth);
ui.wallStability.addEventListener("input", updateWallStability);
ui.projectileTargetY.addEventListener("input", updateProjectileTargetY);
ui.projectileTrailGap.addEventListener("input", updateProjectileTrailGap);
ui.projectileRotationStep.addEventListener("input", updateProjectileRotationStep);
ui.projectileFadeWait.addEventListener("input", updateProjectileFadeWait);
ui.projectileTrailFade.addEventListener("input", updateProjectileTrailFade);
ui.projectileBlend.addEventListener("change", updateProjectileBlend);
ui.spellPreviewToggle.addEventListener("click", toggleDebugSpellPreview);
ui.ditherToggle.addEventListener("click", toggleDitherMode);
ui.portalPreviewToggle.addEventListener("click", togglePortalPreview);
ui.portalColor.addEventListener("change", updatePortalColor);
ui.portalBlend.addEventListener("change", updatePortalBlend);
ui.portalOpacity.addEventListener("input", updatePortalOpacity);
ui.copyDebugSettings.addEventListener("click", copyCurrentDebugSettings);
ui.debugPanel.addEventListener("keydown", (event) =>
{
    if (isDebugShortcut(event))
    {
        event.preventDefault();
        if (!event.repeat) toggleRenderDebug();
    }
    event.stopPropagation();
});
canvas.addEventListener("pointerdown", (event) =>
{
    canvas.focus({ preventScroll: true });
    ensureAudio();
    if(
        !dungeonLearningState?.locked &&
        event.isPrimary !== false &&
        (event.button === undefined || event.button === 0) &&
        tryDeflectRetaliation()
    ) event.preventDefault();
});
canvas.addEventListener("click", handlePartPlacementClick);
canvas.addEventListener("focus", () =>
{
    const status = document.getElementById("gameFocusStatus");
    if(status) status.textContent = "Dungeon focused. Keyboard controls are active.";
});
canvas.addEventListener("blur", () =>
{
    state.motion = null;
    state.cameraBob = 0;
});
window.addEventListener("keydown", handleKey);
for (const type of ["pointerdown", "keydown"])
{
    document.addEventListener(type, (event) =>
    {
        if (event.isTrusted !== false) resumeDungeonSpeech(true);
    }, { capture: true });
}
window.addEventListener("message", (event) =>
{
    if(event.source !== window.parent || event.origin !== window.location.origin) return;
    if(event.data?.type === "professorbenjamin:dungeon-travel-error") { showPortalError(event.data.message || "The next chamber is unavailable."); return; }
    if(event.data?.type === "professorbenjamin:blur")
    {
        state.motion = null;
        state.cameraBob = 0;
        pauseDungeonSpeech();
        return;
    }
    if(event.data?.type === FOCUS_MESSAGE)
    {
        resumeDungeonSpeech();
        canvas.focus({ preventScroll: true });
        return;
    }
    if(event.data?.type === DUNGEON_STATE_MESSAGE)
    {
        applyDungeonLearningState(event.data.state);
        return;
    }
    if(event.data?.type === THEME_MESSAGE) applyTheme(event.data.theme);
});
window.addEventListener("blur", () =>
{
    state.motion = null;
    state.cameraBob = 0;
    pauseDungeonSpeech();
});
window.addEventListener("pagehide", pauseDungeonSpeech);
window.addEventListener("focus", () => resumeDungeonSpeech());
document.addEventListener("visibilitychange", () =>
{
    if(document.hidden) pauseDungeonSpeech();
    else resumeDungeonSpeech();
});

/* START IT UP */
//---------------------------------------->
initializeConstructControls();
window.DungeonUI.cornerControls?.({ onExit: exitEncounter, onRestart: () => { if(!dungeonLearningState?.locked) restartEncounter(true); } });
window.DungeonUI.loadContext?.(applyDungeonLearningState).catch(() => {});
loadPortalSettings().catch(() => {});
initializePortalControls();
renderHp();
loadVoice();
loadPartImages();
setRenderDebugVisibility(state.debugVisible);
requestAnimationFrame(frame);
//---------------------------------------->
