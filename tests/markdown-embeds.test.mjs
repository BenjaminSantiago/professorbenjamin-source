import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { markdownToHtml } from '../src/lib/markdownToHtml.js'
import { is__GROUPboardView } from '../src/lib/groupBoardEmbed.mjs'

test('ordinary one-word list items never trigger a remote embed lookup', async () =>
{
    const original_fetch = globalThis.fetch
    globalThis.fetch = async () => { throw new Error('Unexpected remote fetch') }

    try
    {
        const html = await markdownToHtml('- Introduction!\n- Revisions')

        assert.match(html, /<li>Introduction!<\/li>/)
        assert.match(html, /<li>Revisions<\/li>/)
    }finally
    {
        globalThis.fetch = original_fetch
    }
})

test('bare YouTube links become embeds without a remote lookup', async () =>
{
    const original_fetch = globalThis.fetch
    globalThis.fetch = async () => { throw new Error('Unexpected remote fetch') }

    try
    {
        const html = await markdownToHtml('https://www.youtube.com/watch?v=4t0pzLnSWw0')

        assert.match(html, /src="https:\/\/www\.youtube\.com\/embed\/4t0pzLnSWw0"/)
        assert.match(html, /title="YouTube video player"/)
        assert.match(html, /sandbox="allow-scripts allow-same-origin allow-presentation"/)
    }finally
    {
        globalThis.fetch = original_fetch
    }
})

test('canvas directive creates a sandboxed local iframe', async () =>
{
    const html = await markdownToHtml('[canvas:/html/theme-embed-example/wave.html|Wave]')

    assert.match(html, /class="theme-canvas-embed"/)
    assert.match(html, /src="\/html\/theme-embed-example\/wave\.html"/)
    assert.match(html, /sandbox="allow-scripts"/)
    assert.match(html, /title="Wave"/)
    assert.match(html, /loading="lazy"/)
})

test('folded canvas creates an accessible page-reveal control', async () =>
{
    const html = await markdownToHtml('[fold-canvas:/html/demoscene-fire/fire.html|Fire|FIRE VIEW]')

    assert.match(html, /class="theme-fold-embed"/)
    assert.match(html, /data-fold-toggle/)
    assert.match(html, /aria-expanded="false"/)
    assert.match(html, />FIRE VIEW</)
    assert.match(html, /tabindex="-1"/)
    assert.match(html, /sandbox="allow-scripts"/)
})

