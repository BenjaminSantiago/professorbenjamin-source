import { media__OPTIONS, parse__MEDIAattributes } from './mediaBlocks.mjs'

function element(tagName, properties, children = [])
{
    return { type: 'element', tagName, properties, children }
}

function paragraph(children)
{
    return element('p', {}, children)
}

function literal(marker)
{
    return paragraph([{ type: 'text', value: marker.raw }])
}

function tokenize(node)
{
    if(node.type !== 'element' || node.tagName !== 'p') return [node]
    const tokens = []
    let children = []
    function flush()
    {
        if(children.some(child => child.type !== 'text' || child.value.trim())) tokens.push(paragraph(children))
        children = []
    }

    for(const child of node.children)
    {
        if(child.type !== 'text')
        {
            children.push(child)
            continue
        }
        let position = 0
        const pattern = /\[(\/)?(gallery|lightbox|carousel)(?:\s+([^\]\n]*))?\]/gi
        for(const match of child.value.matchAll(pattern))
        {
            if(match.index > position) children.push({ type: 'text', value: child.value.slice(position, match.index) })
            flush()
            tokens.push({ type: 'media-marker', kind: match[2].toLowerCase(), closing: Boolean(match[1]), attributes: match[3] || '', raw: match[0] })
            position = match.index + match[0].length
        }
        if(position < child.value.length) children.push({ type: 'text', value: child.value.slice(position) })
    }
    flush()
    return tokens
}

function make__BLOCK(marker, nodes)
{
    const images = []
    function extract(node, link)
    {
        if(node.type === 'element' && node.tagName === 'img' && node.properties?.src)
        {
            const image = { ...node, properties: { ...node.properties, loading: 'lazy', decoding: 'async' } }
            const full_source = /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(link || '') ? link : image.properties.src
            images.push(element('a', {
                className: ['media-item'], href: full_source, dataMediaOpen: '',
                ariaHasPopup: 'dialog', ariaLabel: `Open image: ${image.properties.alt || `Image ${images.length + 1}`}`,
            }, [image]))
            return null
        }
        if(node.children)
        {
            const children = node.children.map(child => extract(child, node.tagName === 'a' ? node.properties?.href : link)).filter(Boolean)
            if(!children.some(child => child.type !== 'text' || child.value.trim())) return null
            return { ...node, children }
        }
        return node
    }

    const notes = nodes.map(node => extract(node)).filter(Boolean)
    if(!images.length) return null
    const options = media__OPTIONS(marker.kind, parse__MEDIAattributes(marker.attributes))
    const style = [
        `--media-width:${options.width}`, `--media-height:${options.height}`,
        `--media-columns:${options.columns}`, `--media-mobile-columns:${Math.min(2, options.columns)}`,
        `--media-gap:${options.gap}px`, `--media-transition:${options.transition}ms`, `--media-fit:${options.fit}`,
    ].join(';')
    const items = element('div', { className: [marker.kind === 'carousel' ? 'media-track' : 'media-items'] }, images)
    return element('div', {
        className: ['media-block', `media-${marker.kind}`], dataMediaKind: marker.kind,
        dataMediaOptions: JSON.stringify(options), style, role: 'group', ariaLabel: options.label,
    }, [marker.kind === 'carousel' ? element('div', { className: ['media-viewport'] }, [items]) : items, ...notes])
}

// Runs after sanitization: only validated options and trusted markup are added.
// Parsing the tree keeps examples in inline code and fenced code blocks literal.
export default function markdown__MEDIABlocks()
{
    return tree =>
    {
        function visit(parent)
        {
            if(!parent.children || ['pre', 'code'].includes(parent.tagName)) return
            parent.children.forEach(visit)
            const tokens = parent.children.flatMap(tokenize)
            const output = []
            for(let index = 0; index < tokens.length; index += 1)
            {
                const token = tokens[index]
                if(token.type !== 'media-marker')
                {
                    output.push(token)
                    continue
                }
                const end = token.closing ? -1 : tokens.findIndex((candidate, position) => position > index && candidate.type === 'media-marker')
                const closing = tokens[end]
                if(closing?.closing && closing.kind === token.kind)
                {
                    const block = make__BLOCK(token, tokens.slice(index + 1, end))
                    if(block)
                    {
                        output.push(block)
                        index = end
                        continue
                    }
                }
                output.push(literal(token))
            }
            parent.children = output
        }
        visit(tree)
    }
}
