const completion__TIME = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    timeZone: 'America/New_York',
})

function completion__DATE(value)
{
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
}

export default function DungeonCompletions({ campaign })
{
    const enrollments = Array.isArray(campaign?.offering?.enrollments) ? campaign.offering.enrollments : []
    const students = [...new Map(enrollments
        .filter(item => item?.student?.id)
        .map(item => [item.student.id, item.student])).values()]
        .sort((left, right) => `${left.last_name || ''} ${left.first_name || ''}`.localeCompare(`${right.last_name || ''} ${right.first_name || ''}`))
    const roster_ids = new Set(students.map(student => student.id))
    const chambers = (Array.isArray(campaign?.chambers) ? campaign.chambers : []).filter(Boolean)
        .map(chamber => ({
            ...chamber,
            completions: new Map((Array.isArray(chamber.responses) ? chamber.responses : [])
                .filter(response => roster_ids.has(response?.studentId) && response.completedAt)
                .map(response => [response.studentId, response.completedAt])),
        }))

    return (
        <section className = "admin-card" aria-labelledby = "dungeon-completions-title">
            <h2 id = "dungeon-completions-title">Dungeon completions</h2>
            {!campaign ? <p>Choose a campaign to view student completions.</p> :
                students.length === 0 ? <p>No students are enrolled in this class offering.</p> :
                chambers.length === 0 ? <p>This campaign has no chambers yet.</p> : (
                    <>
                        <div className = "admin-table-wrap">
                            <table aria-label = {`${campaign.name || 'Dungeon'} student completions`}>
                                <thead>
                                    <tr>
                                        <th scope = "col">Student</th>
                                        {chambers.map(chamber => (
                                            <th scope = "col" key = {chamber.id}>
                                                {chamber.title}
                                                <br /><small>{chamber.completions.size} / {students.length} completed</small>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {students.map(student => (
                                        <tr key = {student.id}>
                                            <td>{[student.first_name, student.last_name].filter(Boolean).join(' ') || 'Unnamed student'}</td>
                                            {chambers.map(chamber =>
                                            {
                                                const completed_at = chamber.completions.get(student.id)
                                                const date = completed_at ? completion__DATE(completed_at) : null
                                                return <td key = {chamber.id}>
                                                    {completed_at ? <>
                                                        <strong>Completed</strong><br />
                                                        <small>{date
                                                            ? <time dateTime = {date.toISOString()}>{completion__TIME.format(date)}</time>
                                                            : 'Completion time unavailable'}</small>
                                                    </> : 'Not yet completed'}
                                                </td>
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
        </section>
    )
}
