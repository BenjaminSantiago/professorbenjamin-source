import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

const read__MIGRATION = name => fs.readFileSync(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), 'utf8')

test('Beholder article migration changes only the stale DES3090 Fall 2026 entrance and preserves completions', () =>
{
    const result = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', `
import copy
import json
import sqlite3
import sys

scripts = json.load(sys.stdin)
database = sqlite3.connect(':memory:')
database.row_factory = sqlite3.Row
database.execute('PRAGMA foreign_keys = ON')
database.executescript('''
CREATE TABLE "Student" ("id" INTEGER PRIMARY KEY);
CREATE TABLE "Class" ("id" INTEGER PRIMARY KEY, "course_num" TEXT NOT NULL);
CREATE TABLE "Semester" ("id" INTEGER PRIMARY KEY, "season" TEXT NOT NULL, "year" INTEGER NOT NULL);
CREATE TABLE "ClassOffering" (
    "id" INTEGER PRIMARY KEY,
    "classId" INTEGER NOT NULL REFERENCES "Class"("id"),
    "semesterId" INTEGER NOT NULL REFERENCES "Semester"("id")
);
INSERT INTO "Student" VALUES (11), (12);
INSERT INTO "Class" VALUES (1, 'DES3090'), (2, 'OTHER100');
INSERT INTO "Semester" VALUES (1, 'Fall', 2026), (2, 'Fall', 2025), (3, 'Spring', 2026);
INSERT INTO "ClassOffering" VALUES (1, 1, 1), (2, 2, 1), (3, 1, 2), (4, 1, 3);
''')
for schema in scripts['schema']:
    database.executescript(schema)

database.executemany('''
INSERT INTO "DungeonCampaign"
    ("id", "offeringId", "slug", "name", "published", "freePlayEnabled", "classSessionActive", "updatedAt")
VALUES (?, ?, ?, 'Existing campaign', 1, 0, 1, '2026-09-01T12:00:00Z')
''', [(1, 1, 'igoes-beholder'), (2, 1, 'other-campaign'), (3, 2, 'igoes-beholder'),
      (4, 3, 'igoes-beholder'), (5, 4, 'igoes-beholder')])
database.executemany('''
INSERT INTO "DungeonChamber"
    ("id", "campaignId", "slug", "title", "articleSlug", "responseRequired", "requireWholeRoster", "updatedAt")
VALUES (?, ?, ?, 'Existing chamber', 'dungeon', 0, 0, '2026-09-01T12:00:00Z')
''', [(1, 1, 'entrance'), (2, 1, 'another-chamber'), (3, 2, 'entrance'),
      (4, 3, 'entrance'), (5, 4, 'entrance'), (6, 5, 'entrance')])
database.executemany('''
INSERT INTO "DungeonResponse"
    ("id", "chamberId", "studentId", "body", "completedAt", "submittedAt", "updatedAt")
VALUES (?, ?, ?, ?, ?, '2026-09-07T23:09:00Z', '2026-09-07T23:09:00Z')
''', [(1, 1, 11, '', '2026-09-07T23:09:00Z'),
      (2, 1, 12, 'Historical response', None),
      (3, 3, 11, '', '2026-09-08T12:00:00Z')])
database.execute('INSERT INTO "DungeonChamberDependency" ("chamberId", "prerequisiteId") VALUES (2, 1)')

tables = [row[0] for row in database.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")]
def snapshot():
    return {table: [dict(row) for row in database.execute('SELECT * FROM "' + table + '" ORDER BY rowid')]
            for table in tables}

before = snapshot()
expected = copy.deepcopy(before)
expected['DungeonChamber'][0]['articleSlug'] = 'dungeon01__beholder_of_igoe'
changes = database.total_changes
database.executescript(scripts['repair'])
assert database.total_changes - changes == 1, 'Exactly one stale entrance should change'
assert snapshot() == expected, 'Other rows, settings, dependencies, and responses must be preserved'
assert not database.execute('PRAGMA foreign_key_check').fetchall()

changes = database.total_changes
database.executescript(scripts['repair'])
assert database.total_changes == changes, 'Rerunning the migration must be harmless'
assert snapshot() == expected

database.execute('UPDATE "DungeonChamber" SET "articleSlug" = ? WHERE "id" = 1', ('custom-existing-link',))
custom = snapshot()
database.executescript(scripts['repair'])
assert snapshot() == custom, 'An existing custom article link must not be overwritten'
print('Scoped repair, unchanged records and settings, foreign keys, rerun, and custom link checks passed.')
`], {
        input: JSON.stringify({
            schema: [
                read__MIGRATION('20260823090000_dungeon_learning_mode'),
                read__MIGRATION('20260829183010_dungeon_chamber_completion'),
                read__MIGRATION('20260830150000_dungeon_semester_map'),
            ],
            repair: read__MIGRATION('20260914000000_correct_beholder_article_slug'),
        }),
        encoding: 'utf8',
        timeout: 10000,
    })
    assert.ifError(result.error)
    assert.equal(result.status, 0, result.stderr || result.stdout)
    assert.match(result.stdout, /checks passed/)
})
