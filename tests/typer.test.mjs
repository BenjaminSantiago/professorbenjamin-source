import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

import {
    build__TYPERbitmap,
    fit__TYPERscale,
    get__TYPERdimensions,
    render__TYPERcoverage,
    TYPER_GAP_ROWS,
} from '../src/lib/typerEngine.mjs'
import { pick__TYPERquote, TYPER_QUOTES } from '../src/lib/typerQuotes.mjs'

function read__WOFFtable(font, expectedTag)
{
    const tableCount = font.readUInt16BE(12)

    for (let index = 0; index < tableCount; index += 1)
    {
        const directoryOffset = 44 + (index * 20)
        const tag = font.toString('ascii', directoryOffset, directoryOffset + 4)
        if (tag !== expectedTag) continue

        const tableOffset = font.readUInt32BE(directoryOffset + 4)
        const compressedLength = font.readUInt32BE(directoryOffset + 8)
        const originalLength = font.readUInt32BE(directoryOffset + 12)
        const stored = font.subarray(tableOffset, tableOffset + compressedLength)
        const table = compressedLength === originalLength ? stored : inflateSync(stored)

        assert.equal(table.length, originalLength)
        return table
    }

    assert.fail(`Missing ${expectedTag} table in terminal font`)
}

test('typer includes the four requested quotations and attributions', () =>
{
    assert.equal(TYPER_QUOTES.length, 4)
    assert.deepEqual(
        TYPER_QUOTES.map(({ text }) => text.replaceAll('\n', ' ')),
        [
            'Abuse of Power Comes as No Surprise',
            'What is a man but a miserable little pile of secrets.',
            'Nothing is True everything is permitted',
            'Trust thy Error as a hidden intent',
        ],
    )
    assert.deepEqual(
        TYPER_QUOTES.map(({ attribution }) => attribution),
        [
            'Jenny Holzer',
            'Count Dracula, Castlevania: Symphony of the Night',
            "Assassin's Creed",
            'Oblique Strategies',
        ],
    )
})

test('quote regeneration avoids the current quotation when alternatives exist', () =>
{
    const current = TYPER_QUOTES[0]
    const next = pick__TYPERquote(() => 0, current.text)

    assert.notEqual(next.text, current.text)
    assert.equal(next.text, TYPER_QUOTES[1].text)
})

test('typer bitmap accepts more than four lines without truncation', () =>
{
    const bitmap = build__TYPERbitmap('ONE\nTWO\nTHREE\nFOUR\nFIVE\nSIX')

    assert.equal(bitmap.length, (6 * 8) + (5 * TYPER_GAP_ROWS))
    assert.equal(bitmap.some((row) => row.some(Boolean)), true)
})

test('wave rendering adds real rows above and below the unwarped output', () =>
{
    const bitmap = build__TYPERbitmap('WAVE')
    const dimensions = get__TYPERdimensions(bitmap, 1, 2, true)
    const coverage = render__TYPERcoverage(bitmap, 1, 2, { wave: true })

    assert.equal(dimensions.height, dimensions.baseHeight + (2 * dimensions.wavePadding))
    assert.equal(coverage.length, dimensions.height)
    assert.equal(dimensions.wavePadding > 0, true)
})

test('vertical fit reserves the wave padding inside the available grid', () =>
{
    const bitmap = build__TYPERbitmap('WAVE')
    const plain = fit__TYPERscale({
        bitmap,
        requestedX: 20,
        requestedY: 20,
        availableColumns: 500,
        availableRows: 80,
        wave: false,
    })
    const waved = fit__TYPERscale({
        bitmap,
        requestedX: 20,
        requestedY: 20,
        availableColumns: 500,
        availableRows: 80,
        wave: true,
    })

    assert.equal(waved.scaleY < plain.scaleY, true)
    assert.equal(waved.scaleX, plain.scaleX)
})

