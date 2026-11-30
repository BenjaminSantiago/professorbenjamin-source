import test from 'node:test'
import assert from 'node:assert/strict'

import { attendance__CURRENTOfferings, attendance__CURRENTterm } from '../src/lib/attendanceOfferings.mjs'

function offering(id, year, season, course_num = 'ART 100', name = 'Art')
{
    return { id, semester: { year, season }, class: { course_num, name } }
}

test('attendance shows only offerings from the current semester', () =>
{
    const offerings = [
        offering('current', 2026, 'FALL'),
        offering('spring', 2026, 'SPRING'),
        offering('previous-year', 2025, 'FALL'),
        offering('future', 2027, 'SPRING'),
    ]

    assert.deepEqual(
        attendance__CURRENTOfferings(offerings, new Date('2026-09-20T16:00:00Z')).map(item => item.id),
        ['current']
    )
})

test('attendance normalizes semester values and safely ignores incomplete offerings', () =>
{
    const normalized = offering('current', '2026', '  fAlL  ')
    const offerings = [normalized, null, {}, { semester: {} }, offering('unknown', 2026, 'SUMMER')]

    assert.deepEqual(attendance__CURRENTOfferings(offerings, new Date('2026-09-20T16:00:00Z')), [normalized])
})

test('attendance returns an empty roster choice without falling back to other semesters', () =>
{
    const reference_date = new Date('2026-09-20T16:00:00Z')
    const offerings = [offering('older', 2025, 'FALL'), offering('future', 2027, 'SPRING')]

    assert.deepEqual(attendance__CURRENTOfferings(offerings, reference_date), [])
    assert.deepEqual(attendance__CURRENTOfferings([], reference_date), [])
    assert.deepEqual(attendance__CURRENTOfferings(undefined, reference_date), [])
})

test('attendance sorts class choices naturally without mutating the source array', () =>
{
    const offerings = Object.freeze([
        offering('art-10', 2026, 'FALL', 'ART 10'),
        offering('art-2-z', 2026, 'FALL', 'ART 2', 'Zoological Drawing'),
        offering('art-2-a', 2026, 'FALL', 'ART 2', 'Animation'),
    ])

    assert.deepEqual(
        attendance__CURRENTOfferings(offerings, new Date('2026-09-20T16:00:00Z')).map(item => item.id),
        ['art-2-a', 'art-2-z', 'art-10']
    )
    assert.deepEqual(offerings.map(item => item.id), ['art-10', 'art-2-z', 'art-2-a'])
})

test('attendance changes from fall to spring at New York midnight on January 1', () =>
{
    const before = new Date('2027-01-01T04:59:59Z')
    const after = new Date('2027-01-01T05:00:00Z')
    const fall = offering('fall', 2026, 'FALL')
    const spring = offering('spring', 2027, 'SPRING')

    assert.deepEqual(attendance__CURRENTterm(before), { season: 'FALL', year: 2026 })
    assert.deepEqual(attendance__CURRENTterm(after), { season: 'SPRING', year: 2027 })
    assert.deepEqual(attendance__CURRENTOfferings([fall, spring], before), [fall])
    assert.deepEqual(attendance__CURRENTOfferings([fall, spring], after), [spring])
})

test('attendance changes from spring to fall at New York midnight on August 1', () =>
{
    const before = new Date('2026-08-01T03:59:59Z')
    const after = new Date('2026-08-01T04:00:00Z')
    const spring = offering('spring', 2026, 'SPRING')
    const fall = offering('fall', 2026, 'FALL')

    assert.deepEqual(attendance__CURRENTterm(before), { season: 'SPRING', year: 2026 })
    assert.deepEqual(attendance__CURRENTterm(after), { season: 'FALL', year: 2026 })
    assert.deepEqual(attendance__CURRENTOfferings([spring, fall], before), [spring])
    assert.deepEqual(attendance__CURRENTOfferings([spring, fall], after), [fall])
})
