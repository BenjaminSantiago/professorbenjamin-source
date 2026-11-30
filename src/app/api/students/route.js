import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { email__VALUE, input__RESPONSE, pnumber__VALUE, read__JSON, required__STRING } from '@/lib/apiValidation'

//get all students
// ----------------------------------------------->
export async function GET(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    if(new URL(request.url).searchParams.get('picker') === '1')
    {
        return NextResponse.json(await prisma.student.findMany({
            select: { id: true, first_name: true, last_name: true, PNum: true, isTestStudent: true },
            orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }],
        }))
    }

    const students = await prisma.student.findMany(
    {
        where: { isTestStudent: false },
        include: 
        {
            enrollments: 
                {
                    include: { offering: { include: { class: true, semester: true, weights: true } } },
                },
        },
    })

    return NextResponse.json(students)
}
// ----------------------------------------------->


//post new student
// ----------------------------------------------->
export async function POST(req)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const body = await read__JSON(req)
        const first_name = required__STRING(body.first_name, 'First name', 100)
        const last_name = required__STRING(body.last_name, 'Last name', 100)
        const PNum = pnumber__VALUE(body.PNum)
        const email = email__VALUE(body.email)

        const newStudent = await prisma.student.create({
            data: { first_name, last_name, PNum, email },
        })

        return NextResponse.json(newStudent)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Failed to create student.')
    }
}
// ----------------------------------------------->

