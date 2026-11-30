import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeViewer__SEMESTERS, gradeViewer__SUMMARY } from '../src/lib/gradeViewer.mjs'

test('grade viewer groups semesters newest first and marks past semesters for collapse', () =>
{
    const classes = [
        { id: 1, semester: { season: 'FALL', year: 2025 } },
        { id: 2, semester: { season: 'SPRING', year: 2026 } },
        { id: 3, semester: { season: 'FALL', year: 2026 } },
        { id: 4, semester: { season: ' Fall ', year: 2026 } },
    ]
    const groups = gradeViewer__SEMESTERS(classes, new Date('2026-10-12T12:00:00Z'))
    assert.deepEqual(groups.map(group => group.key), ['FALL-2026', 'SPRING-2026', 'FALL-2025'])
    assert.deepEqual(groups.map(group => group.isPast), [false, true, true])
    assert.deepEqual(groups[0].classes.map(course => course.id), [3, 4])
    assert.deepEqual(classes.map(course => course.id), [1, 2, 3, 4])
})

test('past-only enrollment stays collapsed and semester rollover follows New York time', () =>
{
    const classes = [{ semester: { season: 'FALL', year: 2026 } }]
    assert.equal(gradeViewer__SEMESTERS(classes, new Date('2027-01-01T04:59:00Z'))[0].isPast, false)
    assert.equal(gradeViewer__SEMESTERS(classes, new Date('2027-01-01T05:00:00Z'))[0].isPast, true)
    assert.deepEqual(gradeViewer__SEMESTERS([]), [])
})

const offering = {
    gradingType: 'MIXED',
    gradesInProgress: true,
    gradingCapsEnabled: true,
    weights: [
        { category: 'projects', weight: 50 },
        { category: 'exercises', weight: 30 },
        { category: 'participation', weight: 20 },
    ],
    projects: [
        { id: 1, name: 'Scored project', graded: true, completed: true, grades: [{ rubricItemId: 1, rubricItem: { weight: 1 }, score: 90 }], modifiers: [] },
        { id: 2, name: 'Future project', graded: false, completed: false, grades: [], modifiers: [] },
    ],
    exercises: [
        { id: 1, name: 'Scored exercise', graded: true, completed: true, score: 80, maxScore: 100, modifiers: [] },
        { id: 2, name: 'Future exercise', graded: false, completed: false, score: 100, maxScore: 100, modifiers: [] },
    ],
    participation: { score: 100 },
    classModifiers: [],
}

test('student summary excludes ungraded exercises and projects from scores and missing work', () =>
{
    const summary = gradeViewer__SUMMARY(offering)
    assert.equal(summary.grade, 86.25)
    assert.equal(summary.exerciseAverage, 80)
    assert.equal(summary.missingCount, 0)
    assert.equal(summary.assignments.length, 2)
    assert.deepEqual(summary.exercises.map(exercise => exercise.name), ['Scored exercise'])
})

test('turning off in-progress grading restores participation and full missing-work caps', () =>
{
    const summary = gradeViewer__SUMMARY({ ...offering, gradesInProgress: false })
    assert.equal(summary.rawGrade, 92)
    assert.equal(summary.grade, 76)
    assert.equal(summary.missingCount, 2)
    assert.equal(summary.assignments.length, 4)
    assert.equal(summary.effectiveWeights.participation, 0.2)
})

test('a genuinely graded zero exercise counts but an ungraded default maximum does not', () =>
{
    const summary = gradeViewer__SUMMARY({
        ...offering,
        projects: [],
        exercises: [{ ...offering.exercises[0], score: 0 }, offering.exercises[1]],
    })
    assert.equal(summary.grade, 0)
    assert.equal(summary.letter, 'F')
    assert.equal(summary.effectiveWeights.exercises, 1)
})
