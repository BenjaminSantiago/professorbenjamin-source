import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, integer__ID, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const rubricItems = await prisma.rubricItem.findMany(
    {
        include: { project: true},
    })
    return NextResponse.json(rubricItems)
}

export async function POST(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const body = await read__JSON(req)
        await assert__OFFERINGeditable(prisma, { projectId: body.projectId })
        const created = await prisma.rubricItem.create({ data: {
            projectId: integer__ID(body.projectId, 'Project'),
            name     : required__STRING(body.name, 'Rubric criterion'),
            type     : required__STRING(body.type, 'Rubric type', 100),
            weight   : finite__NUMBER(body.weight, 'Rubric weight', { minimum: 0, maximum: 1 }),
        } })
        return NextResponse.json(created, { status: 201 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to create rubric item.')
    }
}
