const SEASON_ORDER = { winter: 1, spring: 2, summer: 3, fall: 4, autumn: 4 }

export function compare__OFFERINGS(left, right)
{
    return Number(right.semester.year) - Number(left.semester.year) ||
        (SEASON_ORDER[right.semester.season.trim().toLowerCase()] || 0) -
        (SEASON_ORDER[left.semester.season.trim().toLowerCase()] || 0) ||
        left.class.course_num.localeCompare(right.class.course_num, undefined, { numeric: true }) ||
        left.class.name.localeCompare(right.class.name)
}

export function default__OFFERING(offerings)
{
    const sorted = [...offerings].sort(compare__OFFERINGS)
    return sorted.find(offering => !offering.completed) || sorted[0]
}
