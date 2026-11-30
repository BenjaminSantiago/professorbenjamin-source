import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import remarkEmbedder from '@remark-embedder/core'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import { defaultSchema } from 'hast-util-sanitize'
import rehypeHighlight from 'rehype-highlight'
import rehypeStringify from 'rehype-stringify'
import markdownMediaBlocks from './markdownMedia.mjs'
import { is__GROUPboardView } from './groupBoardEmbed.mjs'

const remark_embedder = remarkEmbedder.default || remarkEmbedder

function get__YOUTUBEvideo(value)
{
  try
  {
    const url = new URL(String(value))
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    let id = ''

    if(host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || ''
    if(host === 'youtube.com' || host === 'm.youtube.com')
    {
      if(url.pathname === '/watch') id = url.searchParams.get('v') || ''
      else if(/^\/(?:embed|shorts)\//.test(url.pathname)) id = url.pathname.split('/')[2] || ''
    }

    if(!/^[A-Za-z0-9_-]{6,}$/.test(id)) return null

    const start = Number(url.searchParams.get('start') || url.searchParams.get('t'))
    return {
      id,
      start: Number.isInteger(start) && start > 0 ? start : null,
    }
  }catch
  {
    return null
  }
}

const youtube_transformer = {
  name: 'local-youtube',
  shouldTransform(value)
  {
    return Boolean(get__YOUTUBEvideo(value))
  },
  getHTML(value)
  {
    const video = get__YOUTUBEvideo(value)
    if(!video) return null

    const query = video.start ? `?start=${video.start}` : ''
    return `<iframe src="https://www.youtube.com/embed/${video.id}${query}" title="YouTube video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
  },
}

// Allow YouTube <iframe>, and keep highlight.js classes
const schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames || []), 'iframe', 'button'],
  attributes: {
    ...defaultSchema.attributes,
    // allow safe iframe attrs (YouTube only)
    iframe: [
     [
    'src',
    /^(https:\/\/(www\.)?youtube\.com\/embed\/[-\w]+(\?[\w=&-]+)?|\/html\/.+\.html|\/api\/dungeon\/assets\/.+\.html|\/api\/group-board\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,64}\/view\.html)$/
    ],
      'sandbox', 'style', 'allow', 'allowfullscreen', 'title', 'width', 'height', 'frameborder', 'className', 'loading', 'tabIndex'
    ],
    div: [
      ...(defaultSchema.attributes?.div || []),
      'className', 'id', 'dataFoldEmbed', 'dataFoldPanel', 'ariaHidden',
    ],
    button: [
      ...(defaultSchema.attributes?.button || []),
      'type', 'className', 'dataFoldToggle', 'ariaExpanded', 'ariaControls',
    ],
    span: [
      ...(defaultSchema.attributes?.span || []),
      'className', 'role', 'ariaLabel', 'dataThemeSvgSource',
    ],
  },
}

function escape__ATTRIBUTE(value)
{
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function safe__LOCALasset(value, prefix, extension)
{
  const source = String(value || '').trim()
  if(!source.startsWith('/') || source.startsWith('//') || source.includes('\\')) return null

  let decoded_path = source

  try
  {
    for(let pass = 0; pass < 3; pass++)
    {
      const next_path = decodeURIComponent(decoded_path)
      if(next_path === decoded_path) break
      decoded_path = next_path
    }

    const decoded_segments = decoded_path.split('/')
    if(decoded_segments.some(segment => segment === '..' || segment === '.')) return null

    const parsed = new URL(decoded_path, 'https://local.invalid')
    if(parsed.origin !== 'https://local.invalid' || parsed.search || parsed.hash) return null
    decoded_path = parsed.pathname
  }catch
  {
    return null
  }

  if(!decoded_path.startsWith(prefix) || !decoded_path.toLowerCase().endsWith(extension)) return null

  return source
}

function secure__IFRAMES()
{
  return tree =>
  {
    function visit(node)
    {
      if(node?.type === 'element' && node.tagName === 'iframe')
      {
        const source = String(node.properties?.src || '')
        const is_board = is__GROUPboardView(source)
        const is_local = source.startsWith('/html/') || source.startsWith('/api/dungeon/assets/') || is_board
        const is_dungeon = source.startsWith('/api/dungeon/assets/')

        node.properties = {
          ...node.properties,
          loading       : 'lazy',
          referrerPolicy: is_local
            ? 'no-referrer'
            : 'strict-origin-when-cross-origin',
          sandbox       : is_board
            ? ['allow-scripts', 'allow-same-origin', 'allow-forms', 'allow-modals', 'allow-top-navigation-by-user-activation']
            : is_local
            ? is_dungeon
              // The protected document and every relative CSS/JS/image request
              // must retain the signed-in user's same-origin session.
              ? ['allow-scripts', 'allow-same-origin']
              : ['allow-scripts']
            : ['allow-scripts', 'allow-same-origin', 'allow-presentation'],
        }
      }

      node?.children?.forEach(visit)
    }

    visit(tree)
  }
}

function expand__THEMEembeds(markdown)
{
  let fold_index = 0

  return markdown
    .replace(/^\[fold-canvas:([^\]|]+)(?:\|([^\]|]+))?(?:\|([^\]]+))?\][ \t]*$/gim, (_, raw_source, raw_title, raw_label) =>
    {
      const source = safe__LOCALasset(raw_source, '/html/', '.html') ||
        safe__LOCALasset(raw_source, '/api/dungeon/assets/', '.html') ||
        (is__GROUPboardView(raw_source.trim()) ? raw_source.trim() : null)
      if(!source) return '> Invalid folded canvas. Use a local HTML, dungeon asset, or project board view path.'

      fold_index += 1
      const id = `theme-fold-panel-${fold_index}`
      const title = escape__ATTRIBUTE(raw_title?.trim() || 'Interactive canvas')
      const label = escape__ATTRIBUTE(raw_label?.trim() || 'Open interactive view')

      return `<div class="theme-fold-embed" data-fold-embed><button class="theme-fold-toggle" type="button" data-fold-toggle aria-expanded="false" aria-controls="${id}"><span>${label}</span><span class="theme-fold-symbol" aria-hidden="true">+</span></button><div id="${id}" class="theme-fold-panel" data-fold-panel aria-hidden="true"><div class="theme-fold-panel-inner"><iframe class="theme-canvas-embed" src="${escape__ATTRIBUTE(source)}" sandbox="allow-scripts" title="${title}" loading="lazy" tabindex="-1"></iframe></div></div></div>\n`
    })
    .replace(/^\[canvas:([^\]|]+)(?:\|([^\]]+))?\][ \t]*$/gim, (_, raw_source, raw_title) =>
    {
      const source = safe__LOCALasset(raw_source, '/html/', '.html')
      if(!source) return '> Invalid canvas embed. Use a local `/html/.../*.html` path.'
      const title = escape__ATTRIBUTE(raw_title?.trim() || 'Interactive canvas')
      return `<iframe class="theme-canvas-embed" src="${escape__ATTRIBUTE(source)}" sandbox="allow-scripts" title="${title}" loading="lazy"></iframe>\n`
    })
    .replace(/^\[theme-svg:([^\]|]+)(?:\|([^\]]+))?\][ \t]*$/gim, (_, raw_source, raw_label) =>
    {
      const source = safe__LOCALasset(raw_source, '/', '.svg')
      if(!source) return '> Invalid theme SVG. Use a local absolute `.svg` path.'
      const label = escape__ATTRIBUTE(raw_label?.trim() || 'Illustration')
      return `<span class="theme-svg-embed" data-theme-svg-source="${escape__ATTRIBUTE(source)}" role="img" aria-label="${label}"></span>\n`
    })
}

export async function markdownToHtml(markdown) {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)

    // Convert bare YouTube links without depending on a remote oEmbed registry.
    .use(remark_embedder, { transformers: [youtube_transformer] })

    // ② Move to HAST, letting raw HTML pass through
    .use(remarkRehype, { allowDangerousHtml: true })

    // ③ Parse raw HTML into the tree (including the iframe from step ①)
    .use(rehypeRaw)

    // ④ Sanitize (whitelist iframe + highlight classes)
    .use(rehypeSanitize, schema)

    .use(markdownMediaBlocks)

    // Enforce a sandbox even for raw HTML and oEmbed iframes.
    .use(secure__IFRAMES)

    // ⑤ Syntax highlighting (adds class names we just allowed)
    .use(rehypeHighlight)

    // ⑥ Stringify, preserving the (sanitized) HTML
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(expand__THEMEembeds(markdown))

  return String(file)
}

