import assert from 'node:assert/strict'
import test from 'node:test'
import { get__SAFEadminRedirect } from '../src/lib/adminRedirectCore.mjs'

const ORIGIN = 'https://professorbenjamin.example'

test('teacher redirect accepts only same-origin teacher destinations', () =>
{
    assert.equal(get__SAFEadminRedirect('/teacher/roster', ORIGIN), '/teacher/roster')
    assert.equal(get__SAFEadminRedirect('/grader?offering=12', ORIGIN), '/grader?offering=12')
    assert.equal(get__SAFEadminRedirect('/class/DES3090/FALL2026/dungeon', ORIGIN), '/class/DES3090/FALL2026/dungeon')
    assert.equal(get__SAFEadminRedirect('/general/principles', ORIGIN), '/teacher_mode')
})

test('teacher redirect rejects external and normalization-based redirects', () =>
{
    for(const value of [
        'https://evil.example/',
        '//evil.example/',
        '/\\evil.example/',
        '/%5Cevil.example/',
        null,
    ])
    {
        assert.equal(get__SAFEadminRedirect(value, ORIGIN), '/teacher_mode')
    }
})
