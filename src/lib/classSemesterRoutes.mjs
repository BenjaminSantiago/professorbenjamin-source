export function class__SEMESTERpath(class_code, semester)
{
    return `/class/${encodeURIComponent(class_code)}/${encodeURIComponent(semester)}`
}

function rank__SEMESTER(label)
{
    const match = String(label).match(/^([A-Z]+)(\d{4})$/i)
    if(!match) return 0

    const season_rank = { WINTER: 1, SPRING: 2, SUMMER: 3, FALL: 4 }
    return (Number(match[2]) * 10) + (season_rank[match[1].toUpperCase()] || 0)
}

export function select__CLASSsemester(semester_names, requested_semester)
{
    const requested = String(requested_semester || '').toUpperCase()
    if(semester_names.includes(requested)) return requested

    return [...semester_names].sort((left, right) => rank__SEMESTER(right) - rank__SEMESTER(left))[0] || null
}
