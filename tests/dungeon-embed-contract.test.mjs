import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

test('page bridge and private encounter share the dungeon progression message contract', async () =>
{
    const [bridge, panel, encounter, stateRoute, schema, html] = await Promise.all([
        fs.readFile(new URL('../src/components/ThemeEmbeds.jsx', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/components/DungeonResponsePanel.jsx', import.meta.url), 'utf8'),
        fs.readFile(new URL('../private/dungeons/igoes-beholder/src/app.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/app/api/dungeon/state/route.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8'),
        fs.readFile(new URL('../private/dungeons/igoes-beholder/index.html', import.meta.url), 'utf8'),
    ])

    assert.match(bridge, /professorbenjamin:dungeon-state/)
    assert.match(bridge, /latest_dungeon_state/)
    assert.match(panel, /currentChamberId/)
    assert.match(panel, /setTitle\(state\.campaign\?\.name \|\| next_chamber\?\.title \|\| 'Dungeon'\)/)
    assert.doesNotMatch(panel, /DUNGEON_PANEL_TITLE|Beholder of Igoe/)
    assert.doesNotMatch(panel, />Chamber Gate</)
    assert.match(encounter, /DUNGEON_STATE_MESSAGE/)
    assert.match(encounter, /applyDungeonLearningState/)
    assert.match(encounter, /dungeonLearningState\?\.locked/)
    assert.match(schema, /completedAt DateTime\?/)
    assert.match(stateRoute, /body\.action === 'complete'/)
    assert.match(stateRoute, /completedAt: completed_at/)
    assert.match(encounter, /YOUR JOURNEY OF INTERACTION BEGINS!/)
    assert.match(encounter, /completeCurrentDungeon\(\)/)
    assert.match(encounter, /action: "complete"/)
    assert.match(encounter, /requestDungeonClose\("complete"\)/)
    assert.match(bridge, /professorbenjamin:dungeon-close/)
    assert.match(bridge, /professorbenjamin:dungeon-refresh/)
    assert.match(panel, /CURRENT DUNGEON COMPLETED · REPLAY AVAILABLE/)
    assert.match(html, /id="deathRetry"/)
    assert.match(html, /id="deathExit"/)
    assert.match(encounter, /requestDungeonClose\("exit"\)/)
})

test('private encounter keeps authored rendering, parry, dialogue, and speech contracts', async () =>
{
    const [route, html, styles, encounter, seed] = await Promise.all([
        fs.readFile(new URL('../src/app/api/dungeon/assets/[...asset]/route.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../private/dungeons/igoes-beholder/index.html', import.meta.url), 'utf8'),
        fs.readFile(new URL('../private/dungeons/igoes-beholder/style.css', import.meta.url), 'utf8'),
        fs.readFile(new URL('../private/dungeons/igoes-beholder/src/app.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../scripts/seed-preview-dungeon.mjs', import.meta.url), 'utf8'),
    ])

    assert.match(route, /media-src 'self' blob: data:/)
    assert.match(route, /worker-src 'self' blob:/)
    assert.match(styles, /\.dialogue-text::after\s*\{[^}]*position: absolute/s)
    assert.match(html, /id="projectileTargetY"[^>]*value="-70"/)
    assert.match(html, /id="projectileTrailGap"[^>]*value="70"/)
    assert.match(html, /id="projectileTrailFade"[^>]*value="420"/)
    assert.match(html, /option value="screen" selected>SCREEN/)
    assert.match(encounter, /const DEFLECT_WINDOW_MS\s+= 300;/)
    assert.match(encounter, /PARRY NOW · SPACE \/ ENTER \/ TAP/)
    assert.match(encounter, /canvas\.addEventListener\("pointerdown"[\s\S]*tryDeflectRetaliation\(\)/)
    assert.doesNotMatch(styles, /#view:focus-visible/)
    assert.match(encounter, /event\.code === "Space" \|\| event\.key === " " \|\| event\.key === "Spacebar"/)
    assert.match(encounter, /const key = dungeonControlKey\(event\);/)
    assert.match(encounter, /const handled = \[[\s\S]*"enter", " "[\s\S]*if \(!handled\) return;\s*event\.preventDefault\(\);/)
    assert.match(encounter, /blend\s+: "screen"/)
    assert.match(encounter, /computer could see in 2004/)
    assert.doesNotMatch(encounter, /computer could see in 1992/)
    assert.match(encounter, /\.replace\(\/\\b2004\\b\/g, "two thousand and four"\)/)
    assert.doesNotMatch(encounter, /Zounds|Zownds/)
    assert.match(encounter, /line\s+: "Curses!/)
    assert.match(encounter, /const REJECTION_LINE = "Interaction is your life, and shall be your death!";/)
    assert.doesNotMatch(encounter, /Interaction is shall be your life/)
    assert.match(seed, /prompt: null,[\s\S]*responseRequired: false/)
    assert.match(seed, /P420666/)
})
