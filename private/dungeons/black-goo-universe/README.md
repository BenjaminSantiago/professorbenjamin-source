# Black Gooey Universe

Playable initial draft in PREVIEW101 Fall 2026, intended for the developing DES3090 sequence. The two goo names are descriptive working labels; final character names and PNGs can be supplied later. No character art or sound-effect assets have been generated; dialogue uses the shared meSpeak synthesizer.

The hallway uses the Beholder renderer's brick walls, checker surfaces, perspective, and palette diffusion. W/S or Up/Down walk; A/D or Left/Right turn. Enter/Space interacts. Buttons provide the same controls. Keyboard input inside a terminal or dialog is left to that control.

Movement uses the first encounter's 250 ms bouncing walk and 190 ms turning sway, respecting reduced-motion preferences. Dialogue docks at the bottom of the screen and remains scrollable. Narration, Black Goo, and White Goo each retain distinct voice settings; terminal and button responses speak automatically. The first pointer or keyboard gesture enables audio, and closing a panel, leaving, hiding, or losing focus stops the current line.

## Current playable loop

1. Read the three inscription tablets: one in the main hall and one at each branch entrance. The notebook remembers them.
2. Enter the west room and approach **Black Goo**. Type `INSPECT BLACK_GOO`, `OPEN BLACK_GOO`, then `RELEASE BLACK_GOO`, exactly as discovered. `HELP` explains the grammar. Unknown input is treated as text; this parser cannot run JavaScript, shell commands, or network requests.
3. Enter the east room and approach **White Goo**. Visible buttons offer **Block**, **Calm**, and **Cast**. Block protects the next cast; Calm restores stability; three casts remove the goo's charge. The panel explains each result.
4. Use the exit at the north end after both goo creatures settle. When embedded for a student, completion posts the trusted parent campaign/chamber IDs to the existing dungeon-state endpoint. Failed saves offer retry. Admin/standalone previews do not write progress.

`src/world.js` owns puzzle rules, map, object coordinates, and provisional spells. `src/app.js` owns movement, dialogs, controls, and the parent bridge. `src/renderer.js` is a local adaptation of the Doorless/Beholder renderer, so this bundle makes no asset request to another protected dungeon. `src/assets.js` is the current PNG manifest. All art fields are `null` and have code-drawn or labeled fallbacks.

## PNG handoff

Use transparent PNGs with consistent canvas size and ground baseline within each character's states. A useful starting canvas is 256×256 or 512×512; the renderer preserves image aspect ratio and places its bottom on the floor. Files should live below this bundle's `assets/`. Give the intended frame order, milliseconds per frame, loop/once behavior, and the exact gameplay trigger when providing any sequence. Those animation details are deliberately pending your description.

| Character/object | Slots working now | Suggested local path | Additional states to describe later |
| --- | --- | --- | --- |
| Black Goo — exact-spell terminal encounter | `black.idle`, `black.resolved`; one PNG per slot | `assets/black-goo/idle.png`, `assets/black-goo/resolved.png` | Responding/listening, rejected spell, inspection, shell opening, releasing; frame counts and timing pending |
| White Goo — visible-action encounter | `white.idle`, `white.resolved`; one PNG per slot | `assets/white-goo/idle.png`, `assets/white-goo/resolved.png` | Telegraph/splash, blocked, hit by cast, calming, settled; frame counts and timing pending |
| Inscription tablets I–III | `inscription.idle`; one shared PNG | `assets/inscriptions/tablet.png` | Separate tablet faces or readable/unread states if desired |
| Exit | `exit.sealed`, `exit.open`; one PNG per slot | `assets/exit/sealed.png`, `assets/exit/open.png` | Opening sequence; frame count and timing pending |

There are **two encounter creatures and no other NPCs** in this initial draft. Black Goo and White Goo currently use drawn blob silhouettes. Tablet and exit placeholders are bordered labels. Supplying a PNG does not implicitly introduce a new ability or trigger; include how the image behaves.

The terminal, spell notebook, and combat controls currently use semantic HTML, text, and borders. A custom terminal frame, button skin, cursor, portraits, and cast/impact artwork may be supplied later, but are not required to play. The implemented manifest currently switches single images for idle/resolved and sealed/open. Creature animation state machines and sound effects are not implemented in this draft.

## Integration and checking

The parent bridge accepts only messages from the same-origin parent: `professorbenjamin:theme`, `professorbenjamin:focus`, and `professorbenjamin:dungeon-state`. Embedded play waits for a valid state; an unlocked current chamber or admin viewer enables play. Exit sends `professorbenjamin:dungeon-close` with `complete` only after completion is saved (or an admin preview finishes).

Serve through the existing protected dungeon route, which exposes the shared runtime, stylesheet, and meSpeak files under this bundle's authorized `shared/` alias. A standalone HTTP demo must provide the same alias and never writes class progress. Class-page/catalog registration lives outside this bundle. Run `node --test tests/black-goo-world.test.mjs tests/black-goo-runtime.test.mjs` from the repository root to check the rules, controls, camera motion, speech dispatch, and completion bridge; browser layout is not covered by these tests.
