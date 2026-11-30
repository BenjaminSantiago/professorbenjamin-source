import { Fragment } from 'react'
import {
    assignment__BUTTONtext,
    exercise__GRADEinfo,
    project__GRADEinfo,
} from '../graderDomain.mjs'
import { student__NAME } from '../useGrader'
import ParticipationEditor from './ParticipationEditor'

function assignment__BUTTONclass(selection, type, id, student_id, is_graded)
{
    const selected = selection?.student?.id === student_id && (
        (type === 'project' && selection?.project?.id === id) ||
        (type === 'exercise' && selection?.exercise?.id === id)
    )

    return [
        'grader-assignment-button',
        selected ? 'active' : '',
        is_graded ? '' : 'ungraded',
    ].filter(Boolean).join(' ')
}

function ClassModifierEditor({ assignments, enrollment })
{
    const form = assignments.classModifierForm

    return (
        <section className = "grader-class-modifier-editor">
            <strong>Extra Credit</strong>
            {assignments.classModifiers.length === 0 ? <p>No extra credit added.</p> : (
                <ul className = "admin-nested-list">
                    {assignments.classModifiers.map(modifier => (
                        <li key = {modifier.id}>
                            <button type = "button" onClick = {() => assignments.removeClassModifier(modifier.id)} className = "admin-delete-button">X</button>
                            {modifier.points > 0 ? '+' : ''}{modifier.points}{modifier.reason ? ` — ${modifier.reason}` : ''}
                        </li>
                    ))}
                </ul>
            )}
            <div className = "grader-compact-row">
                <input type = "number" step = "0.1" placeholder = "Points" value = {form.points} onChange = {(event) => assignments.setClassModifierForm({ ...form, points: event.target.value })} className = "admin-inline-control admin-number-small" />
                <input placeholder = "Description" value = {form.reason} onChange = {(event) => assignments.setClassModifierForm({ ...form, reason: event.target.value })} className = "admin-inline-control" />
                <button type = "button" onClick = {() => assignments.addClassModifier(enrollment.id)} disabled = {!form.reason.trim() && !Number(form.points)}>Add Extra Credit</button>
            </div>
        </section>
    )
}

export default function AssignmentList({ assignments, formatScore })
{
    const { selectedClass, selectedStudent, selectedEnrollment } = assignments
    if(!selectedClass || !selectedStudent) return <section className = "grader-list"><p>No student is available for this selection.</p></section>
    const summary = selectedEnrollment ? assignments.summaryFor(selectedEnrollment.offering) : null
    const enrollments = selectedStudent.enrollments.filter(enrollment =>
        enrollment.offering.classId === selectedClass.id &&
        `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === assignments.selectedSemester
    )

    return (
        <section className = "grader-list">
            <div className = "grader-assignment-summary">
                <div className = "grader-student-strip">
                    <button type = "button" className = "grader-student-neighbor" disabled = {assignments.busy || !assignments.canMoveStudent}
                        aria-label = {`Previous student: ${student__NAME(assignments.previousStudent)}`}
                        onClick = {() => assignments.selectStudent(String(assignments.previousStudent.id))}>
                        <span aria-hidden = "true">←</span><span>{student__NAME(assignments.previousStudent)}</span>
                    </button>
                    <div className = "grader-current-student">
                        <h2>{student__NAME(selectedStudent)}</h2>
                        {summary && <p>{formatScore(summary.grade) ?? '—'}{summary.letter && ` (${summary.letter})`}</p>}
                    </div>
                    <button type = "button" className = "grader-student-neighbor" disabled = {assignments.busy || !assignments.canMoveStudent}
                        aria-label = {`Next student: ${student__NAME(assignments.nextStudent)}`}
                        onClick = {() => assignments.selectStudent(String(assignments.nextStudent.id))}>
                        <span aria-hidden = "true">→</span><span>{student__NAME(assignments.nextStudent)}</span>
                    </button>
                </div>
            </div>

            <table key = {selectedClass.id}>
                <thead><tr><th>Assignments</th></tr></thead>
                <tbody>
                    {enrollments.map(enrollment =>
                    {
                        const offering = enrollment.offering
                        const key = assignments.participationKey(selectedStudent.id, offering.id)
                        const draft = assignments.participationDrafts[key] ?? { score: 100, comment: '' }
                        const attendance = assignments.attendanceDrafts[key] ?? { latenesses: 0, absences: 0 }

                        return (
                            <Fragment key = {offering.id}>
                                {offering.gradingType === 'MIXED' && <tr><td><fieldset className = "admin-readonly-fields" disabled = {offering.completed || assignments.busy}><ParticipationEditor itemKey = {key} offering = {offering} draft = {draft} attendance = {attendance} changeParticipation = {assignments.changeParticipation} changeAttendance = {assignments.changeAttendance} saveParticipation = {assignments.saveParticipation} /></fieldset></td></tr>}
                                <tr><td>
                                    <strong>Projects</strong><br />
                                    {(assignments.projectsByOffering[offering.id] || []).map(project =>
                                    {
                                        const info = project__GRADEinfo(project, selectedStudent.id)
                                        return <button disabled = {assignments.busy} type = "button" key = {project.id} className = {assignment__BUTTONclass(assignments.selection, 'project', project.id, selectedStudent.id, info.isGraded)} onClick = {() => assignments.selectProject(selectedStudent, project, offering)}>{assignment__BUTTONtext(project.name, info)}</button>
                                    })}
                                </td></tr>
                                <tr><td>
                                    <strong>Exercises</strong><br />
                                    {(assignments.exercisesByOffering[offering.id] || []).map(exercise =>
                                    {
                                        const info = exercise__GRADEinfo(exercise, selectedStudent.id)
                                        return <button disabled = {assignments.busy} type = "button" key = {exercise.id} className = {assignment__BUTTONclass(assignments.selection, 'exercise', exercise.id, selectedStudent.id, info.isGraded)} onClick = {() => assignments.selectExercise(selectedStudent, exercise, offering)}>{assignment__BUTTONtext(exercise.name, info)}</button>
                                    })}
                                </td></tr>
                                <tr><td><fieldset className = "admin-readonly-fields" disabled = {offering.completed || assignments.busy}><ClassModifierEditor assignments = {assignments} enrollment = {enrollment} /></fieldset></td></tr>
                            </Fragment>
                        )
                    })}
                </tbody>
            </table>
        </section>
    )
}
