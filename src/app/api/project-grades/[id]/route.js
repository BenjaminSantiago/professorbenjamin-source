import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import {
  finite__NUMBER,
  input__RESPONSE,
  integer__ID,
  optional__STRING,
  read__JSON,
} from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

/* ---------------------------------------------------
   GET one grade by ID
--------------------------------------------------- */
export async function GET(req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  const { id: rawId } = await params
  const id = Number(rawId)
  const grade = await prisma.projectGrade.findUnique({
    where: { id },
    include: {
      student: true,
      project: true,
      rubricItem: true,
    },
  })
  return NextResponse.json(grade)
}

/* ---------------------------------------------------
   PUT update grade (edit score or comment)
--------------------------------------------------- */
export async function PUT(req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const { id: rawId } = await params
    const id = integer__ID(rawId, 'Project grade')
    await assert__OFFERINGeditable(prisma, { projectGradeId: id })
    const body = await read__JSON(req)
    const score = finite__NUMBER(body.score, 'Score', { minimum: 0, maximum: 100 })
    const comment = optional__STRING(body.comment, 'Comment', 5000)

    const updated = await prisma.projectGrade.update({
      where: { id },
      data: { score, comment },
    })
    return NextResponse.json(updated)
  } catch (error) {
    return input__RESPONSE(error, 'Failed to update project grade.')
  }
}

/* ---------------------------------------------------
   DELETE grade
--------------------------------------------------- */
export async function DELETE(_req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const { id: rawId } = await params
    const id = integer__ID(rawId, 'Project grade')
    await assert__OFFERINGeditable(prisma, { projectGradeId: id })
    await prisma.projectGrade.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    return input__RESPONSE(error, 'Failed to delete project grade.')
  }
}
