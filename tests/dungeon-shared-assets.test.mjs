import test from 'node:test'
import assert from 'node:assert/strict'
import { dungeon__SHAREDasset } from '../src/lib/dungeonSharedAssets.mjs'
import { dungeon__BUNDLEallowed } from '../src/lib/dungeonBundleAccess.js'

test('authorized bundle aliases reuse the original voice, Beholder, and portal files', () =>
{
    for(const bundle of ['igoes-beholder', 'doorless-dungeon', 'black-goo-universe', 'roguelike'])
    {
        for(const file of ['runtime.js', 'interface.js', 'audio.js']) assert.deepEqual(dungeon__SHAREDasset([bundle, 'shared', file]), ['shared', file])
        assert.deepEqual(dungeon__SHAREDasset([bundle, 'shared', 'fonts', 'igoe-dialogue.woff']), ['igoes-beholder', 'assets', 'fonts', 'igoe-dialogue.woff'])
        assert.deepEqual(dungeon__SHAREDasset([bundle, 'shared', 'style.css']), ['shared', 'style.css'])
        assert.deepEqual(dungeon__SHAREDasset([bundle, 'shared', 'mespeak', 'voices', 'en', 'en-us.json']), ['igoes-beholder', 'assets', 'mespeak', 'voices', 'en', 'en-us.json'])
        for(const file of ['IGOE__idle__00.png', 'IGOE__idle__01.png', 'IGOE__talk__01.png', 'IGOE__talk__02.png'])
            assert.deepEqual(dungeon__SHAREDasset([bundle, 'shared', 'parts', file]), ['igoes-beholder', 'assets', 'parts', file])
        for(let index = 0; index < 4; index++)
        {
            const file = `portal__0${index}.png`
            assert.deepEqual(dungeon__SHAREDasset([bundle, 'shared', 'portal', file]), ['igoes-beholder', 'assets', 'portal', file])
        }
    }
})

test('shared aliases cannot select arbitrary source files or alternate paths', () =>
{
    for(const tail of [
        ['..', 'roguelike', 'index.html'], ['mespeak', '../src/app.js'],
        ['portal', 'portal__04.png'], ['runtime.js', 'extra'], ['src', 'app.js'],
        ['mespeak', 'voices', 'en', 'unknown.json'], ['portal\\portal__00.png'],
        ['%2e%2e', 'index.html'],
    ]) assert.equal(dungeon__SHAREDasset(['doorless-dungeon', 'shared', ...tail]), null)
    assert.equal(dungeon__SHAREDasset(['doorless-dungeon', 'src', 'app.js']), null)
})

test('a shared asset still requires the requested bundle to be published in that campaign', () =>
{
    const chamber = { published: true, configurationJson: JSON.stringify({ map: 'doorless-dungeon' }) }
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [chamber]), true)
    assert.equal(dungeon__BUNDLEallowed('igoes-beholder', [chamber]), false)
    assert.equal(dungeon__BUNDLEallowed('shared', [chamber]), false)
})
