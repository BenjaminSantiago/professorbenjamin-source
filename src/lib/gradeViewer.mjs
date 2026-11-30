import { attendance__CURRENTterm } from './attendanceOfferings.mjs'
import { class__GRADEsummary, exercise__SCORE, project__SCORE } from './grading.mjs'

function semester__RANK(semester)
{
    const seasons = { WINTER: 0, SPRING: 1, SUMMER: 2, FALL: 3 }
    return Number(semester.year) * 10 + (seasons[String(semester.season).trim().toUpperCase()] ?? 0)
}

export function gradeViewer__SEMESTERS(classes, reference_date = new Date())
{
    const current_rank = semester__RANK(attendance__CURRENTterm(reference_date))
    const semesters = new Map()

    for(const offering of classes)
    {
        const semester = offering.semester
        const key = `${String(semester.season).trim().toUpperCase()}-${semester.year}`
        if(!semesters.has(key))
        {
            semesters.set(key, {
                key,
                semester,
                isPast: semester__RANK(semester) < current_rank,
                classes: [],
            })
        }
        semesters.get(key).classes.push(offering)
    }

    return [...semesters.values()].sort((left, right) => semester__RANK(right.semester) - semester__RANK(left.semester))
}

export function gradeViewer__SUMMARY(offering)
{
    const projects = offering.projects.filter(project => project.graded)
    const exercises = offering.exercises.filter(exercise => !offering.gradesInProgress || exercise.graded)
    const assignments = [
        ...offering.projects.map(project => ({ ...project, type: 'Project' })),
        ...offering.exercises.map(exercise => ({ ...exercise, type: 'Exercise' })),
    ].filter(assignment => !offering.gradesInProgress || assignment.graded)
    const attendance = offering.attendanceSummary || offering.participation || {}
    const summary = class__GRADEsummary({
        gradingType: offering.gradingType,
        gradesInProgress: offering.gradesInProgress,
        gradingCapsEnabled: offering.gradingCapsEnabled,
        weights: offering.weights,
        projectScores: projects.map(project => project__SCORE(project.grades, project.modifiers)),
        exerciseScores: exercises.map(exercise => exercise__SCORE(exercise, exercise.maxScore, exercise.modifiers)),
        participationScore: offering.participation?.score,
        attendanceStatuses: [
            ...Array(attendance.absentUnexcused ?? attendance.absences ?? 0).fill('ABSENT_UNEXCUSED'),
            ...Array(attendance.lateUnexcused ?? attendance.latenesses ?? 0).fill('LATE_UNEXCUSED'),
        ],
        classModifiers: offering.classModifiers,
        completedAssignments: assignments,
    })

    return { ...summary, projects, exercises, assignments }
}
