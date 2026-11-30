import test from 'node:test'
import assert from 'node:assert/strict'

import { current__CLASSweek, date__INtimezone } from '../src/lib/classCurrentWeek.mjs'

test('current class week lasts from meeting day through the following six days', () =>
{
    assert.equal(current__CLASSweek('2026-08-24', new Date('2026-08-24T16:00:00Z')), 1)
    assert.equal(current__CLASSweek('2026-08-24', new Date('2026-08-30T16:00:00Z')), 1)
    assert.equal(current__CLASSweek('2026-08-24', new Date('2026-08-31T16:00:00Z')), 2)
})

test('current class week uses New York calendar dates rather than UTC dates', () =>
{
    const near_utc_midnight = new Date('2026-08-31T02:00:00Z')

    assert.equal(date__INtimezone(near_utc_midnight), '2026-08-30')
    assert.equal(current__CLASSweek('2026-08-24', near_utc_midnight), 1)
    assert.equal(current__CLASSweek('2026-08-31', new Date('2026-08-30T16:00:00Z')), null)
})
