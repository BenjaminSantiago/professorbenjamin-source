import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd())
const { PrismaClient } = await import('@prisma/client')
const prisma = new PrismaClient()
const definitions = [
    { slug: 'black-goo-universe', name: 'Black Gooey Universe', chamber: 'goo-chamber', article: 'dungeon03__black_goo_universe', order: 2 },
    { slug: 'roguelike', name: 'Dungeon Runs', chamber: 'first-run', article: 'roguelike', order: 3 },
]
try {
    const result = await prisma.$transaction(async transaction => {
        const offerings = await transaction.classOffering.findMany({
            where: { class: { course_num: 'PREVIEW101' }, semester: { year: 2026 } }, include: { semester: true },
        })
        const matches = offerings.filter(item => item.semester.season.trim().toUpperCase() === 'FALL')
        if(matches.length !== 1) throw new Error('Expected one existing PREVIEW101 FALL 2026 offering.')
        const records = []
        for(const definition of definitions) {
            const campaign = await transaction.dungeonCampaign.upsert({
                where: { offeringId_slug: { offeringId: matches[0].id, slug: definition.slug } },
                update: {},
                create: { offeringId: matches[0].id, slug: definition.slug, name: definition.name, published: true, freePlayEnabled: false },
            })
            const chamber = await transaction.dungeonChamber.upsert({
                where: { campaignId_slug: { campaignId: campaign.id, slug: definition.chamber } },
                update: {},
                create: {
                    campaignId: campaign.id, slug: definition.chamber, title: definition.name,
                    articleSlug: definition.article, sortOrder: definition.order, published: true,
                    responseRequired: false, requireWholeRoster: false,
                    mapX: 64 + 240 * definition.order, mapY: 64,
                    configurationJson: JSON.stringify({ map: definition.slug, mode: definition.slug === 'roguelike' ? 'tracked-run' : 'article-chamber' }),
                },
            })
            records.push({ slug: campaign.slug, campaignId: campaign.id, chamberId: chamber.id, trackedRunsActivated: campaign.freePlayEnabled, path: `/class/PREVIEW101/FALL2026/${definition.article}` })
        }
        return records
    })
    console.log(JSON.stringify(result, null, 2))
} finally { await prisma.$disconnect() }
