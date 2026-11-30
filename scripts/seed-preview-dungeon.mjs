import nextEnv from '@next/env'

nextEnv.loadEnvConfig(process.cwd())

const { PrismaClient } = await import('@prisma/client')
const prisma = new PrismaClient()

try
{
    const result = await prisma.$transaction(async transaction =>
    {
        let preview_course = await transaction.class.findFirst({
            where: { course_num: 'PREVIEW101' },
            orderBy: { id: 'asc' },
        })
        if(!preview_course)
        {
            preview_course = await transaction.class.create({
                data: { course_num: 'PREVIEW101', name: 'Interface Preview' },
            })
        }

        const semesters = await transaction.semester.findMany({
            where: { year: 2026 },
            orderBy: { id: 'asc' },
        })
        let semester = semesters.find(item => item.season.trim().toUpperCase() === 'FALL')
        if(!semester)
        {
            semester = await transaction.semester.create({
                data: { year: 2026, season: 'FALL' },
            })
        }

        const preview_offering = await transaction.classOffering.upsert({
            where: { classId_semesterId: { classId: preview_course.id, semesterId: semester.id } },
            update: {},
            create: { classId: preview_course.id, semesterId: semester.id },
        })
        const preview_campaign = await transaction.dungeonCampaign.upsert({
            where: { offeringId_slug: { offeringId: preview_offering.id, slug: 'igoes-beholder-preview' } },
            update: {},
            create: {
                offeringId: preview_offering.id,
                slug: 'igoes-beholder-preview',
                name: 'Beholder of Igoe: Private Preview',
                published: false,
                freePlayEnabled: false,
                classSessionActive: false,
                breakMode: false,
            },
        })
        const preview_chamber = await transaction.dungeonChamber.upsert({
            where: { campaignId_slug: { campaignId: preview_campaign.id, slug: 'the-chamber-as-a-page' } },
            update: {
                articleSlug: 'dungeon_preview',
                sortOrder: 0,
            },
            create: {
                campaignId: preview_campaign.id,
                slug: 'the-chamber-as-a-page',
                title: 'The Chamber as a Page',
                articleSlug: 'dungeon_preview',
                prompt: 'Write a short response before the class proceeds to the next chamber.',
                sortOrder: 0,
                published: false,
                responseRequired: true,
                requireWholeRoster: true,
                configurationJson: JSON.stringify({ map: 'igoes-beholder', mode: 'article-chamber' }),
            },
        })

        const class_course = await transaction.class.findFirst({
            where: { course_num: 'DES3090' },
            orderBy: { id: 'asc' },
        })
        if(!class_course) throw new Error('DES3090 must exist before seeding its dungeon campaign.')

        const class_offering = await transaction.classOffering.findUnique({
            where: { classId_semesterId: { classId: class_course.id, semesterId: semester.id } },
        })
        if(!class_offering) throw new Error('DES3090 FALL 2026 must exist before seeding its dungeon campaign.')

        const class_campaign = await transaction.dungeonCampaign.upsert({
            where: { offeringId_slug: { offeringId: class_offering.id, slug: 'igoes-beholder' } },
            update: {
                name: 'Beholder of Igoe',
                published: true,
                freePlayEnabled: true,
            },
            create: {
                offeringId: class_offering.id,
                slug: 'igoes-beholder',
                name: 'Beholder of Igoe',
                published: true,
                freePlayEnabled: true,
                classSessionActive: false,
                breakMode: false,
            },
        })
        const class_chamber = await transaction.dungeonChamber.upsert({
            where: { campaignId_slug: { campaignId: class_campaign.id, slug: 'entrance' } },
            update: {
                title: 'The Entrance',
                articleSlug: 'dungeon01__beholder_of_igoe',
                prompt: null,
                sortOrder: 0,
                published: true,
                responseRequired: false,
                requireWholeRoster: false,
                configurationJson: JSON.stringify({ map: 'igoes-beholder', mode: 'article-chamber' }),
            },
            create: {
                campaignId: class_campaign.id,
                slug: 'entrance',
                title: 'The Entrance',
                articleSlug: 'dungeon01__beholder_of_igoe',
                prompt: null,
                sortOrder: 0,
                published: true,
                responseRequired: false,
                requireWholeRoster: false,
                configurationJson: JSON.stringify({ map: 'igoes-beholder', mode: 'article-chamber' }),
            },
        })

        const test_student = await transaction.student.upsert({
            where: { PNum: 'P420666' },
            update: {},
            create: {
                first_name: 'Dungeon',
                last_name: 'Tester',
                PNum: 'P420666',
                email: 'p420666@pnum.local',
            },
        })
        await transaction.join__STUDENTandOFFERING.upsert({
            where: {
                studentId_offeringId: {
                    studentId: test_student.id,
                    offeringId: class_offering.id,
                },
            },
            update: {},
            create: {
                studentId: test_student.id,
                offeringId: class_offering.id,
            },
        })

        return {
            semesterId: semester.id,
            preview: {
                courseId: preview_course.id,
                offeringId: preview_offering.id,
                campaignId: preview_campaign.id,
                chamberId: preview_chamber.id,
                campaignPublished: preview_campaign.published,
                chamberPublished: preview_chamber.published,
            },
            des3090: {
                courseId: class_course.id,
                offeringId: class_offering.id,
                campaignId: class_campaign.id,
                chamberId: class_chamber.id,
                campaignPublished: class_campaign.published,
                chamberPublished: class_chamber.published,
                testStudent: {
                    id: test_student.id,
                    pnum: test_student.PNum,
                    enrolled: true,
                },
            },
        }
    })

    console.log(JSON.stringify(result, null, 2))
}
finally
{
    await prisma.$disconnect()
}
