import test from 'node:test'
import assert from 'node:assert/strict'
import { dungeon__ASSETrequest } from '../src/lib/dungeonCore.js'
import { dungeon__BUNDLEallowed } from '../src/lib/dungeonBundleAccess.js'

const beholder = {
    published: true,
    configurationJson: JSON.stringify({ map: 'igoes-beholder', mode: 'article-chamber' }),
}
const doorless = {
    published: true,
    configurationJson: JSON.stringify({ map: 'doorless-dungeon', mode: 'article-chamber' }),
}

test('a published Beholder campaign cannot expose the private Doorless bundle', () =>
{
    const request = dungeon__ASSETrequest(['campaigns', '12', 'doorless-dungeon', 'index.html'])
    assert.equal(dungeon__BUNDLEallowed(request.fileSegments[0], [beholder]), false)
})

test('published chambers authorize their own bundle and its nested assets', () =>
{
    for(const [folder, chamber] of [['igoes-beholder', beholder], ['doorless-dungeon', doorless]])
    {
        const request = dungeon__ASSETrequest(['campaigns', '12', folder, 'assets', 'parts', 'eye.png'])
        assert.equal(dungeon__BUNDLEallowed(request.fileSegments[0], [chamber]), true)
    }
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [beholder, doorless]), true)
})

test('an unpublished chamber cannot authorize a bundle even within a published campaign', () =>
{
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [beholder, { ...doorless, published: false }]), false)
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [{ ...doorless, published: 'true' }]), false)
})

test('missing and malformed chamber configuration fail closed', () =>
{
    for(const configurationJson of [
        undefined, null, '', '{', 'null', '[]', 'true', '"doorless-dungeon"', '{}',
        '{"map":null}', '{"map":["doorless-dungeon"]}', '{"map":123}',
        { map: 'doorless-dungeon' },
    ])
    {
        assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [{ published: true, configurationJson }]), false)
    }
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [null, {}]), false)
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', []), false)
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', undefined), false)
})

test('bundle names must be exact folder slugs, not alternate paths', () =>
{
    for(const folder of [undefined, '', '../doorless-dungeon', 'doorless-dungeon/assets', 'doorless-dungeon\\assets', 'Doorless-Dungeon', ' doorless-dungeon ', 'a'.repeat(81)])
    {
        assert.equal(dungeon__BUNDLEallowed(folder, [{ published: true, configurationJson: JSON.stringify({ map: folder }) }]), false)
    }
    assert.equal(dungeon__BUNDLEallowed('doorless-dungeon', [{ published: true, configurationJson: '{"map":"doorless-dungeon/"}' }]), false)
})
