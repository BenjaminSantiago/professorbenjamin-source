import path from 'node:path'

const CONTENT_SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/

export function is__SAFEcontentSegment(value)
{
    return typeof value === 'string' &&
        CONTENT_SEGMENT.test(value) &&
        !value.includes('..')
}

export function resolve__CONTENTpath(content_root, ...segments)
{
    if(segments.length === 0 || segments.some(segment => !is__SAFEcontentSegment(segment)))
    {
        return null
    }

    const root = path.resolve(content_root)
    const target = path.resolve(root, ...segments)
    const prefix = `${root}${path.sep}`

    return target.startsWith(prefix) ? target : null
}
