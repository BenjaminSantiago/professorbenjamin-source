# Doorless Dungeon

Playable encounter for the Latour discussion of delegated work, walls, doors, and the mechanical groom. Open `/class/DES3090/FALL2026/dungeon02__doorless_dungeon` as a teacher or an enrolled student. The page binds to the published `doorless-dungeon` campaign and `hallway` chamber in DES3090 Fall 2026. Shared runtime, speech, portal and Beholder images resolve through the site's protected dungeon route; a plain static server for this folder alone does not provide those aliases.

## Playing

You arrive with the same four-frame animated portal behind you. Trying to return through it shakes the screen, then shows “This is a one way portal.” The Beholder already follows you.

W/S or Up/Down walk; A/D or Left/Right turn. Holding a walk key continues moving. Space/Enter talks to a nearby character or uses the selected item. Tab switches inventory; 1 chooses bombs and 2 chooses wood. The inventory text buttons sit along the bottom, without an equipped-item symbol. Click a label to select it, then click the selected label to use it. On touch screens, these buttons sit above the movement controls.

P or a click on the P / PARTY area opens a centered party modal showing the Beholder and currently recruited companions: Brator, the Carpenter; Clorvus, the Cartographer; and Slevesk, the Wanderer. The Vampire Mason is excluded. P, Escape, or Close returns to play. Each portrait uses the same artwork and tint as in the dungeon. The game pauses while viewing the party. Titles and captions have background only behind their text.

Every bomb and wood pickup contains 1, 3, or 5 items. The main hallway ends with five bombs and five wood. Ordinary hidden rooms contain a three-bomb pile and one wood. One randomly selected companion room has six piles: 1, 3, and 5 of each item, totaling nine bombs and nine wood. Room pickups fill the central cells first without overlapping the resident or Vampire Mason reveal spot.

Bombs burn for four seconds, open nearby sealed side passages, and cost one HP if you remain on their tile. They cannot harm the Vampire Mason, but nearby explosions knock him back up to three clear tiles and stun him for two seconds, even if movement is blocked. Walls, doors, active construction, and party members stop the push. Bombs also break his new brick walls and interrupt construction. Move clear after dropping one.

Brator, the Carpenter says, “I'll teach you how to make doors.” Joining shows a separate status: “Wood can now make doors!” The newest recruit or rescued companion stands closest behind the player; older members follow farther back. Rooms change each run. The Vampire Mason appears behind whichever character you recruit third, so the first two recruits are safe.

With the door-maker recruited, select wood, face an empty open floor tile, and use the item. A threshold costs one wood. It starts closed; Space or Enter opens it for you and your party. The five `door__01__00.png` through `door__01__04.png` frames open at 100 ms per frame and reverse to close, holding the end state. Toggling mid-animation reverses from the current frame. The Vampire Mason initially needs four attacks to break it and can choose a faster route around it.

Thresholds are shown as outlines on the minimap. Every door, including the final exit, can use your last wood. At zero wood the message is “Not enough wood.”

A bomb beside an open or closed door destroys it and leaves one wood to collect. Facing a door, select bombs and click the selected bomb text button to drop one; Space/Enter still operates the door. Destroyed doors play the four boom frames at full doorway size. Wood from a blasted magic exit falls on the accessible hall side of the restored field.

The Vampire Mason keeps his 2.2-second opening pause, then moves at 1.4 seconds per tile in the first room and 900 ms per tile outside it. He gets faster every minute and after captures, with a status message. He pursues you or tries to intercept your direction of travel: when well positioned ahead, he goes to a narrow corridor, builds a brick wall, then resumes pursuit. Walls take 1.5 seconds each (75% of a player-built door), appear in solid brick rows, and can be bombed open. He never destroys or tunnels through walls. Door attacks still accelerate from 1.2 seconds to 0.4 seconds, with two damage per attack after 45 seconds.

He can teleport up to three tiles from the start of pursuit, after the initial pause, with a 450 ms windup, 500 ms recovery, and an 18-second cooldown after arrival. An interior wall can be jumped over without removing it; the landing must be free of walls, doors, active construction, and the party. A bomb cancels the jump and starts a fresh cooldown.

