import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { admin__APIguard } from '@/lib/authServer'
import { input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'
import { remove__OFFERING } from '@/lib/removeOffering.mjs'

export const dynamic = 'force-dynamic'

export async function PATCH(request, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const { id } = await params
        const offeringId = integer__ID(id, 'Class offering')
        const body = await read__JSON(request)
        if(typeof body.completed !== 'boolean') return NextResponse.json({ error: 'Complete must be true or false.' }, { status: 400 })
        const offering = await prisma.classOffering.update({ where: { id: offeringId }, data: { completed: body.completed } })
        return NextResponse.json(offering)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to update class offering.')
    }
}

export async function DELETE(request, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const { id } = await params
        const offeringId = integer__ID(id, 'Class offering')
        await prisma.$transaction(transaction => remove__OFFERING(transaction, offeringId))
        return NextResponse.json({ ok: true })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to delete class offering.')
    }
}

//GET all offerings with class + semester data
export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const offerings = await prisma.classOffering.findMany(
    {
        include:
        {
            class: true, 
            semester: true,
        },

        orderBy: [
            { semester: { year: 'desc'}},
            { semester: { season: 'asc'}},
        ], 
    })

    return NextResponse.json(offerings)
}

// POST new offering (link a class + semester)
export async function POST(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const body = await read__JSON(req)
        const classId = integer__ID(body.classId, 'Class')
        const semesterId = integer__ID(body.semesterId, 'Semester')
        const offering = await prisma.classOffering.create({
            data: { classId, semesterId },
            include: { class: true, semester: true },
        })

        return NextResponse.json(offering)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to create class offering.')
    }
}

