import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

//DELETE a semester
//------------------------------------------------------->
export async function DELETE(req, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const { id } = await params
    const numericID = Number(id)
    const deleted = await prisma.semester.delete(
    {
        where: { id: numericID}
    })
    return NextResponse.json(deleted)
}
//------------------------------------------------------->
