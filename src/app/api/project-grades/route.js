import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import {
  finite__NUMBER,
  input__RESPONSE,
  integer__ID,
  nullable__ID,
  optional__STRING,
  read__JSON,
} from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET(req) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  const { searchParams } = new URL(req.url)
  const where = {}

  const studentId = searchParams.get('studentId')
  const projectId = searchParams.get('projectId')
  const rubricItemId = searchParams.get('rubricItemId')

  if (studentId) where.studentId = Number(studentId)
  if (projectId) where.projectId = Number(projectId)
  if (rubricItemId === 'null') where.rubricItemId = null
  else if (rubricItemId != null) where.rubricItemId = Number(rubricItemId)

  const grades = await prisma.projectGrade.findMany({
    where,
    include: { rubricItem: true },
    orderBy: { id: 'asc' },
  })

  return NextResponse.json(grades)
}

/* ---------------------------------------------------
   POST (create or overwrite grade/comment)
--------------------------------------------------- */
export async function POST(req) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const body = await read__JSON(req)
    await assert__OFFERINGeditable(prisma, { projectId: body.projectId })
    const studentId = integer__ID(body.studentId, 'Student')
    const projectId = integer__ID(body.projectId, 'Project')
    const rubricItemId = nullable__ID(body.rubricItemId, 'Rubric item')
    const score = finite__NUMBER(body.score, 'Score', { minimum: 0, maximum: 100 })
    const comment = optional__STRING(body.comment, 'Comment', 5000)

    let saved

    if (rubricItemId === null) {
      // Handle overall comments separately.
      const existing = await prisma.projectGrade.findFirst({
        where: {
          studentId,
          projectId,
          rubricItemId: null,
        },
      })

      if (existing) {
        saved = await prisma.projectGrade.update({
          where: { id: existing.id },
          data: { score, comment },
        })
      } else {
        saved = await prisma.projectGrade.create({
          data: {
            studentId,
            projectId,
            rubricItemId: null,
            score,
            comment,
          },
        })
      }
    } else {
      // Normal rubric item upsert.
      saved = await prisma.projectGrade.upsert({
        where: {
          studentId_projectId_rubricItemId: {
            studentId,
            projectId,
            rubricItemId,
          },
        },
        update: { score, comment },
        create: {
          studentId,
          projectId,
          rubricItemId,
          score,
          comment,
        },
      })
    }

    return NextResponse.json(saved)
  } catch (error) {
    return input__RESPONSE(error, 'Failed to save project grade.')
  }
}
