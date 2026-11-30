import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('weekly Relevant Dates items stack vertically beside one spanning page cell', async () =>
{
    const [source, css] = await Promise.all([
        readFile(new URL('../src/components/ClassContentBrowser.jsx', import.meta.url), 'utf8'),
        readFile(new URL('../src/styles/application.css', import.meta.url), 'utf8'),
    ])
    const stacked_rule = css.match(/\.class-week \.class-content-title-stacked\s*\{[^}]+\}/s)?.[0] || ''
    const title_rule = css.match(/\.class-week \.class-content-title-stacked \.class-content-name\s*\{[^}]+\}/s)?.[0] || ''
    const description_rule = css.match(/\.class-week \.class-content-title-stacked \.class-content-description\s*\{[^}]+\}/s)?.[0] || ''

    assert.match(source, /stack_descriptions = false/)
    assert.match(source, /'--class-content-detail-count': descriptions\.length/)
    assert.match(source, /trim_number\s*\n\s*stack_descriptions/)
    assert.match(stacked_rule, /grid-template-columns\s*:\s*minmax\(0, 1fr\) minmax\(12ch, 0\.8fr\)/)
    assert.match(title_rule, /grid-row\s*:\s*1 \/ span var\(--class-content-detail-count\)/)
    assert.match(description_rule, /grid-column\s*:\s*2/)
})

test('stacked homework separators contrast with each cell background', async () =>
{
    const css = await readFile(new URL('../src/styles/application.css', import.meta.url), 'utf8')
    const description_separator = css.match(/\.class-week \.class-content-title-stacked \.class-content-description \+ \.class-content-description\s*\{[^}]+\}/s)?.[0] || ''
    const homework_label = css.match(/\.class-week \.class-content-item-homework \.class-content-category\s*\{[^}]+\}/s)?.[0] || ''
    const homework_boundary = css.match(/\.class-week \.class-content-item-homework:has\(\+ \.class-content-item-homework\)\s*\{[^}]+\}/s)?.[0] || ''
    const homework_label_separator = css.match(/\.class-week \.class-content-item-homework:has\(\+ \.class-content-item-homework\) > \.class-content-category\s*\{[^}]+\}/s)?.[0] || ''
    const homework_description_separator = css.match(/\.class-week \.class-content-item-homework:has\(\+ \.class-content-item-homework\) > \.class-content-title\s*\{[^}]+\}/s)?.[0] || ''

    assert.match(description_separator, /border-top\s*:\s*1px solid var\(--color__02\)/)
    assert.match(homework_label, /border-right-color\s*:\s*var\(--bg\)/)
    assert.match(homework_boundary, /border-bottom\s*:\s*0/)
    assert.match(homework_label_separator, /border-bottom\s*:\s*1px solid var\(--bg\)/)
    assert.match(homework_description_separator, /border-bottom\s*:\s*1px solid var\(--color__02\)/)
})
