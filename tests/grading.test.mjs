import test from 'node:test'
import assert from 'node:assert/strict'
import {
    attendance__SUMMARY,
    class__GRADEsummary,
    missingWork__GRADEcap,
    project__SCORE,
    score__TOletter,
} from '../src/lib/grading.mjs'

test('letter-grade boundaries are stable', () =>
{
    assert.equal(score__TOletter(97), 'A+')
    assert.equal(score__TOletter(96.99), 'A')
    assert.equal(score__TOletter(90), 'A-')
    assert.equal(score__TOletter(59.99), 'F')
})

test('project scores combine weighted rubric items and modifiers', () =>
{
    const score = project__SCORE([
        { rubricItemId: 1, score: 90, rubricItem: { weight: 0.6 } },
        { rubricItemId: 2, score: 80, rubricItem: { weight: 0.4 } },
    ], [{ points: 3 }])

    assert.equal(score, 89)
})

test('three unexcused latenesses become one effective absence', () =>
{
    const summary = attendance__SUMMARY([
        'LATE_UNEXCUSED',
        'LATE_UNEXCUSED',
        'LATE_UNEXCUSED',
    ])

    assert.equal(summary.effectiveUnexcusedAbsences, 1)
    assert.equal(summary.participationCap, 89)
})

test('three effective unexcused absences fail participation', () =>
{
    const summary = attendance__SUMMARY([
        'ABSENT_UNEXCUSED',
        'ABSENT_UNEXCUSED',
        'LATE_UNEXCUSED',
        'LATE_UNEXCUSED',
        'LATE_UNEXCUSED',
    ])

    assert.equal(summary.effectiveUnexcusedAbsences, 3)
    assert.equal(summary.participationCap, 0)
})

test('missing-work cap thresholds use strictly greater-than boundaries', () =>
{
    assert.equal(missingWork__GRADEcap(0.1), null)
    assert.deepEqual(missingWork__GRADEcap(0.11), { label: 'B', maxScore: 86 })
    assert.deepEqual(missingWork__GRADEcap(0.26), { label: 'C', maxScore: 76 })
    assert.deepEqual(missingWork__GRADEcap(0.51), { label: 'F', maxScore: 0 })
})

test('mixed grade applies attendance and missing-work caps consistently', () =>
{
    const summary = class__GRADEsummary({
        gradingType       : 'MIXED',
        gradingCapsEnabled: true,
        weights           : [
            { category: 'projects', weight: 50 },
            { category: 'exercises', weight: 30 },
            { category: 'participation', weight: 20 },
        ],
        projectScores      : [100, 90],
        exerciseScores     : [80, 100],
        participationScore : 100,
        attendanceStatuses : ['ABSENT_UNEXCUSED'],
        classModifiers     : [{ points: 2 }],
        completedAssignments: [
            { completed: true },
            { completed: true },
            { completed: false },
            { completed: true },
        ],
    })

    assert.equal(summary.rawGrade, 94.3)
    assert.equal(summary.cap.label, 'B')
    assert.equal(summary.grade, 86)
    assert.equal(summary.letter, 'B')
})

const mixed_weights = [
    { category: 'projects', weight: 50 },
    { category: 'exercises', weight: 30 },
    { category: 'participation', weight: 20 },
]

test('in-progress grades exclude participation and normalize the graded categories', () =>
{
    const summary = class__GRADEsummary({
        gradingType: 'MIXED',
        gradesInProgress: true,
        weights: mixed_weights,
        projectScores: [90],
        exerciseScores: [80],
        participationScore: 0,
        attendanceStatuses: Array(3).fill('ABSENT_UNEXCUSED'),
        classModifiers: [{ points: 2 }],
    })
    assert.equal(summary.grade, 88.25)
    assert.equal(summary.effectiveWeights.projects, 0.625)
    assert.ok(Math.abs(summary.effectiveWeights.exercises - 0.375) < 1e-12)
    assert.equal(summary.effectiveWeights.participation, 0)
})

test('an in-progress class uses only categories with graded work, including a scored zero', () =>
{
    const base = { gradingType: 'MIXED', gradesInProgress: true, weights: mixed_weights }
    assert.equal(class__GRADEsummary({ ...base, projectScores: [92] }).grade, 92)
    assert.equal(class__GRADEsummary({ ...base, exerciseScores: [84] }).grade, 84)
    const zero = class__GRADEsummary({ ...base, projectScores: [0] })
    assert.equal(zero.grade, 0)
    assert.equal(zero.letter, 'F')
})

test('an in-progress class without graded work has no grade, even with extra credit', () =>
{
    for(const gradingType of ['MIXED', 'PROJECTS_ONLY'])
    {
        const summary = class__GRADEsummary({
            gradingType,
            gradesInProgress: true,
            weights: mixed_weights,
            classModifiers: [{ points: 5 }],
        })
        assert.equal(summary.grade, null)
        assert.equal(summary.letter, null)
    }
})

test('in-progress missing-work caps count graded work and ignore future assignments', () =>
{
    const settings = {
        gradesInProgress: true,
        gradingCapsEnabled: true,
        projectScores: [95],
        completedAssignments: [
            { graded: true, completed: true },
            { graded: false, completed: false },
            { graded: false, completed: false },
        ],
    }
    const summary = class__GRADEsummary(settings)
    assert.equal(summary.grade, 95)
    assert.equal(summary.missingCount, 0)
    assert.equal(summary.cap, null)

    const graded_missing = class__GRADEsummary({
        ...settings,
        completedAssignments: [{ graded: true, completed: false }, ...settings.completedAssignments],
    })
    assert.equal(graded_missing.missingPercent, 0.5)
    assert.equal(graded_missing.grade, 76)
})
