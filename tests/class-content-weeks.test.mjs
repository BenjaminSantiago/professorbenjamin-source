import test from 'node:test'
import assert from 'node:assert/strict'

import {
    has__ASSOCIATEDweekZero,
    group__WEEKitems,
    parse__ASSOCIATEDweeks,
    sort__WEEKitems,
} from '../src/lib/classContentWeeks.mjs'

test('class content can be assigned to multiple nonconsecutive weeks', () =>
{
    assert.deepEqual(parse__ASSOCIATEDweeks([1, 3]), [1, 3])
    assert.deepEqual(parse__ASSOCIATEDweeks('week 1 week 3'), [1, 3])
    assert.deepEqual(parse__ASSOCIATEDweeks('1, 3'), [1, 3])
})

test('class content week ranges expand and discard duplicate or invalid weeks', () =>
{
    assert.deepEqual(parse__ASSOCIATEDweeks('1-3, 3, 0, 100'), [1, 2, 3])
    assert.deepEqual(parse__ASSOCIATEDweeks(null), [])
})

test('associated week zero is reserved for the class links card', () =>
{
    assert.equal(has__ASSOCIATEDweekZero(0), true)
    assert.equal(has__ASSOCIATEDweekZero('week 0'), true)
    assert.equal(has__ASSOCIATEDweekZero([0, 2]), true)
    assert.equal(has__ASSOCIATEDweekZero(10), false)
    assert.equal(has__ASSOCIATEDweekZero('week 01'), false)
    assert.deepEqual(parse__ASSOCIATEDweeks(0), [])
})

test('weekly content keeps its existing order but always places homework last', () =>
{
    const items = [
        { title: 'Project introduction', type: 'projects' },
        { title: 'Download software', type: 'hw' },
        { title: 'Go around the room', type: 'in class' },
        { title: 'Bring headphones', type: 'homework' },
        { title: 'Class reminder', type: 'reminder' },
    ]

    assert.deepEqual(sort__WEEKitems(items).map(item => item.title), [
        'Project introduction',
        'Go around the room',
        'Class reminder',
        'Download software',
        'Bring headphones',
    ])
})

test('an associated week retains the base page when its schedule contains only homework', () =>
{
    const dungeon = {
        title          : 'The Beholder of Igoe',
        slug           : 'dungeon01__beholder_of_igoe',
        type           : 'Dungeon Crawling',
        week           : 2,
        weeks          : [2],
        associatedWeeks: [2],
        schedule       : [
            { week: 2, kind: 'hw', description: 'Complete the dungeon for Week 04!' },
        ],
    }

    const week_map = group__WEEKitems([dungeon])

    assert.deepEqual(week_map.get(2), [dungeon])
})

test('associated weeks do not duplicate linked project schedule details', () =>
{
    const project = {
        title          : 'An Individual (A.I.)',
        slug           : 'p01__AI',
        type           : 'projects',
        associatedWeeks: [2],
        schedule       : [
            { week: 2, kind: 'detail', description: 'Introduction!' },
            { week: 2, kind: 'hw', description: 'Decide on a game' },
            { week: 4, kind: 'detail', description: 'Initial ideas' },
        ],
    }

    const week_map = group__WEEKitems([project])

    assert.equal(week_map.get(2).length, 1)
    assert.deepEqual(week_map.get(2)[0].descriptions, ['Introduction!'])
    assert.deepEqual(week_map.get(4)[0].descriptions, ['Initial ideas'])
})
