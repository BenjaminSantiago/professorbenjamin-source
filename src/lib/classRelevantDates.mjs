const RELEVANT_DATES_HEADING = /^##\s+relev(?:a|e)nt\s+dates?\s*#*\s*$/i
const HOMEWORK_HEADING = /^##\s+homework\s*#*\s*$/i
const NEXT_LEVEL_TWO_HEADING = /^##(?:\s|$)/
const WEEK_HEADING = /^(?:#{3,6}\s+|[-*+]\s+)?(?:[*_]{1,2})?week\s+0*(\d{1,2})\b/i
const LIST_ITEM = /^(\s*)[-*+]\s+(.+)$/
const HOMEWORK_PREFIX = /^(?:#{1,6}\s*)?(?:[*_]{1,2})?(?:hw|homework|for\s+homework|work)(?:[*_]{1,2})?(?:\s*(?:->|→|:|—|–|-)+\s*|\s*$)/i
const HOMEWORK_SECTION_LABEL = /^(?:#{1,6}\s*)?(?:homework|work)\s*#*\s*$/i
const WEEK_DATE_HEADING = /^(#{3,6}\s+(?:[*_]{1,2})?week\s+0*(\d{1,2})(?:[*_]{1,2})?)(.*)$/i
const WRITTEN_DATE = /\b\d{1,2}\/\d{1,2}\/\d{4}\b/
const TRAILING_SEPARATOR = /^\s*(?:(?:->)|→|:|—|–|-)+\s*$/

function text__FROMmarkdown(value)
{
    return String(value)
        .replace(/!?(?:\[([^\]]+)\])\([^\)]+\)/g, '$1')
        .replace(/[`*_~]/g, '')
        .replace(/\s+#+\s*$/, '')
        .trim()
}

export function parse__RELEVANTdates(markdown)
{
    const lines = String(markdown || '').split(/\r?\n/)
    const heading_index = lines.findIndex(line =>
        RELEVANT_DATES_HEADING.test(line.trim()) || HOMEWORK_HEADING.test(line.trim()))
    if(heading_index < 0) return []
    const homework_root = HOMEWORK_HEADING.test(lines[heading_index].trim())

    const entries = []
    let current_week = null
    let homework_parent_indent = null
    let homework_section = homework_root

    for(let index = heading_index + 1; index < lines.length; index += 1)
    {
        const line = lines[index]
        const trimmed = line.trim()
        if(current_week != null && HOMEWORK_SECTION_LABEL.test(trimmed))
        {
            homework_parent_indent = null
            homework_section = true
            continue
        }
        if(NEXT_LEVEL_TWO_HEADING.test(trimmed)) break

        const week_match = trimmed.match(WEEK_HEADING)
        if(week_match)
        {
            current_week = Number(week_match[1])
            homework_parent_indent = null
            homework_section = homework_root
            continue
        }

        if(current_week == null) continue
        const item_match = line.match(LIST_ITEM)
        if(!item_match)
        {
            if(trimmed)
            {
                homework_parent_indent = null
                homework_section = homework_root
            }
            continue
        }

        const indent = item_match[1].replace(/\t/g, '    ').length
        const raw_description = item_match[2].trim()
        if(homework_parent_indent != null && indent <= homework_parent_indent)
        {
            homework_parent_indent = null
        }

        const has_homework_prefix = HOMEWORK_PREFIX.test(raw_description)
        const description = text__FROMmarkdown(raw_description.replace(HOMEWORK_PREFIX, ''))
        if(has_homework_prefix) homework_parent_indent = indent
        if(!description) continue

        entries.push({
            week       : current_week,
            kind       : has_homework_prefix || homework_parent_indent != null || homework_section ? 'hw' : 'detail',
            description,
        })
    }

    return entries
}

export function group__RELEVANTschedule(schedule, kind)
{
    const groups = new Map()

    for(const entry of Array.isArray(schedule) ? schedule : [])
    {
        if(entry?.kind !== kind) continue

        const week = Number(entry.week)
        const description = String(entry.description || '').trim()
        if(!Number.isInteger(week) || !description) continue

        if(!groups.has(week)) groups.set(week, [])
        groups.get(week).push(description)
    }

    return Array.from(groups, ([week, descriptions]) => ({ week, descriptions }))
}

function parse__STARTdate(value)
{
    const source = String(value || '').trim()
    const plain_date = source.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    const date = plain_date
        ? new Date(Date.UTC(Number(plain_date[1]), Number(plain_date[2]) - 1, Number(plain_date[3])))
        : new Date(value)

    return Number.isNaN(date.getTime()) ? null : date
}

function format__DATE(date)
{
    return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}/${date.getUTCFullYear()}`
}

export function populate__RELEVANTdateHeadings(markdown, start_date)
{
    const start = parse__STARTdate(start_date)
    if(!start) return String(markdown || '')

    let inside_relevant_dates = false

    return String(markdown || '').split(/\r?\n/).map(line =>
    {
        const trimmed = line.trim()
        if(RELEVANT_DATES_HEADING.test(trimmed) || HOMEWORK_HEADING.test(trimmed))
        {
            inside_relevant_dates = true
            return line
        }
        if(inside_relevant_dates && NEXT_LEVEL_TWO_HEADING.test(trimmed))
        {
            inside_relevant_dates = false
            return line
        }
        if(!inside_relevant_dates) return line

        const match = line.match(WEEK_DATE_HEADING)
        if(!match || WRITTEN_DATE.test(match[3])) return line

        const date = new Date(start)
        date.setUTCDate(date.getUTCDate() + ((Number(match[2]) - 1) * 7))
        const suffix = TRAILING_SEPARATOR.test(match[3]) ? '' : match[3]
        return `${match[1]} (${format__DATE(date)})${suffix}`
    }).join('\n')
}
