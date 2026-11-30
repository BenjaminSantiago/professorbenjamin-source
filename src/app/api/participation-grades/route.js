import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, integer__COUNT, integer__ID, optional__STRING, read__JSON } from '@/lib/apiValidation'

export async function GET(req) {
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
  const { searchParams } = new URL(req.url)
  const studentId = Number(searchParams.get('studentId'))
  const offeringId = Number(searchParams.get('offeringId'))

  if (!studentId || !offeringId) {
    return NextResponse.json(null)
  }

  const record = await prisma.participationGrade.findUnique({
    where: {
      studentId_offeringId: {
        studentId,
        offeringId,
      },
    },
  })

  return NextResponse.json(record)
}

export async function POST(req) {
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
  try {
    const body = await read__JSON(req)
    await assert__OFFERINGeditable(prisma, { offeringId: body.offeringId })
    const studentId = integer__ID(body.studentId, 'Student')
    const offeringId = integer__ID(body.offeringId, 'Class offering')
    const score = finite__NUMBER(body.score, 'Score', { minimum: 0, maximum: 100 })
    const latenesses = integer__COUNT(body.latenesses ?? 0, 'Latenesses')
    const absences = integer__COUNT(body.absences ?? 0, 'Absences')
    const comment = optional__STRING(body.comment, 'Comment', 5000)

    const record = await prisma.participationGrade.upsert({
      where: {
        studentId_offeringId: {
          studentId,
          offeringId,
        },
      },
      update: { score, latenesses, absences, comment },
      create: { studentId, offeringId, score, latenesses, absences, comment },
    })

    return NextResponse.json(record)
  } catch (error) {
    return input__RESPONSE(error, 'Failed to save participation grade.')
  }
}
