import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('individual content pages keep the current H2 beneath sticky navigation', async () =>
{
    const [css, heading_source, toc_source] = await Promise.all([
        readFile(new URL('../src/styles/application.css', import.meta.url), 'utf8'),
        readFile(new URL('../src/components/CodeExamples.jsx', import.meta.url), 'utf8'),
        readFile(new URL('../src/components/TableOfContents.js', import.meta.url), 'utf8'),
    ])
    const base_rule = css.match(/\.content-page-main \.markdown > h2\s*\{[^}]+\}/s)?.[0] || ''
    const sticky_rule = css.match(/\.content-page-main \.markdown > h2\.markdown-h2-stuck\s*\{[^}]+\}/s)?.[0] || ''

    assert.match(base_rule, /position\s*:\s*relative/)
    assert.match(base_rule, /background-color\s*:\s*var\(--bg\)/)
    assert.match(base_rule, /scroll-margin-top/)
    assert.match(sticky_rule, /position\s*:\s*sticky/)
    assert.match(sticky_rule, /top\s*:\s*calc\(var\(--site-notice-height\) \+ var\(--content-page-breadcrumb-height\)\)/)
    assert.match(sticky_rule, /z-index\s*:\s*20/)
    assert.doesNotMatch(heading_source, /markdown-h2-section/)
    assert.match(heading_source, /heading_tops = headings\.map\(get__DOCUMENTtop\)/)
    assert.match(heading_source, /heading_tops\[index\] <= document_boundary/)
    assert.match(heading_source, /new ResizeObserver\(request__HEADINGmeasure\)/)
    assert.match(heading_source, /heading\.classList\.toggle\('markdown-h2-stuck', heading === active_heading\)/)
    assert.match(toc_source, /heading_tops_ref\.current = heading_nodes\.map\(getDocumentTop\)/)
    assert.match(toc_source, /heading_tops_ref\.current\[i\] \?\? getDocumentTop\(el\)/)
    assert.match(toc_source, /new ResizeObserver\(request__MEASURE\)/)
    assert.match(toc_source, /getBoundingClientRect\(\)\.bottom/)
})

test('sticky H2 underline appears from the center only for the active section', async () =>
{
    const css = await readFile(new URL('../src/styles/application.css', import.meta.url), 'utf8')
    const hidden_rule = css.match(/\.content-page-main \.markdown > h2::after\s*\{[^}]+\}/s)?.[0] || ''
    const active_rule = css.match(/\.content-page-main \.markdown > h2\.markdown-h2-stuck::after\s*\{[^}]+\}/s)?.[0] || ''

    assert.match(hidden_rule, /transform\s*:\s*scaleX\(0\)/)
    assert.match(hidden_rule, /transform-origin\s*:\s*center/)
    assert.match(hidden_rule, /transition\s*:\s*transform 160ms/)
    assert.match(active_rule, /transform\s*:\s*scaleX\(1\)/)
})
