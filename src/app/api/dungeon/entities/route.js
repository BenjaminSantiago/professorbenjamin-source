import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { DUNGEON_ENTITY_KINDS, dungeon__CAMPAIGNassetPath, dungeon__JSON, dungeon__SLUG } from '@/lib/dungeonCore'
import { boolean__VALUE, enum__VALUE, input__RESPONSE, integer__ID, optional__STRING, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const body = await read__JSON(request)
        const campaign_id = integer__ID(body.campaignId, 'Campaign')
        const entity = await prisma.dungeonGameEntity.create({ data: {
            campaignId: campaign_id,
            kind      : enum__VALUE(String(body.kind || '').toUpperCase(), 'Entity kind', DUNGEON_ENTITY_KINDS),
            slug      : dungeon__SLUG(body.slug, 'Entity slug'),
            name      : required__STRING(body.name, 'Entity name', 160),
            statsJson : dungeon__JSON(body.stats, 'Entity stats'),
            assetPath : dungeon__CAMPAIGNassetPath(optional__STRING(body.assetPath, 'Asset path', 300), campaign_id),
            published : body.published == null ? false : boolean__VALUE(body.published, 'Published'),
        } })
        return NextResponse.json(entity, { status: 201 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to create dungeon entity.')
    }
}
