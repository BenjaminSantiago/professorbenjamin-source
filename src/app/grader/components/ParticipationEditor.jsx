const ABSENCE_PENALTY = 12.5
const LATENESS_PENALTY = ABSENCE_PENALTY / 3

export default function ParticipationEditor({
    itemKey,
    offering,
    draft,
    attendance,
    changeParticipation,
    changeAttendance,
    saveParticipation,
})
{
    const penalty = (attendance.latenesses * LATENESS_PENALTY) + (attendance.absences * ABSENCE_PENALTY)
    const maximum = Math.max(0, Number((100 - penalty).toFixed(2)))

    return (
        <section className = "grader-participation-editor">
            <strong>Participation</strong>
            <div className = "grader-participation-score">
                <input
                    type = "range"
                    min = {0}
                    max = {maximum}
                    value = {draft.score}
                    onChange = {(event) => changeParticipation(itemKey, draft, { score: Number(event.target.value) })}
                />
                <span>{draft.score} / {maximum}</span>
            </div>

            <div className = "grader-attendance-controls">
                <div className = "grader-stepper">
                    <span>Unexcused Latenesses</span>
                    <button type = "button" onClick = {() => changeAttendance(itemKey, draft, 'latenesses', attendance.latenesses - 1)}>-</button>
                    <strong>{attendance.latenesses}</strong>
                    <button type = "button" onClick = {() => changeAttendance(itemKey, draft, 'latenesses', attendance.latenesses + 1)}>+</button>
                </div>
                <div className = "grader-stepper">
                    <span>Unexcused Absences</span>
                    <button type = "button" onClick = {() => changeAttendance(itemKey, draft, 'absences', attendance.absences - 1)}>-</button>
                    <strong>{attendance.absences}</strong>
                    <button type = "button" onClick = {() => changeAttendance(itemKey, draft, 'absences', attendance.absences + 1)}>+</button>
                </div>
            </div>

            <textarea
                className = "grader-participation-comment"
                placeholder = "Participation comment"
                value = {draft.comment}
                onChange = {(event) => changeParticipation(itemKey, draft, { comment: event.target.value })}
            />
            <button type = "button" onClick = {() => saveParticipation(offering, draft, attendance)}>Save Participation</button>
        </section>
    )
}
