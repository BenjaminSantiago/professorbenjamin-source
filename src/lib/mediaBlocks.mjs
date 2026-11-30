const DEFAULT_HEIGHT = { gallery: '220px', lightbox: 'auto', carousel: '420px' }

function dimension(value, fallback, allow_auto = false)
{
    const text = String(value ?? '').trim().toLowerCase()
    if(allow_auto && text === 'auto') return text
    const match = text.match(/^(\d+(?:\.\d+)?)(px|rem|em|%|vw|vh|dvh|ch)?$/)
    if(!match || Number(match[1]) <= 0 || Number(match[1]) > 10000) return fallback
    return `${match[1]}${match[2] || 'px'}`
}

function number(value, fallback, minimum, maximum)
{
    if(value === undefined || value === '' || !Number.isFinite(Number(value))) return fallback
    return Math.max(minimum, Math.min(maximum, Number(value)))
}

function boolean(value, fallback)
{
    if(value === undefined) return fallback
    if(/^(true|yes|1)$/i.test(String(value))) return true
    if(/^(false|no|0)$/i.test(String(value))) return false
    return fallback
}

export function parse__MEDIAattributes(source = '')
{
    const attributes = Object.create(null)
    const pattern = /([a-z][a-z-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/gi
    for(const match of source.matchAll(pattern))
    {
        attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4]
    }
    return attributes
}

export function media__OPTIONS(kind, attributes = {})
{
    return {
        width: dimension(attributes.width, '100%'),
        height: dimension(attributes.height, DEFAULT_HEIGHT[kind] || 'auto', true),
        columns: Math.round(number(attributes.columns, 3, 1, 6)),
        gap: number(attributes.gap, 12, 0, 48),
        transition: number(attributes.transition, 250, 0, 5000),
        interval: number(attributes.interval, 5000, 1000, 60000),
        autoplay: boolean(attributes.autoplay, false),
        loop: boolean(attributes.loop, true),
        fit: ['contain', 'cover'].includes(attributes.fit) ? attributes.fit : kind === 'gallery' ? 'cover' : 'contain',
        label: String(attributes.label || (kind === 'carousel' ? 'Image carousel' : kind === 'gallery' ? 'Image gallery' : 'Images')).slice(0, 160),
    }
}

export function media__INDEX(index, count, loop = true)
{
    if(count <= 0) return 0
    return loop ? ((index % count) + count) % count : Math.max(0, Math.min(count - 1, index))
}

export function media__SWIPE(start, end)
{
    if(!start || !end) return 0
    const x = end.x - start.x
    const y = end.y - start.y
    return Math.abs(x) >= 40 && Math.abs(x) > Math.abs(y) * 1.3 ? (x < 0 ? 1 : -1) : 0
}
