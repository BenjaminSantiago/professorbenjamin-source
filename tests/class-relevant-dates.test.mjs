import test from 'node:test'
import assert from 'node:assert/strict'

import {
    group__RELEVANTschedule,
    parse__RELEVANTdates,
    populate__RELEVANTdateHeadings,
} from '../src/lib/classRelevantDates.mjs'

test('Relevant Dates creates weekly descriptions and homework tasks', () =>
{
    const markdown = `
## Relevant Dates

### Week 01 (08/24/2026)
- Introduction
- HW → Complete and print

### Week 03 (09/07/2026)
- Collection!

## Requirements
- This is not part of the schedule.
`

    assert.deepEqual(parse__RELEVANTdates(markdown), [
        { week: 1, kind: 'detail', description: 'Introduction' },
        { week: 1, kind: 'hw', description: 'Complete and print' },
        { week: 3, kind: 'detail', description: 'Collection!' },
    ])
})

test('Relevant Dates accepts list-style week labels and common heading spelling', () =>
{
    const markdown = `
## Relevent Date
- Week 02
  - Homework -> Bring a draft
`

    assert.deepEqual(parse__RELEVANTdates(markdown), [
        { week: 2, kind: 'hw', description: 'Bring a draft' },
    ])
})

test('Relevant Dates assigns nested items beneath an HW label to homework', () =>
{
    const markdown = `
## Relevent Dates

### Week 02
- Introduction!
- HW →
    - Decide what kinds of games you would like to make
    - Create a group chat
- End-of-class discussion

### Week 03
- New topic
`

    assert.deepEqual(parse__RELEVANTdates(markdown), [
        { week: 2, kind: 'detail', description: 'Introduction!' },
        { week: 2, kind: 'hw', description: 'Decide what kinds of games you would like to make' },
        { week: 2, kind: 'hw', description: 'Create a group chat' },
        { week: 2, kind: 'detail', description: 'End-of-class discussion' },
        { week: 3, kind: 'detail', description: 'New topic' },
    ])
})

test('Relevant Dates accepts Homework and Work as explicit homework labels', () =>
{
    const markdown = `
## Relevant Dates

### Week 02
- ## Homework →
    - Finish the controller
    - Check the wiring
- Work: Bring the prototype
- Work with a partner during class
`

    assert.deepEqual(parse__RELEVANTdates(markdown), [
        { week: 2, kind: 'hw', description: 'Finish the controller' },
        { week: 2, kind: 'hw', description: 'Check the wiring' },
        { week: 2, kind: 'hw', description: 'Bring the prototype' },
        { week: 2, kind: 'detail', description: 'Work with a partner during class' },
    ])
})

test('Relevant Dates accepts standalone ## HOMEWORK and Work homework sections', () =>
{
    const markdown = `
## Relevant Dates

### Week 02
## HOMEWORK
- Finish the controller
- Check the wiring

### Week 03
Work
- Bring the prototype

## Requirements
- This is outside Relevant Dates
`

    assert.deepEqual(parse__RELEVANTdates(markdown), [
        { week: 2, kind: 'hw', description: 'Finish the controller' },
        { week: 2, kind: 'hw', description: 'Check the wiring' },
        { week: 3, kind: 'hw', description: 'Bring the prototype' },
    ])
})

test('Homework can be the schedule root without another homework label', () =>
{
    const markdown = `
## HOMEWORK

### Week 02
- Complete the dungeon!
- Reflect on the encounter

### Week 03
- Bring the controller

## Requirements
- This is outside Homework
`

    assert.deepEqual(parse__RELEVANTdates(markdown), [
        { week: 2, kind: 'hw', description: 'Complete the dungeon!' },
        { week: 2, kind: 'hw', description: 'Reflect on the encounter' },
        { week: 3, kind: 'hw', description: 'Bring the controller' },
    ])
})

test('weekly breakout groups project details and homework into cells by week', () =>
{
    const schedule = [
        { week: 2, kind: 'detail', description: 'Introduction!' },
        { week: 2, kind: 'detail', description: 'Discussion of games' },
        { week: 2, kind: 'hw', description: 'Decide on a game' },
        { week: 2, kind: 'hw', description: 'Create a group chat' },
        { week: 4, kind: 'detail', description: 'Review' },
    ]

    assert.deepEqual(group__RELEVANTschedule(schedule, 'detail'), [
        { week: 2, descriptions: ['Introduction!', 'Discussion of games'] },
        { week: 4, descriptions: ['Review'] },
    ])
    assert.deepEqual(group__RELEVANTschedule(schedule, 'hw'), [
        { week: 2, descriptions: ['Decide on a game', 'Create a group chat'] },
    ])
})

test('Relevant Dates fills missing week-heading dates from the class start date', () =>
{
    const markdown = `
## Relevant Dates
### Week 02 →
### Week 04
### Week 05 (09/30/2026) → Review

## Requirements
### Week 06
`

    assert.equal(populate__RELEVANTdateHeadings(markdown, '2026-08-24'), `
## Relevant Dates
### Week 02 (08/31/2026)
### Week 04 (09/14/2026)
### Week 05 (09/30/2026) → Review

## Requirements
### Week 06
`)
})

test('Homework fills missing week-heading dates from the class start date', () =>
{
    const markdown = `
## Homework
### Week 02
- Complete the dungeon!

## Requirements
### Week 03
`

    assert.equal(populate__RELEVANTdateHeadings(markdown, '2026-08-24'), `
## Homework
### Week 02 (08/31/2026)
- Complete the dungeon!

## Requirements
### Week 03
`)
})
