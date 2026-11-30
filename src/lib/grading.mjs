export function score__TOletter(score)
{
    if(score >= 97) return 'A+'
    if(score >= 93) return 'A'
    if(score >= 90) return 'A-'
    if(score >= 87) return 'B+'
    if(score >= 83) return 'B'
    if(score >= 80) return 'B-'
    if(score >= 77) return 'C+'
    if(score >= 73) return 'C'
    if(score >= 70) return 'C-'
    if(score >= 60) return 'D'
    return 'F'
}

export function average__SCORES(scores)
{
    const numeric_scores = scores.filter(score => Number.isFinite(score))
    return numeric_scores.length
        ? numeric_scores.reduce((sum, score) => sum + score, 0) / numeric_scores.length
        : 0
}

export function project__SCORE(grades = [], modifiers = [])
{
    const rubric_total = grades
        .filter(grade => grade.rubricItemId !== null)
        .reduce((sum, grade) => sum + (Number(grade.score) * Number(grade.rubricItem?.weight ?? 0)), 0)
    const modifier_total = modifiers.reduce((sum, modifier) => sum + Number(modifier.points ?? 0), 0)

    return rubric_total + modifier_total
}

export function exercise__SCORE(grade, maximum_score = 100, modifiers = [])
{
    const modifier_total = modifiers.reduce((sum, modifier) => sum + Number(modifier.points ?? 0), 0)
    return Number(grade?.score ?? maximum_score) + modifier_total
}

export function assignment__ISgraded({ explicitlyGraded = false, grades = [], modifiers = [] })
{
    return !!(
        explicitlyGraded ||
        grades.length > 0 ||
        modifiers.length > 0 ||
        grades.some(grade => grade.comment)
    )
}

export function attendance__SUMMARY(statuses = [])
{
    const absent_unexcused = statuses.filter(status => status === 'ABSENT_UNEXCUSED').length
    const late_unexcused = statuses.filter(status => status === 'LATE_UNEXCUSED').length
    const effective_absences = absent_unexcused + Math.floor(late_unexcused / 3)
    const participation_cap = effective_absences >= 3
        ? 0
        : effective_absences === 2
            ? 79
            : effective_absences === 1
                ? 89
                : 100

    return {
        absentUnexcused           : absent_unexcused,
        lateUnexcused             : late_unexcused,
        effectiveUnexcusedAbsences: effective_absences,
        participationCap          : participation_cap,
    }
}

export function missingWork__GRADEcap(missing_percent)
{
    if(missing_percent > 0.5) return { label: 'F', maxScore: 0 }
    if(missing_percent > 0.25) return { label: 'C', maxScore: 76 }
    if(missing_percent > 0.1) return { label: 'B', maxScore: 86 }
    return null
}

export function weight__FOR(weights = [], category)
{
    return Number(weights.find(weight => weight.category === category)?.weight ?? 0) / 100
}

export function class__GRADEsummary({
    gradingType = 'PROJECTS_ONLY',
    gradingCapsEnabled = false,
    gradesInProgress = false,
    weights = [],
    projectScores = [],
    exerciseScores = [],
    participationScore = 0,
    attendanceStatuses = [],
    classModifiers = [],
    completedAssignments = [],
})
{
    const project_average = average__SCORES(projectScores)
    const exercise_average = average__SCORES(exerciseScores)
    const attendance = attendance__SUMMARY(attendanceStatuses)
    const participation = Math.min(Number(participationScore || 0), attendance.participationCap)
    const extra_credit = classModifiers.reduce((sum, modifier) => sum + Number(modifier.points ?? 0), 0)
    const effective_weights = gradingType === 'MIXED'
        ? Object.fromEntries(['projects', 'exercises', 'participation'].map(category => [category, weight__FOR(weights, category)]))
        : { projects: 1, exercises: 0, participation: 0 }

    if(gradesInProgress)
    {
        effective_weights.participation = 0
        if(!projectScores.some(Number.isFinite)) effective_weights.projects = 0
        if(!exerciseScores.some(Number.isFinite)) effective_weights.exercises = 0
        const total_weight = effective_weights.projects + effective_weights.exercises
        if(total_weight > 0)
        {
            effective_weights.projects /= total_weight
            effective_weights.exercises /= total_weight
        }
    }

    const before_extra = gradingType === 'MIXED'
        ? (project_average * effective_weights.projects) +
          (exercise_average * effective_weights.exercises) +
          (participation * effective_weights.participation)
        : project_average
    const has_grade = !gradesInProgress || effective_weights.projects + effective_weights.exercises > 0
    const raw_grade = has_grade ? before_extra + extra_credit : null
    const counted_assignments = gradesInProgress
        ? completedAssignments.filter(assignment => assignment.graded)
        : completedAssignments
    const missing_count = counted_assignments.filter(assignment => !assignment.completed).length
    const missing_percent = counted_assignments.length ? missing_count / counted_assignments.length : 0
    const cap = gradingCapsEnabled && has_grade ? missingWork__GRADEcap(missing_percent) : null
    const grade = cap ? Math.min(raw_grade, cap.maxScore) : raw_grade

    return {
        projectAverage : project_average,
        exerciseAverage: exercise_average,
        participation,
        attendance,
        extraCredit     : extra_credit,
        effectiveWeights: effective_weights,
        rawGrade        : raw_grade,
        missingCount    : missing_count,
        missingPercent  : missing_percent,
        cap,
        grade,
        letter          : grade === null ? null : score__TOletter(grade),
    }
}
