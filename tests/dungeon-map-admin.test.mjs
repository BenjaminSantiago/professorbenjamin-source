import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

test('semester dungeon map persists positions and cross-campaign prerequisites', async () =>
{
    const [schema, migration, sequenceMigration, route, campaignsRoute, chamberRoute, adminPage, editor] = await Promise.all([
        fs.readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8'),
        fs.readFile(new URL('../prisma/migrations/20260830150000_dungeon_semester_map/migration.sql', import.meta.url), 'utf8'),
        fs.readFile(new URL('../prisma/migrations/20260830153000_seed_dungeon_sequence_dependencies/migration.sql', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/app/api/dungeon/map/route.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/app/api/dungeon/campaigns/route.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/app/api/dungeon/chambers/route.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/app/teacher/dungeon/page.jsx', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/components/admin/DungeonSemesterMap.jsx', import.meta.url), 'utf8'),
    ])

    assert.match(schema, /model DungeonChamberDependency/)
    assert.match(schema, /mapX\s+Int\s+@default\(64\)/)
    assert.match(schema, /@@id\(\[chamberId, prerequisiteId\]\)/)
    assert.match(migration, /CREATE TABLE "DungeonChamberDependency"/)
    assert.match(sequenceMigration, /INSERT OR IGNORE INTO "DungeonChamberDependency"/)
    assert.match(route, /admin__APIguard/)
    assert.match(route, /campaign: \{ offeringId: offering_id \}/)
    assert.match(route, /dungeon__MAPupdate/)
    assert.match(route, /dungeonChamberDependency\.createMany/)
    assert.match(campaignsRoute, /prerequisites: \{ select: \{ prerequisiteId: true \} \}/)
    assert.match(chamberRoute, /prerequisites\s+: previous_chamber/)
    assert.match(adminPage, /\/api\/dungeon\/map/)
    assert.match(adminPage, /semesterMap__NODES/)
    assert.match(editor, /draggable = "true"/)
    assert.match(editor, /Must complete first/)
    assert.match(editor, /prerequisiteIds/)
})

test('student state and page access use successful prerequisite completions', async () =>
{
    const [stateRoute, pageGate, responsePanel] = await Promise.all([
        fs.readFile(new URL('../src/app/api/dungeon/state/route.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/lib/getDungeonPageGate.js', import.meta.url), 'utf8'),
        fs.readFile(new URL('../src/components/DungeonResponsePanel.jsx', import.meta.url), 'utf8'),
    ])

    assert.match(stateRoute, /prerequisites:/)
    assert.match(stateRoute, /completedAt: true/)
    assert.match(stateRoute, /body\.action === 'complete'/)
    assert.match(pageGate, /has__DUNGEONstudentPageAccess/)
    assert.match(pageGate, /dungeon__UNLOCKstate/)
    assert.match(responsePanel, /blockedBy/)
    assert.match(responsePanel, /progressing ending/)
})
