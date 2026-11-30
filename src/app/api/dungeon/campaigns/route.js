import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { DUNGEON_TEST_STUDENT_PNUM, dungeon__SLUG } from '@/lib/dungeonCore'
import { input__RESPONSE, integer__ID, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

const include = {
    offering: {
        include: {
            class: true,
            semester: true,
            enrollments: {
                where: { student: { PNum: { not: DUNGEON_TEST_STUDENT_PNUM } } },
                select: { student: { select: { id: true, first_name: true, last_name: true } } },
            },
        },
    },
    chambers: {
        include: {
            prerequisites: { select: { prerequisiteId: true } },
            responses: { select: { studentId: true, completedAt: true } },
        },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    },
    entities: { orderBy: [{ kind: 'asc' }, { name: 'asc' }] },
}

export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    return NextResponse.json(await prisma.dungeonCampaign.findMany({ include, orderBy: { id: 'desc' } }))
}

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const body = await read__JSON(request)
        const campaign = await prisma.dungeonCampaign.create({
            data: {
                offeringId: integer__ID(body.offeringId, 'Class offering'),
                slug      : dungeon__SLUG(body.slug, 'Campaign slug'),
                name      : required__STRING(body.name, 'Campaign name', 120),
            },
            include,
        })
        return NextResponse.json(campaign, { status: 201 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to create dungeon campaign.')
    }
}
