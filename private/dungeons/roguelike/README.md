# Dungeon Expeditions

A repeatable, turn-based first-person dungeon. Each seed creates nine connected rooms, eight enemies, three relics, supplies, and stairs at the starting point. Recover every relic and return to the stairs to escape. Enemies act after a successful move, attack, spell, guard, or potion; turning and inspecting are free.

## Controls

- W/S or Up/Down: move forward/backward.
- A/D or Left/Right: rotate.
- 1, Space, or Enter: sword, two damage to an adjacent enemy ahead.
- 2: bolt, three damage along a clear line up to five tiles, costing two mana.
- 3: guard, absorbing two damage from each attack and recovering one mana.
- 4: healing potion, restoring up to six HP.
- E: inspect ahead. M: toggle the explored map.

Buttons expose every control for pointer and keyboard access. Start with 14 HP, six mana, and two potions. PROWLER, WARDEN, and HEXER are working names for a pursuer, a slower melee guardian, and a ranged enemy that telegraphs its spell.

The camera uses the first encounter's 250 ms bouncing walk and 190 ms turning sway. A gameplay action still commits exactly one turn; interpolating the camera never replays enemy turns, pickups, or combat. Additional actions wait until movement finishes. Reduced-motion preferences remove the bounce. Hiding or blurring the game settles the camera at its committed destination.

Dialogue panels dock at the bottom of the screen. Opening/help/result dialogue, action results, and inspections use the shared meSpeak engine. Narration and the PROWLER, WARDEN, and HEXER inspection voices have stable, distinct settings. Audio starts after a pointer or keyboard gesture and stops on dismissal, exit, blur, or hiding the page.

## Class integration

Bind an article to a chamber with `configurationJson.map` set to `roguelike`, and embed this bundle through the protected dungeon asset route. Class embeds and direct campaign-scoped URLs must successfully POST `action: start` to `/api/dungeon/play` before play begins. The server checks enrollment, publication, teacher activation, and class break rules. Teacher preview returns an untracked run; a locally served standalone page also runs as an untracked demo.

Finished student runs send their run ID, score, outcome, and turn/kill/relic counts to the same API. A failed save remains visible and can be retried before starting another run. Scores are provisional; the game never assigns extra-credit points or modifies grades. Leaving through the Exit button records an abandoned run.

The iframe receives the existing theme, focus, and dungeon-state messages. It sends dungeon-close when the player exits. Roguelike runs do not post story-chamber completion. Shared movement, dialogue CSS, and meSpeak are served through the protected route's bundle-local `shared/` alias; standalone HTTP demos must provide that alias too.

## Artwork

`src/art.js` contains optional PNG frame arrays. All artwork must live inside this bundle; sibling bundle URLs would break campaign asset authorization. The renderer uses labeled geometry until frames are supplied. Idle animation is supported, with a default 400 ms per frame. Suggested paths:

- `assets/enemies/chaser/idle-01.png`
- `assets/enemies/guard/idle-01.png`
- `assets/enemies/ranged/idle-01.png`
- `assets/items/relic.png`, `potion.png`, `mana.png`, and `exit.png`

Use transparent PNGs with consistent canvas dimensions across an animation. Attack, hurt, and defeat animation states are not yet connected; these can be added when the artwork and desired behavior are defined. The current ranged warning uses an exclamation mark, and damage briefly flashes the game border.

## Verification

Run `node --test tests/roguelike-world.test.mjs tests/roguelike-runtime.test.mjs` from the repository root. `RoguelikeWorld.create(seed)` produces a deterministic testable world. Runtime tests execute the shipped controller, world, shared motion helpers, and renderer with DOM/canvas doubles to verify activation, trusted parent messages, seeded starts, camera interpolation without duplicate turns, speech dispatch, and result-save retries; they do not verify browser layout. The renderer and licensed dialogue font are copied into this bundle, so it has no runtime dependency on Doorless assets.
