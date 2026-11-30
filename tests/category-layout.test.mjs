import test from 'node:test'
import assert from 'node:assert/strict'

import {
    category__COLUMNcount,
    category__LONGthreshold,
    category__ROWspan,
    split__CATEGORYitems,
} from '../src/lib/categoryLayout.mjs'

test('category columns respond to available content width and stop at four', () =>
{
    assert.equal(category__COLUMNcount(250), 1)
    assert.equal(category__COLUMNcount(600), 2)
    assert.equal(category__COLUMNcount(900), 3)
    assert.equal(category__COLUMNcount(1500), 4)
})

test('long categories are detected relative to a class with mostly short categories', () =>
{
    const threshold = category__LONGthreshold([3, 4, 4, 3, 10, 11])

    assert.equal(threshold, 7)
    assert.equal(4 >= threshold, false)
    assert.equal(10 >= threshold, true)
    assert.equal(11 >= threshold, true)
})

test('odd category splits put the larger half in the first column', () =>
{
    const items = Array.from({ length: 11 }, (_, index) => index + 1)
    const [first_column, second_column] = split__CATEGORYitems(items)

    assert.deepEqual(first_column, [1, 2, 3, 4, 5, 6])
    assert.deepEqual(second_column, [7, 8, 9, 10, 11])
})

test('category masonry rows include one proportional card gap', () =>
{
    assert.equal(category__ROWspan(100), 124)
    assert.equal(category__ROWspan(100.25), 125)
    assert.equal(category__ROWspan(-10), 24)
})
