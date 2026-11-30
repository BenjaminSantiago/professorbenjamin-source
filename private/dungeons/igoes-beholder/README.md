# Igoe's Beholder

A barebones, single-encounter raycast dungeon.

Serve this directory from a local web server and open `index.html`. A local
server is recommended because meSpeak uses a worker and loads its voice file at
runtime.

From this folder:

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

Then open `http://127.0.0.1:4173/`.

## Controls

- `W` / Up Arrow: move forward
- `S` / Down Arrow: move backward
- `A` / Left Arrow: rotate left 90 degrees
- `D` / Right Arrow: rotate right 90 degrees
- Space or Enter: interact, complete text, or select the current action

Pressing Interact while a spoken line is still running reveals the complete
text and increases that active TTS playback to 1.4× speed. Dialogue actions
remain locked until the accelerated speech finishes.

The small `DITHER` button switches between restrained CMYK error diffusion
and the regular two-by-two dot pattern. It is a display setting, so the
gameplay inputs remain movement and interaction only.

The render lab is hidden by default. Toggle it with `Ctrl+Alt+Shift+D` on
Windows/Linux or `Command+Option+Shift+D` on macOS. Its visibility is preserved
in local storage; while visible, its `DEBUG` button can also hide it. The lab
provides live Beholder ink mapping, canvas blend mode, sprite opacity, shadow
opacity, per-part X/Y placement and scale, wall-joint controls, projectile
target Y, afterimage spacing and fade,
projectile blend mode, and dither controls. The current experimental starting
values are pink ink, normal blend, 75% sprite opacity, 22% shadow opacity,
two-pixel vertical mortar, 50% joint-stability capture, a -70px beam target,
70ms copy spacing, 420ms copy fade, screen projectile blending, and CMYK
diffusion.

Construct offsets and scale contribute to the Beholder's live composite
bounds. Parts that extend below the base frame smoothly translate the full
creature upward by the same amount, keeping the expanded construct on its
dialogue-safe baseline; shortening it smoothly translates him back down.
The shipped construct defaults are screen blend at 75% opacity, using scales
`0.25 / 0.25 / 0.35 / 0.25 / 0.4` and offsets `48,35 / -4,69 / -4,145 /
-6,204 / -9,158` for eye, nose, body, legs, and hands respectively. Leg and
hand separation defaults are `135` and `245`.
Leg/foot and hand/arm separation are per-side outward distances, adjustable
through `-500 / +500` at each slider's maximum.
Both rendered hand/arm layers are flipped vertically; the opposite side also
retains its horizontal mirror.

Cast travel always uses the animated projectile PNG frames. Each cast targets
the selected part's configured attachment point; on impact, the projectile is
replaced by the body-part PNG, which then translates with the full Beholder.
When constructs fade away, their bounds contract with the fade and the
Beholder eases back down to his original baseline.

## Encounter authoring

The three-part introduction is stored in `OPENING_LINES`, and dialogue for
every current transformation is stored in `BODY_PARTS`, near the top of
`src/app.js`. Each line is automatically typewritten and spoken.
The dialogue box reserves three lines by default, expands for longer text, and
uses compact padding.

Enter or Space opens the encounter modal. The encounter displays buttons for
all five constructs in a three-column, two-row card layout. WASD or any Arrow
key moves spatially through the selectable spells; Enter or Space releases the
selected spell. Attached constructs remain visible as disabled cyan buttons;
a missing or destroyed construct becomes selectable again. A selected part is
projected into the dungeon,
added to the Beholder as an independent layer, and followed by its spoken
response. Ready dialogue displays a `►` cursor and advances with Enter, Space,
or a click. The Beholder has a 48% chance to retaliate between nonfinal casts.
The finale choices use A/D or Left/Right, with Enter or Space confirming.

Accepting the Beholder displays a party update in the opening-message style
and turns the starting boundary wall behind the player into a black exit
texture-mapped with the four animated frames in `assets/portal`. The debug
panel can preview the closed exit before completing the encounter and adjust
its cyan/pink/yellow ink, native image blend mode, and opacity. Touching its
boundary immediately locks movement without placing the camera inside the
wall, displays
`YOUR JOURNEY OF INTERACTION BEGINS!`, fades to black, and makes Enter, Space,
or a click restart the encounter when the game is viewed directly. In a class
page, reaching this message saves the current chamber's completion timestamp;
after the ending fade, the game folds closed and the student may unfold it to
replay at any time.
The shipped portal defaults are pink ink, normal blend, and 62% opacity.
The projectile is a world-space raycast billboard rather than a screen overlay:
it scales with depth, arcs toward the Beholder, is hidden by intervening walls,
and receives the same selected dither treatment as the dungeon.
Between grants, the Beholder can object, fire a nonfatal projectile at the
viewport, and sometimes fade out one random held construct. The upper-left HP
meter begins with five hearts. The Beholder retaliates after 90% of nonfinal
construct hits. Each retaliation has one of two mutually exclusive outcomes:
a 30% chance the player remains unharmed while one random held construct is
dessimated, or a 70% chance the player loses one or two HP while all constructs
survive. Damaging hits are weighted 70% toward one HP and 30% toward two HP.
Reaching zero HP triggers the fatal ending. Pre-attack dialogue is chosen
randomly from the supplied retaliation lines without repeating the immediately
previous line.

During an ordinary retaliation, Enter, Space, or a tap/click in the final
300ms before impact deflects the same animated fireball back toward the
Beholder. A visible parry prompt marks that timing window. A
successful deflection cancels both damage and construct loss, then displays
`PARRY!` in the centered impact card while the projectile reverses. When it
reaches the Beholder, his regular spoken dialogue box says
`Okay! So you have some skill!` before spell selection resumes. Fatal
rejection attacks and ending sequences cannot be deflected.

`COPY DEBUG SETTINGS` writes a complete snapshot of the current entity,
construct, wall, projectile, portal, and dither settings to local storage and
copies the same compact JSON to the clipboard for hard-coding.
Debug visibility is not exported or persisted; every page load starts with the
debug panel hidden.

After every part has been granted, Igoe's Beholder presents join and reject
choices. Joining preserves the companion behavior. Rejecting triggers a large
fatal projectile, shake and fade. All combat and rejection deaths end on a
Retry / Exit dialog. Retry resets the encounter and keyboard focus; Exit asks
the parent page to fold the game closed without recording completion.

See `assets/parts/README.md` for the transparent illustration filenames and
alignment requirements.
