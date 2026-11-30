import {
    assignment__ISgraded,
    class__GRADEsummary,
    exercise__SCORE,
    project__SCORE,
} from '@/lib/grading.mjs'

export function format__SCORE(score)
{
    if(score == null || Number.isNaN(score)) return null
    return Number.isInteger(score) ? String(score) : score.toFixed(2)
}

export function project__GRADEinfo(project, student_id)
{
    const student_project = project.studentProjects?.find(item => item.studentId === student_id)
    const grades = project.grades?.filter(grade => grade.studentId === student_id) ?? []
    const modifiers = project.modifiers?.filter(modifier => modifier.studentId === student_id) ?? []
    const is_graded = assignment__ISgraded({ explicitlyGraded: student_project?.graded, grades, modifiers })

    return {
        completed: !!student_project?.completed,
        isGraded : is_graded,
        score    : is_graded ? project__SCORE(grades, modifiers) : null,
    }
}

export function exercise__GRADEinfo(exercise, student_id)
{
    const student_exercise = exercise.studentExercises?.find(item => item.studentId === student_id)
    const grade = exercise.grades?.find(item => item.studentId === student_id)
    const modifiers = exercise.modifiers?.filter(modifier => modifier.studentId === student_id) ?? []
    const is_graded = assignment__ISgraded({ grades: grade ? [grade] : [], modifiers })

    return {
        completed: !!student_exercise?.completed,
        isGraded : is_graded,
        score    : is_graded ? exercise__SCORE(grade, exercise.maxScore, modifiers) : null,
    }
}

export function assignment__BUTTONtext(name, grade_info)
{
    const prefix = grade_info.isGraded ? '' : '*'
    const score = format__SCORE(grade_info.score)
    return score ? `${prefix}${name} → ${score}` : `${prefix}${name}`
}

export function offering__GRADEsummary({ offering, studentId, projects, exercises, participationScore, classModifiers })
{
    const graded_projects = projects.map(project => project__GRADEinfo(project, studentId)).filter(info => info.isGraded && info.score != null)
    const graded_exercises = exercises.map(exercise => exercise__GRADEinfo(exercise, studentId)).filter(info => info.isGraded && info.score != null)
    const summary = class__GRADEsummary({
        gradingType: offering.gradingType,
        gradesInProgress: offering.gradesInProgress,
        weights: offering.weights || [],
        projectScores: graded_projects.map(info => info.score),
        exerciseScores: graded_exercises.map(info => info.score),
        participationScore,
        classModifiers,
    })

    return {
        grade        : summary.grade,
        letter       : summary.letter,
        projectCount : graded_projects.length,
        exerciseCount: graded_exercises.length,
    }
}
