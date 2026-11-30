import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

const migration = name => fs.readFileSync(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), 'utf8')
const schema = [
    '20260823090000_dungeon_learning_mode',
    '20260829183010_dungeon_chamber_completion',
    '20260830150000_dungeon_semester_map',
].map(migration)
const move = migration('20261005000000_move_doorless_to_des3090')

for(const scenario of ['existing-preview', 'new-registration', 'existing-destination', 'missing-class']) {
    test(`Doorless class migration: ${scenario}, publication, preserved records and safe rerun`, () => {
        const result = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', `
import copy
import json
import sqlite3
import sys

scripts = json.load(sys.stdin)
scenario = scripts['scenario']
db = sqlite3.connect(':memory:')
db.row_factory = sqlite3.Row
db.execute('PRAGMA foreign_keys = ON')
db.executescript('''
CREATE TABLE "Student" ("id" INTEGER PRIMARY KEY);
CREATE TABLE "Class" ("id" INTEGER PRIMARY KEY, "course_num" TEXT NOT NULL);
CREATE TABLE "Semester" ("id" INTEGER PRIMARY KEY, "season" TEXT NOT NULL, "year" INTEGER NOT NULL);
CREATE TABLE "ClassOffering" (
    "id" INTEGER PRIMARY KEY,
    "classId" INTEGER NOT NULL REFERENCES "Class"("id"),
    "semesterId" INTEGER NOT NULL REFERENCES "Semester"("id")
);
INSERT INTO "Student" VALUES (1), (2);
INSERT INTO "Class" VALUES (1, 'DES3090'), (2, 'PREVIEW101'), (3, 'OTHER100');
INSERT INTO "Semester" VALUES (1, ' Fall ', 2026), (2, 'Fall', 2025), (3, 'Spring', 2026);
INSERT INTO "ClassOffering" VALUES (1, 1, 1), (2, 2, 1), (3, 3, 1), (4, 2, 2), (5, 1, 3);
''')
for script in scripts['schema']:
    db.executescript(script)

def campaign(id, offering, slug):
    db.execute('''INSERT INTO "DungeonCampaign"
        ("id", "offeringId", "slug", "name", "freePlayEnabled", "classSessionActive", "updatedAt")
        VALUES (?, ?, ?, 'Existing campaign', 1, 1, '2026-09-01T12:00:00Z')''', (id, offering, slug))

def chamber(id, campaign_id, slug):
    db.execute('''INSERT INTO "DungeonChamber"
        ("id", "campaignId", "slug", "title", "articleSlug", "prompt", "configurationJson", "updatedAt")
        VALUES (?, ?, ?, 'Existing chamber', 'old-article', 'Custom prompt',
                '{"map":"doorless-dungeon","custom":true}', '2026-09-01T12:00:00Z')''', (id, campaign_id, slug))

campaign(10, 2, 'doorless-dungeon')
campaign(11, 2, 'igoes-beholder')
campaign(12, 1, 'igoes-beholder')
campaign(13, 3, 'doorless-dungeon')
campaign(14, 4, 'doorless-dungeon')
campaign(15, 5, 'doorless-dungeon')
for row in [(10, 10, 'hallway'), (11, 10, 'annex'), (12, 11, 'entrance'),
            (13, 12, 'entrance'), (14, 13, 'hallway'), (15, 14, 'hallway'), (16, 15, 'hallway')]:
    chamber(*row)
db.execute('''INSERT INTO "DungeonResponse"
    ("id", "chamberId", "studentId", "body", "completedAt", "updatedAt")
    VALUES (1, 10, 1, 'Historical response', '2026-09-07T23:09:00Z', '2026-09-07T23:09:00Z')''')
db.execute('INSERT INTO "DungeonChamberDependency" ("chamberId", "prerequisiteId") VALUES (11, 10)')
db.execute('''INSERT INTO "DungeonPlayer" ("campaignId", "studentId", "experience", "stateJson", "updatedAt")
    VALUES (10, 1, 42, '{"custom":"progress"}', '2026-09-07T23:09:00Z')''')
db.execute('INSERT INTO "DungeonRun" ("campaignId", "studentId", "score") VALUES (10, 1, 123)')
db.execute('''INSERT INTO "DungeonGameEntity" ("campaignId", "kind", "slug", "name", "updatedAt")
    VALUES (10, 'npc', 'custom', 'Custom NPC', '2026-09-07T23:09:00Z')''')

if scenario == 'new-registration':
    db.execute('DELETE FROM "DungeonCampaign" WHERE "id" = 10')
elif scenario == 'existing-destination':
    campaign(20, 1, 'doorless-dungeon')
    chamber(20, 20, 'hallway')
elif scenario == 'missing-class':
    db.execute('DELETE FROM "ClassOffering" WHERE "id" = 1')

tables = [row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")]
def snapshot():
    return {table: [dict(row) for row in db.execute('SELECT * FROM "' + table + '" ORDER BY rowid')] for table in tables}

before = snapshot()
db.executescript(scripts['move'])
after = snapshot()
if scenario == 'new-registration':
    registered = db.execute('SELECT * FROM "DungeonCampaign" WHERE "offeringId" = 1 AND "slug" = ?', ('doorless-dungeon',)).fetchone()
    assert registered and registered['published'] == 1
    assert registered['freePlayEnabled'] == 0 and registered['classSessionActive'] == 0
    hallway = db.execute('SELECT * FROM "DungeonChamber" WHERE "campaignId" = ?', (registered['id'],)).fetchone()
    assert hallway['slug'] == 'hallway' and hallway['published'] == 1
    assert hallway['articleSlug'] == 'dungeon02__doorless_dungeon'
    assert hallway['responseRequired'] == 0 and hallway['requireWholeRoster'] == 0
    assert json.loads(hallway['configurationJson']) == {'map': 'doorless-dungeon', 'mode': 'article-chamber'}
    # No old rows may change when registering a new campaign and chamber.
    for table in tables:
        if table == 'sqlite_sequence':
            continue
        if table in ['DungeonCampaign', 'DungeonChamber']:
            old_ids = {row['id'] for row in before[table]}
            assert [row for row in after[table] if row['id'] in old_ids] == before[table], table
        else:
            assert after[table] == before[table], table
else:
    expected = copy.deepcopy(before)
    if scenario != 'missing-class':
        target = 10 if scenario == 'existing-preview' else 20
        record = next(row for row in expected['DungeonCampaign'] if row['id'] == target)
        record.update(offeringId=1, published=1)
        record = next(row for row in expected['DungeonChamber'] if row['id'] == target)
        record.update(articleSlug='dungeon02__doorless_dungeon', published=1)
    assert after == expected, 'Only the target offering, publication, and article link may change'

assert not db.execute('PRAGMA foreign_key_check').fetchall()
changes = db.total_changes
db.executescript(scripts['move'])
assert db.total_changes == changes, 'Rerunning the move must write nothing'
assert snapshot() == after, 'Rerunning must preserve all records'
print('Publication, scope, preserved progress/settings/dependencies, foreign keys, and rerun checks passed.')
`], { input: JSON.stringify({ scenario, schema, move }), encoding: 'utf8', timeout: 10000 })
        assert.ifError(result.error)
        assert.equal(result.status, 0, result.stderr || result.stdout)
        assert.match(result.stdout, /checks passed/)
    })
}