test('a heading immediately after a folded canvas remains Markdown', async () =>
{
    const html = await markdownToHtml('[fold-canvas:/html/demoscene-fire/fire.html|Fire|VIEW]\n## Next section')

    assert.match(html, /<h2>Next section<\/h2>/)
    assert.doesNotMatch(html, /\n## Next section/)
})

test('folded canvases move to the document top and restore the page on close', async () =>
{
    const source = await readFile(new URL('../src/components/ThemeEmbeds.jsx', import.meta.url), 'utf8')

    assert.match(source, /document\.body\.prepend\(reveal_host\)/)
    assert.match(source, /document\.createComment\('theme-fold-panel-placeholder'\)/)
    assert.match(source, /reveal_host\.append\(panel\)/)
    assert.match(source, /placeholder\.replaceWith\(panel\)/)
    assert.match(source, /window\.scrollTo\(\{ left: 0, top: 0, behavior: 'auto' \}\)/)
    assert.match(source, /event\.key === 'Escape'/)
    assert.match(source, /record\.toggle\.focus\(\{ preventScroll: true \}\)/)
})

test('demoscene fire has no drawn UI copy and omits the fourth theme color', async () =>
{
    const source = await readFile(new URL('../public/html/demoscene-fire/fire.html', import.meta.url), 'utf8')

    assert.doesNotMatch(source, /draw__LABEL|ASCII FIRE|CLICK TO FOCUS|\[ SPACE \] BURST/)
    assert.doesNotMatch(source, /colors\[3\]|#00ff00/i)
    assert.doesNotMatch(source, /strokeRect|setLineDash|Math\.min\(150/)
    assert.match(source, /actualBoundingBoxAscent/)
    assert.match(source, /cell_width\s*=\s*Math\.max\(7, Math\.ceil\(Math\.max\(maximum_advance, ink_width\)\)\)/)
    assert.match(source, /palette\s*=\s*\[\s*cyan,\s*cyan,\s*magenta,\s*magenta,\s*yellow,\s*theme\.foreground,/)
    assert.match(source, /columns\s*=\s*Math\.max\(1, Math\.ceil\(width \/ cell_width\)\)/)
})

test('Principles uses a folded, theme-aware, always-monospace pool animation', async () =>
{
    const [markdown, pool, bridge] = await Promise.all([
        readFile(new URL('../content/general/principles.md', import.meta.url), 'utf8'),
        readFile(new URL('../public/html/water.html', import.meta.url), 'utf8'),
        readFile(new URL('../src/components/ThemeEmbeds.jsx', import.meta.url), 'utf8'),
    ])

    assert.match(markdown, /\[fold-canvas:\/html\/water\.html\|[^\]]+\|POOL VIEW\]/)
    assert.doesNotMatch(markdown, /<iframe/i)
    assert.match(pool, /professorbenjamin:theme/)
    assert.match(pool, /IosevkaTerm-Extended\.woff2/)
    assert.match(pool, /theme\.font === 'terminal'/)
    assert.match(pool, /actualBoundingBoxAscent/)
    assert.match(pool, /const cell_width = Math\.ceil\(Math\.max\(advance_width, ink_width\)\)/)
    assert.doesNotMatch(pool, /fonts\.googleapis\.com|system-ui|sans-serif|--color-02|--color-03|linear-gradient/)
    let selected_font = 'terminal'
    const styles = {
        '--bg': '#111111', '--fg': '#eeeeee',
        '--color__01': '#00ffff', '--color__02': '#ff00ff',
        '--color__03': '#ffff00', '--color__04': '#00ff00',
    }
    // Exercise the real theme bridge without mounting the React component.
    const { current__THEME, send__THEME } = runInNewContext(
        bridge.replace(/^import .+\r?\n/gm, '').replace(/^export default /m, '') +
            '\n({ current__THEME, send__THEME })',
        {
            is__GROUPboardView,
            document: {
                documentElement: {
                    classList: { contains: name => name === `font-${selected_font}` },
                },
            },
            getComputedStyle: () => ({ getPropertyValue: name => styles[name] || '' }),
        }
    )

    for(const [font, expected_pool_font] of [
        ['terminal', 'terminal'], ['iosevka', 'iosevka'],
        ['garamond', 'iosevka'], ['sans', 'iosevka'],
    ])
    {
        selected_font = font
        const theme = current__THEME()
        for(const [source, expected_font] of [
            ['/html/water.html', expected_pool_font],
            ['/api/group-board/DES4100/FALL2026/view.html', font],
        ])
        {
            const messages = []
            send__THEME({
                getAttribute: name => name === 'src' ? source : null,
                contentWindow: { postMessage: (...args) => messages.push(args) },
            }, theme)

            assert.equal(messages.length, 1, `${source}: ${font}`)
            const [message, target] = messages[0]
            assert.equal(message.type, 'professorbenjamin:theme')
            assert.equal(message.theme.font, expected_font, `${source}: ${font}`)
            assert.equal(message.theme.background, styles['--bg'])
            assert.equal(message.theme.foreground, styles['--fg'])
            assert.deepEqual(Array.from(message.theme.colors), [1, 2, 3, 4].map(index => styles[`--color__0${index}`]))
            assert.equal(target, '*')
        }
    }
})

test('folded dungeon canvas permits only the authenticated asset route', async () =>
{
    const safe = await markdownToHtml('[fold-canvas:/api/dungeon/assets/igoes-beholder/index.html|Dungeon]')
    const unsafe = await markdownToHtml('[fold-canvas:/api/dungeon/assets/../secret.html|Dungeon]')

    assert.match(safe, /src="\/api\/dungeon\/assets\/igoes-beholder\/index\.html"/)
    assert.match(safe, /sandbox="allow-scripts allow-same-origin"/)
    assert.doesNotMatch(unsafe, /<iframe/)
})

test('the dungeon render lab is natively hidden before CSS and JavaScript load', async () =>
{
    const [html, script] = await Promise.all([
        readFile(new URL('../private/dungeons/igoes-beholder/index.html', import.meta.url), 'utf8'),
        readFile(new URL('../private/dungeons/igoes-beholder/src/app.js', import.meta.url), 'utf8'),
    ])

    assert.match(html, /id="debugToggle"[^>]* hidden>/)
    assert.match(html, /id="renderDebug"[^>]* hidden>/)
    assert.match(script, /ui\.debugPanel\.hidden = !state\.debugVisible/)
    assert.match(script, /ui\.debugToggle\.hidden = !state\.debugVisible/)
})

test('theme SVG directive preserves only a safe local source', async () =>
{
    const html = await markdownToHtml('[theme-svg:/img/preview/theme-shape.svg|Shape]')

    assert.match(html, /class="theme-svg-embed"/)
    assert.match(html, /data-theme-svg-source="\/img\/preview\/theme-shape\.svg"/)
    assert.match(html, /aria-label="Shape"/)
})

test('theme directives reject parent-directory traversal', async () =>
{
    const canvas = await markdownToHtml('[canvas:/html/../secret.html]')
    const svg = await markdownToHtml('[theme-svg:/img/../secret.svg]')

    assert.doesNotMatch(canvas, /<iframe/)
    assert.doesNotMatch(svg, /data-theme-svg-source/)
})

test('theme directives reject encoded parent-directory traversal', async () =>
{
    const canvas = await markdownToHtml('[canvas:/html/%2e%2e/private.html|Unsafe]')
    const svg = await markdownToHtml('[theme-svg:/img/%252e%252e/private.svg|Unsafe]')

    assert.match(canvas, /Invalid canvas embed/)
    assert.doesNotMatch(canvas, /<iframe/)
    assert.match(svg, /Invalid theme SVG/)
    assert.doesNotMatch(svg, /data-theme-svg-source/)
})

test('raw local iframes receive the restricted local sandbox', async () =>
{
    const html = await markdownToHtml('<iframe src="/html/water.html" title="Water"></iframe>')

    assert.match(html, /sandbox="allow-scripts"/)
    assert.match(html, /referrerpolicy="no-referrer"/)
    assert.match(html, /loading="lazy"/)
})

test('YouTube iframes send origin identity required by the embedded player', async () =>
{
    const html = await markdownToHtml(
        '<iframe src="https://www.youtube.com/embed/4t0pzLnSWw0" title="Video"></iframe>'
    )

    assert.match(html, /referrerpolicy="strict-origin-when-cross-origin"/)
    assert.match(html, /sandbox="allow-scripts allow-same-origin allow-presentation"/)
    assert.doesNotMatch(html, /referrerpolicy="no-referrer"/)
})
