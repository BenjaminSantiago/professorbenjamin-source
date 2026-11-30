function date__KEY(value)
{
    return new Date(value).toISOString().slice(0, 10)
}

export function attendance__REGENERATIONplan(existing_meetings, desired_dates)
{
    const desired_keys = new Set(desired_dates.map(date__KEY))
    const existing_keys = new Set(existing_meetings.map(meeting => date__KEY(meeting.date)))
    const obsolete_classes = existing_meetings.filter(meeting =>
        meeting.kind === 'CLASS' && !desired_keys.has(date__KEY(meeting.date))
    )
    const removable_ids = obsolete_classes
        .filter(meeting => (meeting.records || []).length === 0)
        .map(meeting => meeting.id)
    const preserved_ids = obsolete_classes
        .filter(meeting => (meeting.records || []).length > 0)
        .map(meeting => meeting.id)

    return {
        added_dates: desired_dates.filter(date => !existing_keys.has(date__KEY(date))),
        removable_ids,
        preserved_ids,
    }
}
