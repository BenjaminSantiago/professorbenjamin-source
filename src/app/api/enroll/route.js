import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
// src/app/api/enroll/route.js
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET(req)
{
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized

  try
  {
    const offeringId = integer__ID(new URL(req.url).searchParams.get('offeringId'), 'Class offering')
    const enrollments = await prisma.join__STUDENTandOFFERING.findMany({
      where: { offeringId },
      select: {
        studentId: true,
        finalGrade: true,
        finalComment: true,
        student: { select: { first_name: true, last_name: true, PNum: true, email: true, isTestStudent: true } },
        _count: { select: { classModifiers: true } },
      },
      orderBy: [
        { student: { last_name: 'asc' } },
        { student: { first_name: 'asc' } },
      ],
    })
    return NextResponse.json(enrollments)
  }
  catch(error)
  {
    return input__RESPONSE(error, 'Failed to load roster.')
  }
}

export async function POST(req) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const body = await read__JSON(req)
    await assert__OFFERINGeditable(prisma, { offeringId: body.offeringId })
    const studentId = integer__ID(body.studentId, 'Student')
    const offeringId = integer__ID(body.offeringId, 'Class offering')

  // prevent duplicate enrollment
    const existing = await prisma.join__STUDENTandOFFERING.findFirst({
      where: { studentId, offeringId },
    })

    if (existing) {
      return NextResponse.json({ message: 'Already enrolled' }, { status: 200 })
    }

    const enrollment = await prisma.join__STUDENTandOFFERING.create({
      data: { studentId, offeringId },
    })

    return NextResponse.json(enrollment)
  } catch (error) {
    return input__RESPONSE(error, 'Failed to enroll student.')
  }
}


// remove enrollment
export async function DELETE(req) 
{
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try
  {
    const body = await read__JSON(req)
    await assert__OFFERINGeditable(prisma, { offeringId: body.offeringId })
    const studentId = integer__ID(body.studentId, 'Student')
    const offeringId = integer__ID(body.offeringId, 'Class offering')
    await prisma.$transaction(async transaction => {
      const enrollment = await transaction.join__STUDENTandOFFERING.findUnique({
        where: { studentId_offeringId: { studentId, offeringId } },
        select: { id: true },
      })
      if(!enrollment) return null

      await transaction.classModifier.deleteMany({ where: { enrollmentId: enrollment.id } })
      await transaction.join__STUDENTandOFFERING.delete({ where: { id: enrollment.id } })
    })
    return NextResponse.json({ ok: true })
  }
  catch(error)
  {
    return input__RESPONSE(error, 'Failed to remove enrollment.')
  }
}
