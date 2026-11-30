import { date__INtimezone } from './classCurrentWeek.mjs'

export function attendance__CURRENTterm(reference_date = new Date())
{
    const [year, month] = date__INtimezone(reference_date, 'America/New_York').split('-').map(Number)

    return { season: month >= 8 ? 'FALL' : 'SPRING', year }
}

export function attendance__CURRENTOfferings(offerings, reference_date = new Date())
{
    const current_term = attendance__CURRENTterm(reference_date)
    const current_offerings = (Array.isArray(offerings) ? offerings : []).filter(offering =>
        Number(offering?.semester?.year) === current_term.year &&
        String(offering?.semester?.season || '').trim().toUpperCase() === current_term.season
    )

    return current_offerings.sort((left, right) =>
        String(left.class?.course_num || '').localeCompare(String(right.class?.course_num || ''), 'en', { numeric: true }) ||
        String(left.class?.name || '').localeCompare(String(right.class?.name || ''), 'en', { numeric: true })
    )
}
