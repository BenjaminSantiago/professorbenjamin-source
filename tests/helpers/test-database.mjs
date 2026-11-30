import { execFileSync } from 'node:child_process'
import { mkdtemp, readdir, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PrismaClient } from '@prisma/client'

export async function create__TESTdatabase()
{
    const directory = await mkdtemp(join(tmpdir(), 'professorbenjamin-test-'))
    const databaseUrl = `file:${join(directory, 'fixture.db').replaceAll('\\', '/')}`
    execFileSync(process.execPath, [resolve('node_modules/prisma/build/index.js'), 'db', 'push', '--skip-generate', '--schema', resolve('prisma/schema.prisma')], {
        env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'pipe', windowsHide: true,
    })
    const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } })
    return { db, databaseUrl, async close()
    {
        await db.$disconnect()
        for(const file of await readdir(directory)) await unlink(join(directory, file))
        await rmdir(directory)
    } }
}

export async function seed__OFFERING(db, course, semester, students)
{
    const offering = await db.classOffering.create({ data: {
        classId: course.id, semesterId: semester.id, gradingType: 'MIXED',
        attendanceStartDate: new Date('2026-10-05'), attendanceEndDate: new Date('2026-10-23'), attendanceMeetingDays: '[1,3,5]',
    } })
    const studentId = students[0].id
    const enrollment = await db.join__STUDENTandOFFERING.create({ data: { offeringId: offering.id, studentId, finalGrade: 90 } })
    for(const student of students.slice(1)) await db.join__STUDENTandOFFERING.create({ data: { offeringId: offering.id, studentId: student.id } })
    const project = await db.project.create({ data: { offeringId: offering.id, name: 'Test project', slug: 'test-project' } })
    const rubric = await db.rubricItem.create({ data: { projectId: project.id, name: 'Design', type: 'quality', weight: 1 } })
    const projectGrade = await db.projectGrade.create({ data: { projectId: project.id, rubricItemId: rubric.id, studentId, score: 88 } })
    const projectModifier = await db.projectModifier.create({ data: { projectId: project.id, studentId, name: 'Test', points: 1 } })
    await db.gradeModifier.create({ data: { projectId: project.id, studentId, name: 'Legacy', points: 1 } })
    await db.studentProject.create({ data: { projectId: project.id, studentId, graded: true, completed: true } })
    await db.projectMilestone.create({ data: { projectId: project.id, kind: 'DUE', label: 'Due', date: new Date('2026-10-19') } })
    const exercise = await db.exercise.create({ data: { offeringId: offering.id, name: 'Test exercise' } })
    await db.exerciseGrade.create({ data: { exerciseId: exercise.id, studentId, score: 75 } })
    const exerciseModifier = await db.exerciseModifier.create({ data: { exerciseId: exercise.id, studentId, name: 'Test', points: 1 } })
    await db.studentExercise.create({ data: { exerciseId: exercise.id, studentId, completed: true } })
    const classModifier = await db.classModifier.create({ data: { enrollmentId: enrollment.id, name: 'Test', points: 1 } })
    await db.participationGrade.create({ data: { offeringId: offering.id, studentId, score: 95 } })
    await db.gradingWeight.createMany({ data: ['projects','exercises','participation'].map((category, index) => ({ offeringId: offering.id, category, weight: [50,30,20][index] })) })
    await db.classLink.create({ data: { offeringId: offering.id, label: 'Test', url: 'https://example.com' } })
    let meeting
    for(const date of ['05','07','09','12','14','16','19','21','23'])
    {
        const item = await db.attendanceMeeting.create({ data: { offeringId: offering.id, date: new Date(`2026-10-${date}`) } })
        meeting ||= item
        for(const student of students) await db.attendanceRecord.create({ data: { meetingId: item.id, studentId: student.id, status: 'ABSENT_EXCUSED' } })
    }
    const campaign = await db.dungeonCampaign.create({ data: { offeringId: offering.id, slug: 'test', name: 'Test' } })
    const chamber = await db.dungeonChamber.create({ data: { campaignId: campaign.id, slug: 'test', title: 'Test' } })
    const secondChamber = await db.dungeonChamber.create({ data: { campaignId: campaign.id, slug: 'second', title: 'Second' } })
    await db.dungeonChamberDependency.create({ data: { chamberId: secondChamber.id, prerequisiteId: chamber.id } })
    await db.dungeonResponse.create({ data: { chamberId: chamber.id, studentId, body: 'Test response' } })
    await db.dungeonPlayer.create({ data: { campaignId: campaign.id, studentId } })
    await db.dungeonRun.create({ data: { campaignId: campaign.id, studentId } })
    await db.dungeonGameEntity.create({ data: { campaignId: campaign.id, slug: 'test', kind: 'item', name: 'Test' } })
    return { offering, enrollment, project, rubric, projectGrade, projectModifier, exercise, exerciseModifier, classModifier, meeting }
}
