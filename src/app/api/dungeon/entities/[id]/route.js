import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { boolean__VALUE, input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function PATCH(request, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const { id: raw_id } = await params
        const body = await read__JSON(request)
        if(!Object.hasOwn(body, 'published'))
        {
            return NextResponse.json({ error: 'Published state is required.' }, { status: 400 })
        }
        return NextResponse.json(await prisma.dungeonGameEntity.update({
            where: { id: integer__ID(raw_id, 'Entity') },
            data: { published: boolean__VALUE(body.published, 'Published') },
        }))
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to update dungeon entity.')
    }
}