A capture chooses a random current companion, with an equal chance for each member including the Beholder, and carries them toward the entrance, preferring a narrow side passage. He builds one brick wall on either side of the captive, taking 1.5 seconds per wall, then resumes pursuit with another speed boost. Bomb a wall to rescue the companion; a rescue before building finishes cancels the remaining work. If no suitable enclosure exists, he uses an open relocation spot. Displaced companions say, “How did I get here? Let's leave quickly!” Losing Brator removes building and shows “You forgot how to make doors.” Losing Clorvus removes the full map and item/Vampire Mason tracking, showing “You forgot the map layout.” Explored floor tiles remain known. Rescue companions by talking to them again to restore their abilities. With no companions, being caught ends the run.

Once all three characters and the Beholder are with you, blast the marked end wall and build a door through the revealed force field. This costs one wood. An incomplete party receives “A force prevents me from making a door here.” The wall uses `breakableWALL.png` with solid brick-colored backing and artwork tinted to the wall-line accent. The force field uses the four `portal__02` frames at 180 ms, with the arrival portal's solid backing and tint. Opening the animated door magically reveals a wider hallway directly behind it. Walk through to step into that hallway, fade out, and see “You escaped the doorless dungeon!” over the covered screen. The full message and PLAY AGAIN / EXIT buttons appear immediately, without a cursor, while the narrator reads it aloud. Student progress is saved through the existing class completion endpoint; a failed save offers a retry. Teacher and standalone previews do not record student completion.

Restart resets the run and randomizes side passages. Reopening an existing embedded game alone does not reset it.

## Presentation and audio

Walking and turning use shared first-encounter timing, easing and bounce. Bomb impacts use its exact 420 ms stepped shake on the game frame. Reduced-motion settings suppress bounce, idle drift and impact shaking.

Dialogue and passing calls appear at the bottom. Hidden-character calls sit above the lower controls with the shared 8 px gap. Opening any entrance into that character's room stops their pending or playing wall call and prevents further muffled calls from the room. Speaker names sit above the speech box, which reserves three lines and grows when it needs a fourth. Enter reveals the rest of the current message; Space speeds up speech. Centered status messages have no cursor or Continue button and allow movement. The initial controls are four separate statuses under a title; pickups stack in the same queue. Every dialogue line is sent through shared meSpeak text-to-speech; the door-maker, other two characters, Beholder, Vampire Mason and narrator each have a distinct voice profile. Playback waits for a real click or keypress. Silent or unavailable audio never blocks advancing a message.

The Beholder uses the original idle/talk art, continuous horizontal/vertical float, frame lift, magenta luminance tint, 75% opacity, and the first episode's bitmap shadow at 22% opacity. The same transparency applies in the party view. Talk animation follows actual speech playback. The arrival portal uses the original frames at 180 ms and honors the stored first-encounter portal color. Other sprites render at full opacity with normal compositing.

The four supplied recordings are connected as defaults: `vampire-mason-reveal.mp3` for the first reveal, `wall-room-open.mp3` for room openings, `party-member-join.mp3` for every recruit, and `item-pickup.mp3` for wood/bombs. They play once, in full, without pausing movement. The reveal replaces its generated stinger. Compact 32 kHz mono MP3s and preserved originals live in [`../shared/audio/`](../shared/audio/README.md); Sound Lab uploads and generated-sound choices still override these defaults.

The door-maker uses the Guy 01 head, torso, and legs, sized independently and joined at the neck and waist. He shares the Beholder's magenta luminance tint (the second accent in other themes) at full opacity. Face 01 is the resting face; faces 01 and 02 alternate every 180 ms during his speech. The same assembled character follows the party after recruitment. Part positions and sizes are authored in `characters[0].parts` in `src/scene.js`.

The map-maker uses Guy 02 in cyan (the first accent in other themes), with two widely spaced arms; `flipX` mirrors the second arm. His pants draw over the torso. All companions' parts drift independently by less than two source pixels and rotate by less than one degree. Arms pivot at the shoulders. This subtle wiggle continues in the dungeon, during dialogue, and in the party view. Reduced-motion preferences disable the wiggle while retaining talking faces. `parts.wiggle` controls the amplitudes and phase; `padding` keeps moving parts inside their canvas.

Guy 03 uses the third theme accent (yellow in CMYK), with face, torso, legs, and a separate hair layer. The pants draw over the torso. The hair is RGB-inverted, tinted with the same character color, and drawn over the head; source transparency is preserved. Both faces alternate during speech, and every part has the same subtle independent wiggle as the other companions.

