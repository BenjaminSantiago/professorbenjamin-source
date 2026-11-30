import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { dungeon__MAPupdate } from '@/lib/dungeonCore'
import { input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function PATCH(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const body = await read__JSON(request, { maximum_bytes: 128 * 1024 })
        const offering_id = integer__ID(body.offeringId, 'Class offering')
        const chambers = await prisma.dungeonChamber.findMany({
            where : { campaign: { offeringId: offering_id } },
            select: { id: true },
        })
        const nodes = dungeon__MAPupdate(body.nodes, chambers.map(chamber => chamber.id))

        await prisma.$transaction(async transaction =>
        {
            for(const node of nodes)
            {
                await transaction.dungeonChamber.update({
                    where: { id: node.id },
                    data : { mapX: node.mapX, mapY: node.mapY },
                })
                await transaction.dungeonChamberDependency.deleteMany({
                    where: { chamberId: node.id },
                })
                if(node.prerequisiteIds.length > 0)
                {
                    await transaction.dungeonChamberDependency.createMany({
                        data: node.prerequisiteIds.map(prerequisiteId => ({
                            chamberId: node.id,
                            prerequisiteId,
                        })),
                    })
                }
            }
        })

        return NextResponse.json({ ok: true, nodes })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to update the semester dungeon map.')
    }
}
