import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { boolean__VALUE, Input__ERROR, input__RESPONSE, integer__ID, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function PATCH(request, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const { id: raw_id } = await params
        const body = await read__JSON(request)
        const data = {}
        if(Object.hasOwn(body, 'name')) data.name = required__STRING(body.name, 'Campaign name', 120)
        for(const field of ['published', 'freePlayEnabled', 'classSessionActive', 'breakMode'])
        {
            if(Object.hasOwn(body, field)) data[field] = boolean__VALUE(body[field], field)
        }
        if(Object.keys(data).length === 0) throw new Input__ERROR('No campaign fields were provided.')

        return NextResponse.json(await prisma.dungeonCampaign.update({
            where: { id: integer__ID(raw_id, 'Campaign') },
            data,
        }))
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to update dungeon campaign.')
    }
}
