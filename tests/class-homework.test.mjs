import test from 'node:test'
import assert from 'node:assert/strict'

import {
    normalize__CLASShomework,
    normalize__CLASSweeklyContent,
} from '../src/lib/classHomework.mjs'

test('class-level homework supports linked and plain weekly tasks', () =>
{
    const tasks = normalize__CLASShomework([
        { week: 1, title: 'Download TouchDesigner', page: 'touchdesigner_downloads' },
        { weeks: [1, 3], title: 'Bring headphones' },
    ], 'DES3090', 'FALL2026')

    assert.equal(tasks[0].href, '/class/DES3090/FALL2026/touchdesigner_downloads')
    assert.deepEqual(tasks[0].weeks, [1])
    assert.equal(tasks[1].href, null)
    assert.deepEqual(tasks[1].weeks, [1, 3])
    assert.equal(tasks[1].weeklyOnly, true)
})

test('class-level homework rejects unsafe links and incomplete tasks', () =>
{
    const tasks = normalize__CLASShomework([
        { week: 1, title: 'Unsafe', url: 'javascript:alert(1)' },
        { week: 1, title: 'Traversal', page: '../secret' },
        { week: 1, url: 'https://example.com' },
    ], 'DES3090', 'FALL2026')

    assert.equal(tasks.length, 2)
    assert.equal(tasks[0].href, null)
    assert.equal(tasks[1].href, null)
})

test('class metadata supports arbitrary weekly-only content', () =>
{
    const items = normalize__CLASSweeklyContent([
        {
            week       : 1,
            category   : 'In class',
            title      : 'Software setup',
            description: 'Install and launch TouchDesigner',
            page       : 'touchdesigner_downloads',
            badges     : ['new'],
        },
        {
            weeks  : '2, 4',
            category: 'Reminder',
            title   : 'Bring headphones',
        },
    ], 'DES3090', 'FALL2026')

    assert.equal(items[0].type, 'in class')
    assert.equal(items[0].href, '/class/DES3090/FALL2026/touchdesigner_downloads')
    assert.deepEqual(items[0].badges, ['new'])
    assert.deepEqual(items[1].weeks, [2, 4])
    assert.equal(items[1].weeklyOnly, true)
})
