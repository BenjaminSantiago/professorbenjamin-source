import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { boolean__VALUE, input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'
import { dungeonConfiguration, validateDungeonPortal } from '@/lib/dungeonPortal.mjs'

export const dynamic = 'force-dynamic'

export async function PATCH(request, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const { id: raw_id } = await params
        const body = await read__JSON(request)
        const id = integer__ID(raw_id, 'Chamber')
        const data = {}
        if(Object.hasOwn(body, 'published')) data.published = boolean__VALUE(body.published, 'Published')
        if(Object.hasOwn(body, 'portal')) {
            const portal = validateDungeonPortal(body.portal)
            const chamber = await prisma.dungeonChamber.findUnique({ where: { id }, include: { campaign: true } })
            if(!chamber) return NextResponse.json({ error: 'Chamber not found.' }, { status: 404 })
            if(Number.isSafeInteger(portal.destinationChamberId)) {
                const destination = await prisma.dungeonChamber.findUnique({ where: { id: portal.destinationChamberId }, include: { campaign: true } })
                if(!destination || destination.id === id || destination.campaign.offeringId !== chamber.campaign.offeringId) return NextResponse.json({ error: 'Choose another chamber in this class and semester.' }, { status: 400 })
            }
            data.configurationJson = JSON.stringify({ ...dungeonConfiguration(chamber), portal })
        }
        if(!Object.keys(data).length)
        {
            return NextResponse.json({ error: 'Choose a chamber setting to update.' }, { status: 400 })
        }
        return NextResponse.json(await prisma.dungeonChamber.update({
            where: { id },
            data,
        }))
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to update dungeon chamber.')
    }
}
