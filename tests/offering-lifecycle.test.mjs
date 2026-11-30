import test from 'node:test'
import assert from 'node:assert/strict'
import { create__TESTdatabase, seed__OFFERING } from './helpers/test-database.mjs'
import { remove__OFFERING } from '../src/lib/removeOffering.mjs'
import { assert__OFFERINGeditable } from '../src/lib/offeringCompletion.mjs'
import { default__OFFERING } from '../src/lib/classOfferingCore.mjs'

test('completion locks every coursework record, reopens cleanly, and deletion preserves shared records', async () =>
{
    const fixture = await create__TESTdatabase()
    const { db } = fixture
    try
    {
        const course = await db.class.create({ data: { course_num: 'TEST101', name: 'Test class' } })
        const semesters = await Promise.all([2026,2025].map(year => db.semester.create({ data: { season: 'Fall', year } })))
        const student = await db.student.create({ data: { first_name: 'Test', last_name: 'Student', PNum: 'P99999991', email: 'test@example.invalid' } })
        const first = await seed__OFFERING(db, course, semesters[0], [student])
        const second = await seed__OFFERING(db, course, semesters[1], [student])
        const references = {
            offeringId: first.offering.id, projectId: first.project.id, exerciseId: first.exercise.id,
            meetingId: first.meeting.id, enrollmentId: first.enrollment.id, rubricItemId: first.rubric.id,
            projectGradeId: first.projectGrade.id, projectModifierId: first.projectModifier.id,
            exerciseModifierId: first.exerciseModifier.id, classModifierId: first.classModifier.id,
        }
        for(const [key, id] of Object.entries(references)) await assert__OFFERINGeditable(db, { [key]: id })
        await db.classOffering.update({ where: { id: first.offering.id }, data: { completed: true } })
        for(const [key, id] of Object.entries(references))
            await assert.rejects(assert__OFFERINGeditable(db, { [key]: id }), error => error.status === 409)
        await assert__OFFERINGeditable(db, { offeringId: second.offering.id })
        await db.classOffering.update({ where: { id: first.offering.id }, data: { completed: false } })
        await assert__OFFERINGeditable(db, { projectId: first.project.id })

        // A failed deletion must restore even the grades already deleted in the transaction.
        await assert.rejects(db.$transaction(async transaction =>
        {
            await remove__OFFERING(transaction, first.offering.id)
            throw new Error('Rollback check')
        }), /Rollback check/)
        assert.equal(await db.projectGrade.count(), 2)
        assert.equal(await db.classOffering.count(), 2)
        assert.equal(await db.dungeonResponse.count(), 2)

        await db.$transaction(transaction => remove__OFFERING(transaction, first.offering.id))
        assert.equal(await db.classOffering.findUnique({ where: { id: first.offering.id } }), null)
        for(const model of ['project','rubricItem','projectGrade','projectModifier','gradeModifier','studentProject','projectMilestone',
            'exercise','exerciseGrade','exerciseModifier','studentExercise','classModifier','participationGrade','classLink',
            'dungeonCampaign','dungeonChamberDependency','dungeonResponse','dungeonPlayer','dungeonRun','dungeonGameEntity'])
            assert.equal(await db[model].count(), 1, model)
        assert.equal(await db.attendanceRecord.count(), 9)
        assert.equal(await db.attendanceMeeting.count(), 9)
        assert.equal(await db.gradingWeight.count(), 3)
        assert.equal(await db.dungeonChamber.count(), 2)
        assert.equal(await db.join__STUDENTandOFFERING.count(), 1)
        assert.equal(await db.student.count(), 1)
        assert.equal(await db.class.count(), 1)
        assert.equal(await db.semester.count(), 2)
        await assert.rejects(assert__OFFERINGeditable(db, { offeringId: first.offering.id }), error => error.status === 404)
    }
    finally { await fixture.close() }
})

test('default selections prefer an active offering even when the newest semester is complete', () =>
{
    const course = { course_num: 'TEST101', name: 'Test' }
    const offerings = [
        { id: 1, class: course, semester: { season: 'Fall', year: 2026 }, completed: true },
        { id: 2, class: course, semester: { season: 'Spring', year: 2026 }, completed: false },
    ]
    assert.equal(default__OFFERING(offerings).id, 2)
    assert.equal(default__OFFERING(offerings.map(offering => ({ ...offering, completed: true }))).id, 1)
    assert.equal(default__OFFERING([]), undefined)
})
