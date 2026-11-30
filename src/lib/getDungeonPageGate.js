import 'server-only'
import { prisma } from '@/lib/prisma'
import { dungeon__PAGEslugs, dungeon__PUBLISHEDview, dungeon__UNLOCKstate } from '@/lib/dungeonCore'

export async function get__DUNGEONpageGate(data, offering_context)
{
    const campaign_id = Number(data?.dungeonCampaignId ?? data?.dungeon_campaign_id)
    const chamber_id = Number(data?.dungeonChamberId ?? data?.dungeon_chamber_id)
    if(Number.isInteger(campaign_id) && campaign_id > 0 && Number.isInteger(chamber_id) && chamber_id > 0)
    {
        return { campaignId: campaign_id, chamberId: chamber_id }
    }

    const slugs = dungeon__PAGEslugs(data)
    if(!slugs || !offering_context?.id) return null

    const chamber = await prisma.dungeonChamber.findFirst({
        where: {
            slug: slugs.chamberSlug,
            campaign: {
                offeringId: offering_context.id,
                slug: slugs.campaignSlug,
            },
        },
        select: { id: true, campaignId: true },
    })

    return chamber ? { campaignId: chamber.campaignId, chamberId: chamber.id } : null
}

export async function has__DUNGEONstudentPageAccess(gate, student_id)
{
    const campaign_id = Number(gate?.campaignId)
    const chamber_id = Number(gate?.chamberId)
    const normalized_student_id = Number(student_id)
    if(
        !Number.isSafeInteger(campaign_id) || campaign_id < 1 ||
        !Number.isSafeInteger(chamber_id) || chamber_id < 1 ||
        !Number.isSafeInteger(normalized_student_id) || normalized_student_id < 1
    ) return false

    const campaign = await prisma.dungeonCampaign.findFirst({
        where: {
            id       : campaign_id,
            published: true,
            offering: {
                enrollments: { some: { studentId: normalized_student_id } },
            },
        },
        include: {
            offering: {
                include: {
                    enrollments: {
                        select: { studentId: true, student: { select: { PNum: true } } },
                    },
                },
            },
            chambers: {
                include: {
                    responses: { select: { studentId: true, body: true, completedAt: true } },
                    prerequisites: {
                        include: {
                            prerequisite: {
                                select: {
                                    id       : true,
                                    title    : true,
                                    responses: {
                                        where : { studentId: normalized_student_id },
                                        select: { studentId: true, completedAt: true },
                                    },
                                },
                            },
                        },
                    },
                },
                orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            },
        },
    })
    if(!campaign) return false

    const chamber = dungeon__UNLOCKstate(
        dungeon__PUBLISHEDview(campaign),
        normalized_student_id
    ).find(item => item.id === chamber_id)
    return Boolean(chamber?.unlocked)
}
