import nextEnv from '@next/env'

nextEnv.loadEnvConfig(process.cwd())

const { PrismaClient } = await import('@prisma/client')
const prisma = new PrismaClient()

try
{
    const result = await prisma.$transaction(async transaction =>
    {
        const offerings = await transaction.classOffering.findMany({
            where: { class: { course_num: 'DES3090' }, semester: { year: 2026 } },
            include: { semester: true },
        })
        const matches = offerings.filter(item => item.semester.season.trim().toUpperCase() === 'FALL')
        if(matches.length !== 1) throw new Error('Expected one existing DES3090 FALL 2026 offering.')
        const offering = matches[0]

        // Reuse the old preview's IDs, assets, and progress when moving to the class.
        const existing = await transaction.dungeonCampaign.findUnique({
            where: { offeringId_slug: { offeringId: offering.id, slug: 'doorless-dungeon' } },
        })
        if(!existing) {
            const previews = await transaction.dungeonCampaign.findMany({
                where: { slug: 'doorless-dungeon', offering: { class: { course_num: 'PREVIEW101' }, semester: { year: 2026 } } },
                include: { offering: { include: { semester: true } } },
            })
            const candidates = previews.filter(item => item.offering.semester.season.trim().toUpperCase() === 'FALL')
            if(candidates.length > 1) throw new Error('More than one Doorless preview matches FALL 2026.')
            if(candidates.length) await transaction.dungeonCampaign.update({ where: { id: candidates[0].id }, data: { offeringId: offering.id } })
        }

        // Publish this class dungeon without resetting its settings or prerequisites.
        const campaign = await transaction.dungeonCampaign.upsert({
            where: { offeringId_slug: { offeringId: offering.id, slug: 'doorless-dungeon' } },
            update: { published: true },
            create: {
                offeringId: offering.id,
                slug: 'doorless-dungeon',
                name: 'Doorless Dungeon',
                published: true,
                freePlayEnabled: false,
            },
        })
        const chamber = await transaction.dungeonChamber.upsert({
            where: { campaignId_slug: { campaignId: campaign.id, slug: 'hallway' } },
            update: { published: true, articleSlug: 'dungeon02__doorless_dungeon' },
            create: {
                campaignId: campaign.id,
                slug: 'hallway',
                title: 'Doorless Dungeon',
                articleSlug: 'dungeon02__doorless_dungeon',
                sortOrder: 1,
                published: true,
                responseRequired: false,
                requireWholeRoster: false,
                mapX: 304,
                mapY: 64,
                configurationJson: JSON.stringify({ map: 'doorless-dungeon', mode: 'article-chamber' }),
            },
            include: { prerequisites: { select: { prerequisiteId: true } } },
        })
        return {
            offeringId: offering.id,
            campaignId: campaign.id,
            chamberId: chamber.id,
            campaignPublished: campaign.published,
            chamberPublished: chamber.published,
            prerequisites: chamber.prerequisites.map(item => item.prerequisiteId),
            page: '/class/DES3090/FALL2026/dungeon02__doorless_dungeon',
        }
    })
    console.log(JSON.stringify(result, null, 2))
}
finally
{
    await prisma.$disconnect()
}
