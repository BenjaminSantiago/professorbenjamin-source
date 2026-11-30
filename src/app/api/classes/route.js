import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { input__RESPONSE, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

//GET ALL CLASSES
//------------------------------------------------------->
export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const classes = await prisma.class.findMany();
    return NextResponse.json(classes);
}
//------------------------------------------------------->

//POST NEW CLASS
//------------------------------------------------------->
export async function POST(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const body = await read__JSON(req)
        const created = await prisma.class.create({ data: {
            name      : required__STRING(body.name, 'Class name'),
            course_num: required__STRING(body.course_num, 'Course number', 40),
        } })
        return NextResponse.json(created, { status: 201 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to create class.')
    }
}
//------------------------------------------------------->
