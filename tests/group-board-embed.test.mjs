import test from 'node:test'
import assert from 'node:assert/strict'
import { markdownToHtml } from '../src/lib/markdownToHtml.js'
import { is__PUBLICgroupBoardRequest } from '../src/lib/groupBoardEmbed.mjs'

test('project board unfolds with session access and a teacher login link', async () =>
{
    const html = await markdownToHtml('[fold-canvas:/api/group-board/DES4100/FALL2026/view.html|Group board|OPEN PROJECT BOARD]')
    assert.match(html, /data-fold-toggle/)
    assert.match(html, /aria-expanded="false"/)
    assert.match(html, /src="\/api\/group-board\/DES4100\/FALL2026\/view\.html"/)
    assert.match(html, /sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-top-navigation-by-user-activation"/)
    assert.match(html, /tabindex="-1"/)
})

test('board iframe allowance rejects traversal, queries, and arbitrary documents', async () =>
{
    for(const source of [
        '/api/group-board/DES4100/../view.html',
        '/api/group-board/DES4100/%2e%2e/view.html',
        '/api/group-board/DES4100/FALL2026/other.html',
        '/api/group-board/DES4100/FALL2026/view.html?admin=true',
        'https://example.org/api/group-board/DES4100/FALL2026/view.html',
    ])
    {
        assert.doesNotMatch(await markdownToHtml(`[fold-canvas:${source}|Board]`), /<iframe/)
        assert.doesNotMatch(await markdownToHtml(`<iframe src="${source}"></iframe>`), /src=/)
    }
})

test('only read methods on the exact board endpoints bypass the admin proxy', () =>
{
    const base = '/api/group-board/DES4100/FALL2026'
    assert.equal(is__PUBLICgroupBoardRequest('GET', base), true)
    assert.equal(is__PUBLICgroupBoardRequest('HEAD', `${base}/view.html`), true)
    for(const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
        assert.equal(is__PUBLICgroupBoardRequest(method, base), false)
    for(const path of [`${base}/other`, '/api/students', '/api/group-board/../../students'])
        assert.equal(is__PUBLICgroupBoardRequest('GET', path), false)
})
