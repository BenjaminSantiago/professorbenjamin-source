import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { dungeon__JSON, dungeon__SLUG } from '@/lib/dungeonCore'
import { boolean__VALUE, input__RESPONSE, integer__COUNT, integer__ID, optional__STRING, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const body = await read__JSON(request)
        const campaign_id = integer__ID(body.campaignId, 'Campaign')
        const campaign = await prisma.dungeonCampaign.findUnique({
            where : { id: campaign_id },
            select: { offeringId: true },
        })
        if(!campaign) return NextResponse.json({ error: 'Dungeon campaign not found' }, { status: 404 })
        const [map_index, previous_chamber] = await Promise.all([
            prisma.dungeonChamber.count({
                where: { campaign: { offeringId: campaign.offeringId } },
            }),
            prisma.dungeonChamber.findFirst({
                where  : { campaign: { offeringId: campaign.offeringId } },
                orderBy: { id: 'desc' },
                select : { id: true },
            }),
        ])
        const chamber = await prisma.dungeonChamber.create({ data: {
            campaignId        : campaign_id,
            slug              : dungeon__SLUG(body.slug, 'Chamber slug'),
            title             : required__STRING(body.title, 'Chamber title', 160),
            articleSlug       : optional__STRING(body.articleSlug, 'Article slug', 160),
            prompt            : optional__STRING(body.prompt, 'Response prompt', 4000),
            sortOrder         : integer__COUNT(body.sortOrder ?? 0, 'Sort order'),
            published         : body.published == null ? false : boolean__VALUE(body.published, 'Published'),
            responseRequired  : body.responseRequired == null ? true : boolean__VALUE(body.responseRequired, 'Response required'),
            requireWholeRoster: body.requireWholeRoster == null ? true : boolean__VALUE(body.requireWholeRoster, 'Require whole roster'),
            mapX              : integer__COUNT(body.mapX ?? 64 + ((map_index % 6) * 240), 'Map X', { maximum: 2000 }),
            mapY              : integer__COUNT(body.mapY ?? 64 + ((Math.floor(map_index / 6) % 8) * 140), 'Map Y', { maximum: 1200 }),
            configurationJson : dungeon__JSON(body.configuration, 'Chamber configuration'),
            prerequisites     : previous_chamber ? { create: { prerequisiteId: previous_chamber.id } } : undefined,
        } })
        return NextResponse.json(chamber, { status: 201 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to create dungeon chamber.')
    }
}
