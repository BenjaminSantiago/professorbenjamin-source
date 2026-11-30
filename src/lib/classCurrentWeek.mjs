const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

function date__PARTS(value)
{
    if(value instanceof Date && !Number.isNaN(value.getTime()))
    {
        return value.toISOString().slice(0, 10).split('-').map(Number)
    }

    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
    return match ? match.slice(1).map(Number) : null
}

export function date__INtimezone(date = new Date(), timezone = 'America/New_York')
{
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year    : 'numeric',
        month   : '2-digit',
        day     : '2-digit',
    }).formatToParts(date)
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]))

    return `${values.year}-${values.month}-${values.day}`
}

export function current__CLASSweek(start_date, now = new Date(), timezone = 'America/New_York')
{
    const start_parts = date__PARTS(start_date)
    const current_parts = date__PARTS(date__INtimezone(now, timezone))
    if(!start_parts || !current_parts) return null

    const start_day = Date.UTC(start_parts[0], start_parts[1] - 1, start_parts[2])
    const current_day = Date.UTC(current_parts[0], current_parts[1] - 1, current_parts[2])
    const elapsed_days = Math.floor((current_day - start_day) / DAY_IN_MILLISECONDS)

    return elapsed_days >= 0 ? Math.floor(elapsed_days / 7) + 1 : null
}
