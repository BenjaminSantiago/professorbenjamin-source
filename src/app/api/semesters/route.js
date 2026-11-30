import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

//GET all semesters
//------------------------------------------------------->
export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const semesters = await prisma.semester.findMany(
    {
        orderBy: [{year: 'desc'}],
    })

    return NextResponse.json(semesters)
}
//------------------------------------------------------->

//POST new semester
//------------------------------------------------------->
export async function POST(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const body = await read__JSON(req)
        const created = await prisma.semester.create({ data: {
            season: required__STRING(body.season, 'Season', 30),
            year  : finite__NUMBER(body.year, 'Year', { minimum: 2000, maximum: 2200 }),
        } })
        return NextResponse.json(created, { status: 201 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to create semester.')
    }
}
//------------------------------------------------------->
