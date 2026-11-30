import test from 'node:test'
import assert from 'node:assert/strict'
import {
    has__NUMBEREDtitles,
    split__NUMBEREDtitle,
} from '../src/lib/classContentTitles.mjs'

test('numbered class titles split their zero-padded number from display text', () =>
{
    assert.deepEqual(
        split__NUMBEREDtitle('01. Introduction'),
        { number: '01', title: 'Introduction' }
    )
    assert.deepEqual(
        split__NUMBEREDtitle('010. Extended sequence'),
        { number: '010', title: 'Extended sequence' }
    )
})

test('number columns activate only when every item in a displayed card is numbered', () =>
{
    assert.equal(has__NUMBEREDtitles([
        { title: '01. Introduction' },
        { title: '10. Final project' },
    ]), true)
    assert.equal(has__NUMBEREDtitles([
        { title: '01. Introduction' },
        { title: 'Final project' },
    ]), false)
    assert.equal(has__NUMBEREDtitles([]), false)
})
