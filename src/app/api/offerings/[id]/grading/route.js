import { prisma } from '@/lib/prisma'
import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { enum__VALUE, finite__NUMBER, input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export async function POST(req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
 try {
  const { id } = await params
  const offeringId = integer__ID(id, 'Class offering')
  await assert__OFFERINGeditable(prisma, { offeringId })
  const body = await read__JSON(req)
  const gradingType = enum__VALUE(body.gradingType, 'Grading type', ['PROJECTS_ONLY', 'MIXED'])
  const gradingCapsEnabled = !!body.gradingCapsEnabled
  const allowedCategories = gradingType === 'PROJECTS_ONLY'
    ? ['projects']
    : ['projects', 'exercises', 'participation']
  const weights = Object.fromEntries(allowedCategories.map(category => [
    category,
    finite__NUMBER(body.weights?.[category], `${category} weight`, { minimum: 0, maximum: 100 }),
  ]))

  if(Object.values(weights).reduce((sum, weight) => sum + weight, 0) !== 100)
  {
    return NextResponse.json({ error: 'Grading weights must add up to 100%.' }, { status: 400 })
  }

  await prisma.classOffering.update({
    where: { id: offeringId },
    data: {
      gradingType,
      gradingCapsEnabled: !!gradingCapsEnabled,
      weights: {
        deleteMany: {}, // replace cleanly
        create: Object.entries(weights).map(([category, weight]) => ({
          category,
          weight,
        })),
      },
    },
  })

  return NextResponse.json({ ok: true })
 } catch(error) {
  return input__RESPONSE(error, 'Unable to save grading rules.')
 }
}
