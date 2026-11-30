const NUMBERED_TITLE = /^(\d{2,})\.\s+(.+)$/

export function split__NUMBEREDtitle(title)
{
    const match = String(title || '').match(NUMBERED_TITLE)

    return match
        ? { number: match[1], title: match[2] }
        : null
}

export function has__NUMBEREDtitles(items)
{
    return items.length > 0 && items.every(item => split__NUMBEREDtitle(item.title))
}
