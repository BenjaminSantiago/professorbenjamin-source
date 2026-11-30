"use strict";

// Add local PNG paths to idle arrays when artwork is ready. Empty arrays use
// labeled geometry. Multiple idle frames animate at idleFrameMs intervals.
window.ROGUELIKE_ART = {
    idleFrameMs: 400,
    enemies: {
        chaser: { idle: [] }, // assets/enemies/chaser/idle-01.png
        guard: { idle: [] }, // assets/enemies/guard/idle-01.png
        ranged: { idle: [] } // assets/enemies/ranged/idle-01.png
    },
    items: {
        relic: { idle: [] }, // assets/items/relic.png
        potion: { idle: [] }, // assets/items/potion.png
        mana: { idle: [] }, // assets/items/mana.png
        exit: { idle: [] } // assets/items/exit.png
    }
};
