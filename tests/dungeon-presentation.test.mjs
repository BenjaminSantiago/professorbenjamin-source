import test from 'node:test'
import assert from 'node:assert/strict'
import { dungeon__PREVIEWhref } from '../src/lib/dungeonPresentation.js'

test('each campaign previews its own authored bundle', () =>
{
    for(const map of ['igoes-beholder', 'doorless-dungeon'])
    {
        assert.equal(dungeon__PREVIEWhref({ chambers: [{ configurationJson: JSON.stringify({ map }) }] }), `/api/dungeon/assets/${map}/index.html`)
    }
})

test('missing or invalid configuration never falls back to a different game', () =>
{
    assert.equal(dungeon__PREVIEWhref(null), null)
    for(const configurationJson of [null, '{', 'null', '{}', '{"map":"../igoes-beholder"}', '{"map":"https://example.com"}'])
    {
        assert.equal(dungeon__PREVIEWhref({ chambers: [{ configurationJson }] }), null)
    }
    assert.equal(dungeon__PREVIEWhref({ chambers: [{ configurationJson: '{' }, { configurationJson: '{"map":"doorless-dungeon"}' }] }), '/api/dungeon/assets/doorless-dungeon/index.html')
})