test('terminal font metrics form exact 8 by 16 cells at 16 CSS pixels', () =>
{
    const font = readFileSync(new URL('../public/fonts/Web437_IBM_VGA_8x16.woff', import.meta.url))
    const head = read__WOFFtable(font, 'head')
    const hhea = read__WOFFtable(font, 'hhea')
    const hmtx = read__WOFFtable(font, 'hmtx')
    const unitsPerEm = head.readUInt16BE(18)
    const verticalUnits = hhea.readInt16BE(4) - hhea.readInt16BE(6) + hhea.readInt16BE(8)
    const horizontalMetricCount = hhea.readUInt16BE(34)
    const advanceWidths = Array.from(
        { length: horizontalMetricCount },
        (_, index) => hmtx.readUInt16BE(index * 4),
    )

    assert.equal(unitsPerEm, 1600)
    assert.equal(verticalUnits, unitsPerEm)
    assert.deepEqual([...new Set(advanceWidths)], [800])
    assert.equal((16 * advanceWidths[0]) / unitsPerEm, 8)
    assert.equal((16 * verticalUnits) / unitsPerEm, 16)
})

test('zero amplitude produces the same pixels and bounds as a disabled wave', () =>
{
    const bitmap = build__TYPERbitmap('WAVE')
    for (const angle of [-180, -90, -45, 0, 30, 90, 135, 180])
    {
        assert.deepEqual(
            render__TYPERcoverage(bitmap, 1.5, 2, { wave: true, amplitude: 0, phase: 1.7, angle }),
            render__TYPERcoverage(bitmap, 1.5, 2, { wave: false }),
        )
        assert.deepEqual(
            get__TYPERdimensions(bitmap, 1.5, 2, true, 0, angle),
            get__TYPERdimensions(bitmap, 1.5, 2, false),
        )
    }
})

test('amplitude changes displacement and frequency changes the rendered wave', () =>
{
    const bitmap = build__TYPERbitmap('WAVE WAVE')
    const small = get__TYPERdimensions(bitmap, 2, 2, true, 0.08)
    const large = get__TYPERdimensions(bitmap, 2, 2, true, 0.5)
    assert.ok(large.wavePadding > small.wavePadding)
    assert.notDeepEqual(
        render__TYPERcoverage(bitmap, 2, 2, { wave: true, amplitude: 0.3, waves: 1 }),
        render__TYPERcoverage(bitmap, 2, 2, { wave: true, amplitude: 0.3, waves: 4 }),
    )
})

test('wave angle leaves the text and its fit unchanged when the wave is disabled', () =>
{
    const bitmap = build__TYPERbitmap('F')
    const original = render__TYPERcoverage(bitmap, 2, 2)
    const fitOptions = { bitmap, requestedX: 6, requestedY: 6, availableColumns: 38, availableRows: 18, wave: false }
    for (const angle of [-180, -90, -45, 0, 30, 90, 135, 180])
    {
        assert.deepEqual(render__TYPERcoverage(bitmap, 2, 2, { angle }), original)
        assert.deepEqual(fit__TYPERscale({ ...fitOptions, angle }), fit__TYPERscale(fitOptions))
    }
})

test('wave angle changes displacement direction without rotating or mirroring letters', () =>
{
    const bitmap = build__TYPERbitmap('F')
    const original = render__TYPERcoverage(bitmap, 2, 2)
    const ink = grid => grid.reduce((sum, row) => sum + row.reduce((total, pixel) => total + pixel, 0), 0)
    // A four-row displacement is eight columns in the rectangular terminal grid.
    for (const [angle, width, height, left, top] of [
        [0, 16, 24, 0, 8],
        [90, 32, 16, 0, 0],
        [180, 16, 24, 0, 0],
        [-90, 32, 16, 16, 0],
    ])
    {
        const coverage = render__TYPERcoverage(bitmap, 2, 2, {
            wave: true, amplitude: 0.25, waves: 0, phase: Math.PI / 2, angle,
        })
        assert.equal(coverage.length, height)
        assert.equal(coverage[0].length, width)
        assert.deepEqual(coverage.slice(top, top + 16).map(row => row.slice(left, left + 16)), original)
        assert.equal(ink(coverage), ink(original))
    }
})

