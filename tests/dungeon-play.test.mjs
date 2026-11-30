import test from 'node:test'
import assert from 'node:assert/strict'
import { dungeon__PLAYaccess, dungeon__RUNresult } from '../src/lib/dungeonPlayCore.js'

const campaign = { published: true, freePlayEnabled: false, classSessionActive: false, breakMode: false, offering: { enrollments: [{ studentId: 5 }] } }
const student = { role: 'student', student_id: 5 }

test('tracked runs require teacher activation and enrollment', () => {
    assert.equal(dungeon__PLAYaccess(campaign, student).allowed, false)
    assert.equal(dungeon__PLAYaccess({ ...campaign, freePlayEnabled: true }, student).allowed, true)
    assert.equal(dungeon__PLAYaccess({ ...campaign, freePlayEnabled: true }, { ...student, student_id: 6 }).allowed, false)
    assert.equal(dungeon__PLAYaccess({ ...campaign, freePlayEnabled: true, published: false }, student).allowed, false)
    assert.equal(dungeon__PLAYaccess(campaign, null).allowed, false)
})

test('class-session pause requires break mode and teachers can preview inactive campaigns', () => {
    assert.equal(dungeon__PLAYaccess({ ...campaign, freePlayEnabled: true, classSessionActive: true }, student).allowed, false)
    assert.equal(dungeon__PLAYaccess({ ...campaign, freePlayEnabled: true, classSessionActive: true, breakMode: true }, student).allowed, true)
    assert.equal(dungeon__PLAYaccess(campaign, { role: 'admin' }).allowed, true)
    assert.equal(dungeon__PLAYaccess(null, { role: 'admin' }).allowed, false)
})

test('run submissions stay provisional and reject malformed results', () => {
    assert.deepEqual(dungeon__RUNresult({ outcome: 'escaped', stats: { turns: 100, kills: 3, relics: 3 }, extraCreditPoints: 900 }), {
        outcome: 'escaped', stats: { turns: 100, kills: 3, relics: 3 }, review: 'pending', scoreSource: 'student-reported',
    })
    for(const body of [{ outcome: 'awarded' }, { stats: { turns: -1 } }, { stats: { kills: 1.2 } }, { stats: { relics: '3' } }]) assert.throws(() => dungeon__RUNresult(body))
})
