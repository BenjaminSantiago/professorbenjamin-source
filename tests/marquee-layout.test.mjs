import test from 'node:test'
import assert from 'node:assert/strict'

import { marquee__LAYOUT } from '../src/lib/marqueeLayout.mjs'

test('marquee groups repeat enough one-space messages to exceed the viewport', () =>
{
    const layout = marquee__LAYOUT(1000, 120)

    assert.equal(layout.repeats, 10)
    assert.equal(layout.repeats * 120 > 1000, true)
})

test('marquee timing preserves constant speed as message and viewport widths change', () =>
{
    const small = marquee__LAYOUT(500, 100, 50)
    const large = marquee__LAYOUT(1000, 100, 50)

    assert.equal(small.duration, 12)
    assert.equal(large.duration, 22)
    assert.equal((small.repeats * 100) / small.duration, 50)
    assert.equal((large.repeats * 100) / large.duration, 50)
})

test('default marquee speed is 144 pixels per second for short and long messages on every viewport', () =>
{
    for(const viewport of [320, 390, 1280, 1920])
    {
        for(const message of [24, 150, 2500])
        {
            const layout = marquee__LAYOUT(viewport, message)
            const distance = layout.repeats * message
            assert.ok(distance > viewport)
            assert.ok(Math.abs(distance / layout.duration - 144) < 1e-10)
        }
    }
})
