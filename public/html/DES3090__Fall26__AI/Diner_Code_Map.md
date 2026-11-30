# How the diner game code works

Open `Diner_Story.html` in a browser and in your editor. Keep the `assets/` folder beside it. Click **Clock in**, then **Call Emo Boy to counter**. They leave the back table and approach the counter. Click **Write the ticket**, then use **Kitchen →** in the lower-right corner to turn around. Service actions cost one turn; looking around is free.

## The big sections

| Find in the HTML | What happens there |
| --- | --- |
| `<!-- CSS -->` | Positions the controls over the art. `#tools` holds Sound and Pause, `#turn` stays in the lower-right corner, and `#controls` holds dialogue, order details, and the actions for the current move. |
| `<!-- BOD -->` | Contains one game scene. The canvas named `game` draws the diner. Ordinary HTML buttons sit over the canvas and receive clicks. |
| `//vars` | Defines the game modes, the direction you’re facing, the patrons, and the burger names. This is also where `canvas` and the drawing context `c` come from. |
| `/* BUTTONS AND TICKETS */` | `name_tag()` gives a patron a label and, when needed, a clickable area. `button()` creates an action. `say()` displays a line of dialogue. `refresh()` clears the previous actions and asks the current scene what belongs on screen. |
| `/* SPRITES AND ROOMS */` | `fit_room()` fits the 1920 × 1080 canvas to the window. `draw_room()` layers seated patrons behind tables and walking patrons in front. `actor_pose()` positions and scales movement. Departures travel through the animated door. |
| `/* SOUND */` | Defines the sounds. Search for `play_AUDIO('Cue_OK', 'bell')` in the gameplay section to see exactly when the chef rings the bell. |
| `/* THE MORNING SHIFT */` or `/* THE COUNTER RUSH */` | Contains the rules for that version. Start here to change what a patron orders, what the chef does, or how a shift ends. |
| `take_turn()` | Advances the turn counter, cooking, patience, and—in Arcade—arrivals. Service action handlers call it once. |
| `/* START AND INPUT */` | Loads the pictures from `assets/`, handles resizing and pause, and starts `loop()`. `update(dt)` animates movement and the fight meter; it never drains patience or cooks food. |
| `const media` / `const image_files` | Maps image/audio names to files and lists the PNGs loaded at startup. There are no embedded media streams. |

## Follow one click

In Story, find `function approach()`. Clicking **Call Emo Boy to counter** runs this function. It changes `ticket.phase` from `'seated'` to `'talk'`, starts `approach_actor(ticket.actor)`, plays the patron’s voice, and calls `take_turn()`. The turn advances immediately; the walking animation is cosmetic.

Now `show_game()` reaches these two lines.

```js
say(guest.request);
button('Write the ticket', write_ticket);
```

The first line puts the order on screen. The second creates a button and assigns `write_ticket` as its click handler. Clicking it changes the phase to `'written'` and spends one turn. Clicking **Kitchen →** changes `facing` to `'kitchen'` for free. **Give ticket to chef** spends one turn and starts a two-turn cook; the next two service actions complete it.

## What changes between versions

**Story** keeps one ticket. **Bring water** or **Wait 1 turn** advances the grill. Patience starts at 18 turns for the tutorial and 16 for later patrons. To change an order or a dispute, edit the patron’s entry in `const shift`.

**Arcade** keeps a ticket in each occupied seat. Click patrons to call them over, take orders, and serve. Kitchen tickets show only food; click the food artwork to pick it up. Serving compares the carried item with the clicked patron’s request, even if the item came from another ticket. Labels show patience in turns. Every service action advances all waiting patrons and the shared grill. `seat_patron()` controls patience, `arrival_gap()` controls arrivals in turns, and `chef_error_chance()` increases errors with service mistakes and pending orders.

Both modes keep the timing-meter fight. Opening or backing out of Fight is free. The meter can run as long as needed; completing a throw spends exactly one turn. In Arcade, other orders remain frozen during the meter and advance once when the throw resolves.

To move a person and their clickable label together, follow `actor_pose()` and `position_actor_tag()`. Both use the room coordinates calculated by `fit_room()`. `update_room()` moves existing labels with the sprites; it does not rebuild buttons while the mouse is pressed.
