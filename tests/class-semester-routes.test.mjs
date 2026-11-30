import assert from 'node:assert/strict'
import test from 'node:test'
import { class__SEMESTERpath, select__CLASSsemester } from '../src/lib/classSemesterRoutes.mjs'

test('class home links carry the selected semester in the path', () =>
{
    assert.equal(class__SEMESTERpath('DES3090', 'FALL2026'), '/class/DES3090/FALL2026')
    assert.equal(class__SEMESTERpath('DES3090', 'SPRING2025'), '/class/DES3090/SPRING2025')
})

test('class home path values cannot create query strings or extra path segments', () =>
{
    assert.equal(class__SEMESTERpath('DES/3090', 'FALL2026?semester=SPRING2025'), '/class/DES%2F3090/FALL2026%3Fsemester%3DSPRING2025')
})

test('legacy semester selection preserves historical offerings and case normalization', () =>
{
    const available = ['FALL2025', 'SPRING2026', 'FALL2026']
    assert.equal(select__CLASSsemester(available, 'FALL2025'), 'FALL2025')
    assert.equal(select__CLASSsemester(available, 'spring2026'), 'SPRING2026')
})

test('bare class and unknown query selections use chronological year and season order', () =>
{
    const available = ['SUMMER2026', 'FALL2025', 'WINTER2027', 'SPRING2026']
    assert.equal(select__CLASSsemester(available), 'WINTER2027')
    assert.equal(select__CLASSsemester(available, 'UNKNOWN'), 'WINTER2027')
    assert.equal(select__CLASSsemester(['SUMMER2026', 'FALL2026', 'SPRING2026']), 'FALL2026')
    assert.deepEqual(available, ['SUMMER2026', 'FALL2025', 'WINTER2027', 'SPRING2026'])
})

test('classes without public content have no fallback destination', () =>
{
    assert.equal(select__CLASSsemester([], 'FALL2026'), null)
})
