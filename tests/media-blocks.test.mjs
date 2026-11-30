import test from 'node:test'
import assert from 'node:assert/strict'
import { markdownToHtml } from '../src/lib/markdownToHtml.js'
import { media__INDEX, media__OPTIONS, media__SWIPE, parse__MEDIAattributes } from '../src/lib/mediaBlocks.mjs'

test('gallery groups Markdown images, keeps full-size links, and preserves following headings', async () =>
{
    const html = await markdownToHtml('[gallery columns=2 height=180px transition=400]\n\n![First](/img/a.jpg "Caption")\n\n[![Second](/img/thumb.png)](/img/full.png)\n\n[/gallery]\n\n## After')
    assert.match(html, /data-media-kind="gallery"/)
    assert.equal((html.match(/data-media-open/g) || []).length, 2)
    assert.match(html, /href="\/img\/full.png"/)
    assert.match(html, /--media-columns:2/)
    assert.match(html, /--media-height:180px/)
    assert.match(html, /--media-transition:400ms/)
    assert.match(html, /<h2>After<\/h2>/)
    assert.doesNotMatch(html, /\[\/?gallery/)
})

test('single-image inline lightbox and raw image markup work', async () =>
{
    const inline = await markdownToHtml('[lightbox]![One](/one.jpg)[/lightbox]')
    const raw = await markdownToHtml('[lightbox]\n\n<img src="/two.png" alt="Two">\n\n[/lightbox]')
    assert.match(inline, /data-media-kind="lightbox"/)
    assert.match(inline, /aria-haspopup="dialog"/)
    assert.match(raw, /data-media-open/)
})

test('carousel has sliding markup, validated configuration, and a usable no-script image link', async () =>
{
    const html = await markdownToHtml('[carousel width="720px" autoplay=true interval=3000 loop=false]\n\n![One](/one.jpg)\n![Two](/two.jpg)\n\n[/carousel]')
    assert.match(html, /class="media-viewport"/)
    assert.match(html, /class="media-track"/)
    assert.match(html, /href="\/one.jpg"/)
    assert.match(html, /--media-width:720px/)
    assert.match(html, /&#x22;autoplay&#x22;:true/)
    assert.match(html, /&#x22;loop&#x22;:false/)
})

test('examples, unmatched delimiters, and non-image content stay readable', async () =>
{
    const html = await markdownToHtml('`[gallery]`\n\n```markdown\n[gallery]\n![Example](/a.jpg)\n[/gallery]\n```\n\n[lightbox]\n\nKeep this text.\n\n[/lightbox]\n\n[gallery]\n\n![Unclosed](/b.jpg)')
    assert.doesNotMatch(html, /data-media-kind/)
    assert.match(html, /Keep this text\./)
    assert.match(html, /alt="Unclosed"/)
})

test('blocks retain captions and do not reintroduce unsafe image URLs or event handlers', async () =>
{
    const html = await markdownToHtml('[gallery width="1px;position:fixed" label="Hello"]\n\n<img src="javascript:alert(1)" onerror="alert(2)">\n\n![Safe](/safe.png)\n\nA description.\n\n[/gallery]')
    assert.doesNotMatch(html, /javascript:|onerror|position:fixed/)
    assert.match(html, /--media-width:100%/)
    assert.match(html, /A description\./)
})

test('media options have defaults and reject CSS injection and non-finite timing values', () =>
{
    const defaults = media__OPTIONS('gallery')
    assert.equal(defaults.transition, 250)
    assert.equal(defaults.columns, 3)
    assert.equal(defaults.autoplay, false)
    const options = media__OPTIONS('carousel', parse__MEDIAattributes('width="calc(1px);color:red" height=240 transition=Infinity interval=0 columns=100 gap=-4 label="My slides" loop=no'))
    assert.equal(options.width, '100%')
    assert.equal(options.height, '240px')
    assert.equal(options.transition, 250)
    assert.equal(options.interval, 1000)
    assert.equal(options.columns, 6)
    assert.equal(options.gap, 0)
    assert.equal(options.label, 'My slides')
    assert.equal(options.loop, false)
})

test('navigation wraps within each group or stops at its endpoints', () =>
{
    assert.equal(media__INDEX(-1, 3), 2)
    assert.equal(media__INDEX(3, 3), 0)
    assert.equal(media__INDEX(-1, 3, false), 0)
    assert.equal(media__INDEX(3, 3, false), 2)
    assert.equal(media__INDEX(1, 0), 0)
})

test('mobile gestures distinguish horizontal swipes from scrolling and taps', () =>
{
    const start = { x: 100, y: 100 }
    assert.equal(media__SWIPE(start, { x: 20, y: 112 }), 1)
    assert.equal(media__SWIPE(start, { x: 180, y: 112 }), -1)
    assert.equal(media__SWIPE(start, { x: 90, y: 105 }), 0)
    assert.equal(media__SWIPE(start, { x: 40, y: 210 }), 0)
})
