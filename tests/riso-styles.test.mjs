import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/styles/riso.css', import.meta.url), 'utf8')
const page = readFileSync(new URL('../src/app/riso/page.jsx', import.meta.url), 'utf8')

test('RISO keeps route-specific styling for every major interface region', () =>
{
    const requiredClasses = [
        'riso-page',
        'riso-title',
        'riso-description',
        'riso-section',
        'riso-subtitle',
        'riso-subsubtitle',
        'riso-label',
        'riso-label-inline',
        'riso-file-input',
        'riso-settings-row',
        'riso-setting',
        'riso-select',
        'riso-button',
        'riso-button-primary',
        'riso-grid-4',
        'riso-card',
        'riso-card-title',
        'riso-subcard',
        'riso-subcard-title',
        'riso-original-thumb',
        'riso-thumb',
        'riso-note',
        'riso-flex-row',
        'riso-sheets-grid-container',
        'riso-mixer-container',
        'riso-mixer-row',
        'riso-mixer-table',
        'riso-mixer-rowblock',
        'riso-mixer-title',
        'riso-mixer-buttons',
        'riso-mixbtn',
        'riso-mixbtn-active',
        'riso-empty',
    ]

    for (const className of requiredClasses)
    {
        assert.match(css, new RegExp(`\\.${className}(?:[\\s,{.:>]|$)`), `${className} needs a route style`)
    }
})

test('RISO uses theme colors and clears the shared narrow main constraint', () =>
{
    const pageRule = css.match(/\.riso-page\s*\{(?<body>[^}]*)\}/s)?.groups?.body ?? ''

    assert.match(pageRule, /max-width\s*:\s*none/)
    assert.match(css, /var\(--bg\)/)
    assert.match(css, /var\(--fg\)/)
    assert.match(css, /var\(--color__01\)/)
    assert.match(css, /var\(--color__02\)/)
    assert.match(css, /var\(--color__03\)/)
    assert.doesNotMatch(css, /#[\da-f]{3,8}/i)
})

test('RISO has narrow-width and card-container layout safeguards', () =>
{
    assert.match(css, /@media\s*\(max-width:\s*900px\)/)
    assert.match(css, /@media\s*\(max-width:\s*620px\)/)
    assert.match(css, /@container\s*\(max-width:\s*42rem\)/)
    assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)/)
})

test('RISO exposes an associated uploader and a useful empty preview state', () =>
{
    assert.match(page, /htmlFor="riso-file-input"/)
    assert.match(page, /id="riso-file-input"/)
    assert.match(page, /className="riso-empty"/)
})