test('a quarter-turn of the wave axis bends rows instead of columns', () =>
{
    const bitmap = build__TYPERbitmap('F')
    const original = render__TYPERcoverage(bitmap, 2, 2)
    const options = { wave: true, amplitude: 0.25, waves: 2, phase: 0.7 }
    const vertical = render__TYPERcoverage(bitmap, 2, 2, { ...options, angle: 0 })
    const horizontal = render__TYPERcoverage(bitmap, 2, 2, { ...options, angle: 90 })
    const rowInk = grid => grid.map(row => row.reduce((sum, pixel) => sum + pixel, 0))
    const columnInk = grid => Array.from(grid[0], (_, x) => grid.reduce((sum, row) => sum + row[x], 0))

    assert.deepEqual(columnInk(vertical), columnInk(original))
    assert.deepEqual(rowInk(horizontal), rowInk(original))
    assert.notDeepEqual(vertical.slice(4, 20), original)
    assert.notDeepEqual(horizontal.map(row => row.slice(8, 24)), original)
})

test('a diagonal wave displaces equally in physical horizontal and vertical distance', () =>
{
    const bitmap = build__TYPERbitmap('F')
    const original = render__TYPERcoverage(bitmap, 2, 2)
    const coverage = render__TYPERcoverage(bitmap, 2, 2, {
        wave: true, amplitude: 0.25, waves: 0, phase: Math.PI / 2, angle: 45, samples: 8,
    })
    const dimensions = get__TYPERdimensions(bitmap, 2, 2, true, 0.25, 45)
    function centerOfInk(grid) {
        let weight = 0, x = 0, y = 0
        grid.forEach((row, rowIndex) => row.forEach((pixel, columnIndex) => {
            weight += pixel
            x += pixel * columnIndex
            y += pixel * rowIndex
        }))
        return { x: x / weight, y: y / weight }
    }
    const before = centerOfInk(original)
    const after = centerOfInk(coverage)
    const shiftX = (after.x - dimensions.wavePaddingX - before.x) * 8
    const shiftY = (after.y - dimensions.wavePaddingY - before.y) * 16
    assert.ok(shiftX < 0 && shiftY > 0)
    assert.ok(Math.abs(shiftX + shiftY) <= 1)
})

test('animated text and directional wave padding fit narrow and wide viewports', () =>
{
    const bitmap = build__TYPERbitmap('WAVE\nAMPLITUDE')
    for(const [columns, rows] of [[38, 18], [120, 45]])
    {
        for(const angle of [-180, -90, -45, 0, 30, 90, 135, 180])
        {
            for(const amplitude of [0, 0.08, 0.5])
            {
                const fitted = fit__TYPERscale({ bitmap, requestedX: 6, requestedY: 6, availableColumns: columns, availableRows: rows, wave: true, amplitude, angle })
                const dimensions = get__TYPERdimensions(bitmap, fitted.scaleX, fitted.scaleY, true, amplitude, angle)
                assert.ok(dimensions.width <= columns, `width at ${angle}°, amplitude ${amplitude}`)
                assert.ok(dimensions.height <= rows, `height at ${angle}°, amplitude ${amplitude}`)
                assert.ok(fitted.scaleX > 0 && fitted.scaleY > 0)
            }
        }
    }
})

test('typer display locks terminal cells while its controls retain the selected UI font', () =>
{
    const css = readFileSync(new URL('../src/styles/admin.css', import.meta.url), 'utf8')
    const pageRule = css.match(/\.typer-page\s*\{(?<body>[^}]*)\}/s)?.groups?.body ?? ''
    const gridRule = css.match(/\.typer-screen,\s*\.typer-measure\s*\{(?<body>[^}]*)\}/s)?.groups?.body ?? ''

    assert.match(pageRule, /font-family\s*:\s*var\(--code-font/)
    assert.match(gridRule, /font-family\s*:\s*'IBM-VGA', monospace/)
    assert.match(gridRule, /font-size\s*:\s*16px/)
    assert.match(gridRule, /line-height\s*:\s*16px/)
    assert.match(gridRule, /letter-spacing\s*:\s*0/)
    assert.doesNotMatch(gridRule, /var\(--code-font/)
})
