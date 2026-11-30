import { parse__ASSOCIATEDweeks } from './classContentWeeks.mjs'

const PAGE_SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

function content__HREF(entry, class_code, semester)
{
    const page = String(entry?.page ?? entry?.pageSlug ?? entry?.page_slug ?? '').trim()
    if(page && PAGE_SLUG.test(page)) return `/class/${class_code}/${semester}/${page}`

    const url = String(entry?.url ?? '').trim()
    if(/^https:\/\/[^\s]+$/i.test(url) || /^\/(?!\/)/.test(url)) return url

    return null
}

function content__BADGES(entry, defaults = [])
{
    const values = Array.isArray(entry?.badges)
        ? entry.badges
        : String(entry?.badges ?? entry?.badge ?? '').split(',')

    return Array.from(new Set([
        ...defaults,
        ...values.map(value => String(value).trim().toLowerCase()).filter(Boolean),
    ]))
}

function normalize__WEEKLYitems(entries, class_code, semester, options = {})
{
    if(!Array.isArray(entries)) return []

    return entries.flatMap((entry, index) =>
    {
        if(!entry || typeof entry !== 'object') return []

        const title = String(entry.title ?? entry.name ?? '').trim()
        if(!title) return []

        const weeks = parse__ASSOCIATEDweeks(entry.weeks ?? entry.week)
        const description = String(entry.description ?? '').trim()
        const raw_type = String(options.type ?? entry.category ?? entry.type ?? 'class').trim().toLowerCase()
        const type = raw_type === 'homework' ? 'hw' : raw_type || 'class'

        return [{
            contentKey : `${options.keyPrefix || 'class-weekly-content'}-${index}`,
            title,
            slug       : '',
            type,
            week       : weeks[0],
            weeks,
            schedule   : [],
            description,
            badges     : content__BADGES(entry, options.badges),
            searchText : `${type} ${title} ${description}`.trim(),
            href       : content__HREF(entry, class_code, semester),
            weeklyOnly : true,
        }]
    })
}

export function normalize__CLASShomework(homework, class_code, semester)
{
    return normalize__WEEKLYitems(homework, class_code, semester, {
        type     : 'hw',
        badges   : ['hw'],
        keyPrefix: 'class-homework',
    })
}

export function normalize__CLASSweeklyContent(content, class_code, semester)
{
    return normalize__WEEKLYitems(content, class_code, semester)
}
