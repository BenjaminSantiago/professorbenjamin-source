import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, integer__ID, optional__STRING, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const { searchParams } = new URL(req.url)
    const enrollmentId = Number(searchParams.get('enrollmentId'))

    if (!enrollmentId) return NextResponse.json([])

    const modifiers = await prisma.classModifier.findMany(
    {
        where: { enrollmentId },
        orderBy: { id: 'asc' },
    })

    return NextResponse.json(modifiers)
}

export async function POST(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const body = await read__JSON(req)
        await assert__OFFERINGeditable(prisma, { enrollmentId: body.enrollmentId })
        const enrollmentId = integer__ID(body.enrollmentId, 'Enrollment')
        const name = required__STRING(body.name ?? 'Extra credit', 'Name', 100)
        const points = finite__NUMBER(body.points ?? 0, 'Points', { minimum: -1000, maximum: 1000 })
        const reason = optional__STRING(body.reason, 'Reason', 2000)

        const created = await prisma.classModifier.create(
        {
            data: { enrollmentId, name, points, reason, date: new Date() },
        })

        return NextResponse.json(created)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Failed to create class modifier.')
    }
}
