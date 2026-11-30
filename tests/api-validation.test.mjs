import assert from 'node:assert/strict'
import test from 'node:test'

import {
    boolean__VALUE,
    date__VALUE,
    email__VALUE,
    finite__NUMBER,
    Input__ERROR,
    input__DETAILS,
    integer__COUNT,
    integer__ID,
    nullable__ID,
    pnumber__VALUE,
    read__JSON,
} from '../src/lib/apiValidationCore.mjs'

test('ID, count, number, and boolean validators preserve valid typed values', () =>
{
    assert.equal(integer__ID('12', 'Student'), 12)
    assert.equal(nullable__ID(null, 'Rubric item'), null)
    assert.equal(integer__COUNT('3', 'Absences'), 3)
    assert.equal(finite__NUMBER('91.5', 'Score', { minimum: 0, maximum: 100 }), 91.5)
    assert.equal(boolean__VALUE(false, 'Completed'), false)
})

test('numeric and boolean validators reject malformed mutation data', () =>
{
    assert.throws(() => integer__ID(0, 'Student'), Input__ERROR)
    assert.throws(() => integer__COUNT(-1, 'Absences'), Input__ERROR)
    assert.throws(() => finite__NUMBER('not-a-number', 'Score'), Input__ERROR)
    assert.throws(() => finite__NUMBER(101, 'Score', { minimum: 0, maximum: 100 }), Input__ERROR)
    assert.throws(() => boolean__VALUE('false', 'Completed'), Input__ERROR)
})

test('identity and date validators normalize safe values and reject invalid ones', () =>
{
    assert.equal(pnumber__VALUE('p-12345'), 'P-12345')
    assert.equal(email__VALUE(' Student@Example.edu '), 'student@example.edu')
    assert.equal(date__VALUE('2026-08-12', 'Date').toISOString(), '2026-08-12T12:00:00.000Z')
    assert.throws(() => pnumber__VALUE('P 12'), Input__ERROR)
    assert.throws(() => email__VALUE('not-email'), Input__ERROR)
    assert.throws(() => date__VALUE('2026-02-30', 'Date'), Input__ERROR)
})

test('read__JSON requires a JSON object', async () =>
{
    await assert.rejects(() => read__JSON(new Request('http://local.test', {
        method: 'POST',
        body  : '{bad json',
    })), Input__ERROR)

    await assert.rejects(() => read__JSON(new Request('http://local.test', {
        method : 'POST',
        headers: { 'content-type': 'application/json' },
        body   : '[]',
    })), Input__ERROR)
})

test('read__JSON enforces JSON media type and a bounded body', async () =>
{
    await assert.rejects(
        () => read__JSON(new Request('http://local.test', {
            method: 'POST',
            body  : '{}',
        })),
        error => error instanceof Input__ERROR && error.status === 415
    )

    await assert.rejects(
        () => read__JSON(new Request('http://local.test', {
            method : 'POST',
            headers: { 'content-type': 'application/json' },
            body   : JSON.stringify({ value: 'x'.repeat(100) }),
        }), { maximum_bytes: 32 }),
        error => error instanceof Input__ERROR && error.status === 413
    )
})

test('input__DETAILS returns consistent client and database error envelopes', () =>
{
    assert.deepEqual(input__DETAILS(new Input__ERROR('Bad input.')), {
        status: 400,
        message: 'Bad input.',
    })
    assert.deepEqual(input__DETAILS({ code: 'P2025' }), {
        status: 404,
        message: 'The requested record was not found.',
    })
    assert.deepEqual(input__DETAILS({ code: 'P2002' }), {
        status: 409,
        message: 'A record with those values already exists.',
    })
})
