const DAY = 86_400_000

export function attendance__WEEKkey(value)
{
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`)
    if(Number.isNaN(date.getTime())) return ''
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7)
    return date.toISOString().slice(0, 10)
}

export function attendance__WEEKS(meetings)
{
    if(!meetings.length) return []
    const sorted = [...meetings].sort((a, b) => String(a.date).localeCompare(String(b.date)))
    const first = attendance__WEEKkey(sorted[0].date)
    const last = attendance__WEEKkey(sorted.at(-1).date)
    if(!first || !last) return []
    const groups = []
    const by_week = new Map()
    for(const meeting of sorted)
    {
        const key = attendance__WEEKkey(meeting.date)
        if(!by_week.has(key)) by_week.set(key, [])
        by_week.get(key).push(meeting)
    }
    for(let time = Date.parse(first); time <= Date.parse(last); time += 7 * DAY)
    {
        const key = new Date(time).toISOString().slice(0, 10)
        const entries = by_week.get(key) || []
        groups.push({
            key, week: groups.length + 1, date: key,
            end: new Date(time + 6 * DAY).toISOString().slice(0, 10),
            meetings: entries, count: entries.length,
            exception_only: entries.length > 0 && entries.every(item => item.kind !== 'CLASS'),
        })
    }
    return groups
}

export function attendance__CURRENTweek(groups, now = new Date())
{
    if(!groups.length) return -1
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now).map(part => [part.type, part.value]))
    const key = attendance__WEEKkey(`${parts.year}-${parts.month}-${parts.day}`)
    const index = groups.findIndex(group => group.key >= key)
    return index < 0 ? groups.length - 1 : index
}
