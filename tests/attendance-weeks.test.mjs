import test from 'node:test'
import assert from 'node:assert/strict'
import { attendance__WEEKkey, attendance__WEEKS, attendance__CURRENTweek } from '../src/lib/attendanceWeeks.mjs'

test('attendance groups Monday through Sunday and keeps gaps in the calendar', () =>
{
    const meetings = [
        { id: 3, date: '2026-10-19T00:00:00.000Z', kind: 'HOLIDAY' },
        { id: 1, date: '2026-10-05T00:00:00.000Z', kind: 'CLASS' },
        { id: 2, date: '2026-10-11T00:00:00.000Z', kind: 'CLASS' },
    ]
    const weeks = attendance__WEEKS(meetings)
    assert.deepEqual(weeks.map(week => [week.key, week.count, week.exception_only]), [
        ['2026-10-05', 2, false], ['2026-10-12', 0, false], ['2026-10-19', 1, true],
    ])
    assert.equal(weeks[0].end, '2026-10-11')
    assert.deepEqual(weeks[0].meetings.map(meeting => meeting.id), [1, 2])
    assert.equal(meetings[0].id, 3)
})

test('mobile attendance starts in the current New York week and clamps outside the semester', () =>
{
    const weeks = attendance__WEEKS([
        { date: '2026-10-05', kind: 'CLASS' }, { date: '2026-10-19', kind: 'CLASS' },
    ])
    assert.equal(attendance__CURRENTweek(weeks, new Date('2026-10-12T02:00:00Z')), 0)
    assert.equal(attendance__CURRENTweek(weeks, new Date('2026-10-15T12:00:00Z')), 1)
    assert.equal(attendance__CURRENTweek(weeks, new Date('2026-09-01T12:00:00Z')), 0)
    assert.equal(attendance__CURRENTweek(weeks, new Date('2026-12-01T12:00:00Z')), 2)
    assert.equal(attendance__CURRENTweek([], new Date()), -1)
    assert.deepEqual(attendance__WEEKS([]), [])
})

test('week boundaries survive year changes and daylight saving time', () =>
{
    assert.equal(attendance__WEEKkey('2027-01-01'), '2026-12-28')
    const weeks = attendance__WEEKS([{ date: '2026-10-26', kind: 'CLASS' }, { date: '2026-11-02', kind: 'CLASS' }])
    assert.equal(weeks.length, 2)
    assert.equal(attendance__CURRENTweek(weeks, new Date('2026-11-02T04:30:00Z')), 0)
    assert.equal(attendance__CURRENTweek(weeks, new Date('2026-11-02T05:30:00Z')), 1)
})
