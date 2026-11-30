import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { integer__ID, input__RESPONSE } from '@/lib/apiValidation'

export async function DELETE(req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const { id: rawId } = await params
    const id = integer__ID(rawId, 'Rubric item')
    await assert__OFFERINGeditable(prisma, { rubricItemId: id })
    const deleted = await prisma.rubricItem.delete({ where: { id } })
    return NextResponse.json(deleted)
  } catch(error) {
    return input__RESPONSE(error, 'Unable to delete rubric item.')
  }
}
