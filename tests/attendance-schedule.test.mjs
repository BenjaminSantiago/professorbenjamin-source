import test from 'node:test'
import assert from 'node:assert/strict'
import { attendance__REGENERATIONplan } from '../src/lib/attendanceSchedule.mjs'

test('attendance regeneration removes only obsolete empty class meetings', () =>
{
    const plan = attendance__REGENERATIONplan([
        { id: 1, date: '2026-08-24T00:00:00.000Z', kind: 'CLASS', records: [] },
        { id: 2, date: '2026-08-31T00:00:00.000Z', kind: 'CLASS', records: [] },
    ], [
        new Date('2026-08-24T00:00:00.000Z'),
        new Date('2026-09-07T00:00:00.000Z'),
    ])

    assert.deepEqual(plan.removable_ids, [2])
    assert.deepEqual(plan.preserved_ids, [])
    assert.deepEqual(plan.added_dates.map(date => date.toISOString().slice(0, 10)), ['2026-09-07'])
})

test('attendance regeneration preserves exceptions and meetings with records', () =>
{
    const plan = attendance__REGENERATIONplan([
        { id: 1, date: '2026-08-24T00:00:00.000Z', kind: 'CLASS', records: [{ id: 10 }] },
        { id: 2, date: '2026-08-31T00:00:00.000Z', kind: 'HOLIDAY', records: [] },
        { id: 3, date: '2026-09-07T00:00:00.000Z', kind: 'CANCELLED', records: [] },
    ], [])

    assert.deepEqual(plan.removable_ids, [])
    assert.deepEqual(plan.preserved_ids, [1])
    assert.deepEqual(plan.added_dates, [])
})
