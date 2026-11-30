// src/app/api/offerings/route.js
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

// GET ALL OFFERINGS
export async function GET() {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  const offerings = await prisma.classOffering.findMany({
    include: {
      class: true,
      semester: true,
      weights: true, 
      _count: { select: { enrollments: true } },
    },
  })
  return NextResponse.json(offerings)
}


// CREATE NEW OFFERING
export async function POST(req) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const body = await read__JSON(req)
    const classId = integer__ID(body.classId, 'Class')
    const semesterId = integer__ID(body.semesterId, 'Semester')
    const existing = await prisma.classOffering.findUnique({ where: { classId_semesterId: { classId, semesterId } } })
    if(existing) return NextResponse.json({ error: 'This class offering already exists.' }, { status: 409 })
    const offering = await prisma.classOffering.create({ data: { classId, semesterId } })

    return NextResponse.json(offering, { status: 201 })
  } catch (err) {
    return input__RESPONSE(err, 'Unable to create class offering.')
  }
}