The Vampire Mason uses the supplied head, torso, legs, cape, hand, and arm-ball parts. Face and hands use the second accent (pink in CMYK); torso and legs use the first (cyan); eight third-accent yellow balls form each upward-curving arm. Balls grow from 50 to 64 source pixels toward the hands. A sine wave bends each joint relative to its parent, with a 95 ms delay per segment and a 2.2-second cycle. Segment spacing stays fixed, shoulders follow the torso, and mirrored hands follow the last segment's position and angle. The pink cape cycles its three frames every 240 ms. Head frames alternate during Vampire Mason speech. Reduced motion disables the arm wave and idle wiggle.

Bomb sprites use the third theme accent (yellow in CMYK). Ground pickups use one, three, or five copies of the first bomb frame, matching their quantities. Multiple bombs overlap into a clump. A newly dropped bomb appears on the floor after its 700 ms drop animation finishes; bombs already on the floor remain visible throughout another drop.

Wood pickups use `assets/items/wood__01.png` in the third theme accent, including hidden rooms, side passages, and wood recovered from blasted doors. Quantities remain 1, 3, or 5. The Vampire Mason's departure and arrival each play `assets/effects/teleport__01.png` through `teleport__04.png` once at 100 ms per frame, in the second accent and at full opacity. Portal 02's four frames also live in `assets/effects/`.

The lower-right progress label is one continuous line: dungeon, doors opened, and chamber. It scales to the game width and stays clear of the inventory and touch controls.

Explosions play `assets/effects/boom__01.png` through `boom__04.png` once in order, 150 ms per frame. Each frame gets its own random rotation around its center, held until the next frame; the full explosion lasts 600 ms.

Dialogue, the map, the party modal, background tabs, loss of focus and locked chambers pause bomb fuses and Vampire Mason progression. Status messages do not. M, Map, and Escape can all close the map regardless of how it was opened. Map locations use the second accent (pink in CMYK), with gaps matching the shared 3 px stroke. Characters use the first accent (cyan); the Vampire Mason is a diamond. Items use the third accent (yellow): small circles for bombs and small squares for wood, both smaller than characters. Legend colors match, and an open map repaints when the theme changes. Clorvus must be in the party to reveal the full map and track items and the Vampire Mason.

Success and failure share the same centered end screen: full text and PLAY AGAIN / EXIT appear together, with no cursor or typing animation, while narration plays. Attempting to make the final door with an incomplete party says only “A force prevents me from making a door here.” Finishing that door adds no extra status message.

Do not change opacity to communicate game or UI state. The Beholder's fixed first-episode transparency is the exception to full-strength sprites. Lost hearts disappear. The map and party view place an opaque-pixel dither over the visible game world; no translucent darkening layer is used. Conversations have a completely clear backdrop. Death and ending transitions progressively cover whole pixels over 950 ms. Visual floating and portal animation continue while an in-focus dialogue is open. Door opening/closing uses the paused game clock.

## Authoring

- `src/scene.js`: map, roster, explicit skills, dialogue, supplies, bomb settings, arrival portal and exit.
- `src/world.js`: collision, pickups, independent bomb fuses, openings, recruitment, capture, threshold barriers and bomb salvage and exit requirements. Independent of browser rendering.
- `src/app.js`: controls, bottom dialogue, HUD, shared speech/movement and class bridge.
- `src/renderer.js`: original 760 by 480 raycasting, checker floor/ceiling and diffusion; Beholder and Vampire Mason composition, backed portal/wall textures, and animated wooden thresholds.
- `src/companions.js`: party animation and minimap.
- `shared/audio.js`: shared sound effects and saved teacher Sound Lab settings. Speech comes from `shared/runtime.js`.

The supplied `assets/items/bomb__01.png` and `bomb__02.png` alternate every 180 ms while dropping and burning. Set a relative `image` path or provide `bomb.litFrames` / `bomb.explosionFrames`. `monster.teleportFrames` and `teleportFrameMs` select the supplied teleport sequence. Paths cannot escape the bundle. Shared images are explicit route aliases to the original first-encounter files, under the current bundle's access checks.

The renderer and effects derive from `../igoes-beholder/src/app.js`. Font attribution is in `assets/fonts/FONT-LICENSE.md`; meSpeak retains its original distribution notices. The parent bridge accepts only same-origin messages from `window.parent`.

Further notes and validation are in `docs/DUNGEON_DOORLESS_UPDATE.md` at the repository root.
