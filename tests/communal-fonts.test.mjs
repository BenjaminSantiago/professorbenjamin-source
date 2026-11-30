import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'

import { COMMUNAL_FONT_PANGRAM, COMMUNAL_FONTS } from '../src/data/communalFonts.js'

test('every communal font index specimen uses the same pangram', () =>
{
    const normalized_pangram = COMMUNAL_FONT_PANGRAM.toUpperCase()
    for(const font of COMMUNAL_FONTS)
    {
        assert.equal(font.sample.toUpperCase(), normalized_pangram, font.slug)
        assert.match(font.sample, /^[A-Za-z ]+$/, font.slug)
    }
})

test('Communal Fonts uses the supplied Demonstrator v06 WOFF2', () =>
{
    const demonstrator = COMMUNAL_FONTS.find(font => font.slug === 'demonstrator-v06')
    assert.equal(demonstrator?.name, 'Demonstrator v06')
    assert.equal(demonstrator?.family, 'DemonstratorV06')
    assert.equal(demonstrator?.file, '/fonts/communal/demonstrator__v06.woff2')
})

test('Spring 2023 and Spring 2024 specimens expose uppercase-only preview text', () =>
{
    const fonts = COMMUNAL_FONTS.filter(font => /Spring 202[34]/.test(font.context))
    assert.equal(fonts.length, 2)

    for(const font of fonts)
    {
        assert.equal(font.uppercaseOnly, true, font.slug)
        assert.equal(font.sample, font.sample.toUpperCase(), font.slug)
        assert.equal(font.characters, font.characters.toUpperCase(), font.slug)
    }
})

test('Ramon Workshop advertises its three real OpenType alternate drawings', () =>
{
    const ramon = COMMUNAL_FONTS.find(font => font.slug === 'ramon-workshop')
    assert.equal(ramon?.alternateCount, 3)
    assert.equal(ramon?.sample, COMMUNAL_FONT_PANGRAM.toUpperCase())
})

test('REKT STAKT specimens animate width without exposing the slant axis', () =>
{
    const rekt_stakt = COMMUNAL_FONTS.find(font => font.slug === 'rekt-stakt')
    assert.deepEqual(rekt_stakt?.axes.map(axis => axis.tag), ['C1WI', 'C2WI', 'C3WI'])
})

test('Communal Fonts pages clear the global main-width constraint', async () =>
{
    const css = await fs.readFile(new URL('../src/styles/communal-fonts.css', import.meta.url), 'utf8')
    assert.match(css, /\.communal-fonts-page\s*\{[^}]*width\s*:\s*100%[^}]*max-width\s*:\s*none/s)
    assert.match(css, /\.communal-font-description\s*\{[^}]*width\s*:\s*100%[^}]*max-width\s*:\s*none/s)
})

test('Communal Font previews animate only during hover or keyboard focus', async () =>
{
    const source = await fs.readFile(new URL('../src/components/communal-fonts/AnimatedFontPreview.jsx', import.meta.url), 'utf8')

    assert.doesNotMatch(source, /IntersectionObserver/)
    assert.match(source, /addEventListener\('pointerenter',\s*enter__POINTER\)/)
    assert.match(source, /addEventListener\('pointerleave',\s*leave__POINTER\)/)
    assert.match(source, /addEventListener\('focusin',\s*enter__FOCUS\)/)
    assert.match(source, /addEventListener\('focusout',\s*leave__FOCUS\)/)
    assert.match(source, /document\.visibilityState\s*===\s*'hidden'/)
    assert.match(source, /apply__DEFAULTS\(\)/)
})

test('home layouts keep the masthead below the notice and the wide class selector visible', async () =>
{
    const css = await fs.readFile(new URL('../src/styles/application.css', import.meta.url), 'utf8')
    const source = await fs.readFile(new URL('../src/app/HomeClient.js', import.meta.url), 'utf8')

    assert.match(css, /\.home-title\s*\{[^}]*position\s*:\s*sticky[^}]*top\s*:\s*var\(--site-notice-height\)/s)
    assert.match(css, /@media \(min-width: 901px\)[\s\S]*?\.home-classes-card\s*\{[^}]*position\s*:\s*sticky[^}]*top\s*:\s*calc\(var\(--site-notice-height\) \+ var\(--home-sticky-class-offset\)\)[^}]*max-height\s*:\s*calc\(100dvh/s)
    assert.doesNotMatch(css, /scrollbar-gutter\s*:\s*stable/)
    assert.match(css, /\.home-title::after\s*\{[^}]*transform\s*:\s*scaleX\(0\)[^}]*transition\s*:\s*transform 160ms/s)
    assert.match(css, /\.home-title-scrolled::after\s*\{[^}]*transform\s*:\s*scaleX\(1\)/s)
    assert.match(source, /set__HASscrolled\(window\.scrollY > 1\)/)
    assert.match(source, /home-title-scrolled/)
})
