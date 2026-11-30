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
  const studentId        = Number(searchParams.get('studentId'))
  const projectId        = Number(searchParams.get('projectId'))

  const where = {}
  if (studentId) where.studentId = studentId
  if (projectId) where.projectId = projectId

  const modifiers = await prisma.projectModifier.findMany(
    {
    where,
    orderBy: { id: 'asc' },
  })
  return NextResponse.json(modifiers)
}


export async function POST(req) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const body = await read__JSON(req)
    await assert__OFFERINGeditable(prisma, { projectId: body.projectId })
    const studentId = integer__ID(body.studentId, 'Student')
    const projectId = integer__ID(body.projectId, 'Project')
    const name = required__STRING(body.name ?? 'Modifier', 'Name', 100)
    const points = finite__NUMBER(body.points ?? 0, 'Points', { minimum: -1000, maximum: 1000 })
    const reason = optional__STRING(body.reason, 'Reason', 2000)

    // create the modifier in the database
    const created = await prisma.projectModifier.create({
      data: {
        studentId,
        projectId,
        name,
        points,
        reason,
      },
    })

    // return the created record as JSON
    return NextResponse.json(created)
  } catch (err) {
    return input__RESPONSE(err, 'Failed to create project modifier.')
  }
}
