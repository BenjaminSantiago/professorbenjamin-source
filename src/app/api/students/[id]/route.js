import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { email__VALUE, Input__ERROR, input__RESPONSE, integer__ID, pnumber__VALUE, read__JSON, required__STRING } from '@/lib/apiValidation'

export async function PUT(req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const { id: rawId } = await params
    const id = integer__ID(rawId, 'Student')
    const body = await read__JSON(req)
    const data = {}

    if(body.first_name !== undefined) data.first_name = required__STRING(body.first_name, 'First name', 100)
    if(body.last_name !== undefined) data.last_name = required__STRING(body.last_name, 'Last name', 100)
    if(body.PNum !== undefined) data.PNum = pnumber__VALUE(body.PNum)
    if(body.email !== undefined) data.email = email__VALUE(body.email)
    if(body.isTestStudent !== undefined) {
      if(typeof body.isTestStudent !== 'boolean') throw new Input__ERROR('Test student must be on or off.')
      data.isTestStudent = body.isTestStudent
    }
    if(Object.keys(data).length === 0) throw new Input__ERROR('At least one student field is required.')

    const updated = await prisma.student.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    return input__RESPONSE(error, 'Failed to update student.')
  }
}

export async function DELETE(_req, { params }) {
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try {
    const { id: rawId } = await params
    const id = integer__ID(rawId, 'Student')
    await prisma.student.delete({ where: { id } })
    return NextResponse.json({ message: 'Deleted successfully' })
  } catch (error) {
    return input__RESPONSE(error, 'Failed to delete student.')
  }
}
