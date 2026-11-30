import { group__RELEVANTschedule } from './classRelevantDates.mjs'

const MINIMUM_WEEK = 1
const MAXIMUM_WEEK = 99

function valid__WEEK(value)
{
    return Number.isInteger(value) && value >= MINIMUM_WEEK && value <= MAXIMUM_WEEK
}

export function parse__ASSOCIATEDweeks(value)
{
    const weeks = []

    function add__WEEK(week)
    {
        const number = Number(week)
        if(valid__WEEK(number) && !weeks.includes(number)) weeks.push(number)
    }

    function parse__VALUE(entry)
    {
        if(Array.isArray(entry))
        {
            entry.forEach(parse__VALUE)
            return
        }

        if(typeof entry === 'number')
        {
            add__WEEK(entry)
            return
        }

        const source = String(entry ?? '').trim()
        if(!source) return

        const without_ranges = source.replace(/(\d+)\s*(?:-|–|—|\.\.)\s*(\d+)/g, (match, first, last) =>
        {
            const start = Number(first)
            const end = Number(last)

            if(!valid__WEEK(start) || !valid__WEEK(end)) return match

            const direction = start <= end ? 1 : -1
            for(let week = start; week !== end + direction; week += direction) add__WEEK(week)
            return ' '
        })

        for(const match of without_ranges.matchAll(/\d+/g)) add__WEEK(match[0])
    }

    parse__VALUE(value)
    return weeks.sort((left, right) => left - right)
}

export function has__ASSOCIATEDweekZero(value)
{
    if(Array.isArray(value)) return value.some(has__ASSOCIATEDweekZero)
    if(typeof value === 'number') return value === 0

    const source = String(value ?? '').trim()
    if(!source) return false

    return Array.from(source.matchAll(/\d+/g), match => Number(match[0])).includes(0)
}

export function sort__WEEKitems(items)
{
    return items.map((item, index) => ({ item, index })).sort((left, right) =>
    {
        const left_type = String(left.item?.type || '').trim().toLowerCase()
        const right_type = String(right.item?.type || '').trim().toLowerCase()
        const left_is_homework = left_type === 'hw' || left_type === 'homework'
        const right_is_homework = right_type === 'hw' || right_type === 'homework'

        if(left_is_homework !== right_is_homework) return left_is_homework ? 1 : -1
        return left.index - right.index
    }).map(entry => entry.item)
}

export function group__WEEKitems(items)
{
    const week_map = new Map()

    function add__ITEM(week, item)
    {
        if(!week_map.has(week)) week_map.set(week, [])
        week_map.get(week).push(item)
    }

    for(const item of Array.isArray(items) ? items : [])
    {
        const relevant_schedule = item.schedule || []
        const relevant_details = group__RELEVANTschedule(relevant_schedule, 'detail')

        if(relevant_schedule.length > 0)
        {
            relevant_details.forEach((group, index) => add__ITEM(group.week, {
                ...item,
                contentKey : `${item.slug}--relevant-detail-${group.week}-${index}`,
                description: null,
                descriptions: group.descriptions,
            }))

            const detailed_weeks = new Set(relevant_details.map(group => group.week))
            for(const week of parse__ASSOCIATEDweeks(item.associatedWeeks))
            {
                if(!detailed_weeks.has(week)) add__ITEM(week, item)
            }
            continue
        }

        const item_weeks = Array.isArray(item.weeks) && item.weeks.length > 0
            ? item.weeks
            : Number.isFinite(item.week) ? [item.week] : ['other']

        for(const week of item_weeks) add__ITEM(week, item)
    }

    return week_map
}
