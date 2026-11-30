import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { input__RESPONSE, integer__ID } from '@/lib/apiValidation'

export async function DELETE(_req, { params }) {
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	try {
		const { id: rawId } = await params
		const id = integer__ID(rawId, 'Exercise modifier')
		await assert__OFFERINGeditable(prisma, { exerciseModifierId: id })

		await prisma.exerciseModifier.delete({ where: { id } })
		return NextResponse.json({ ok: true })
	} catch (error) {
		return input__RESPONSE(error, 'Failed to delete exercise modifier.')
	}
}
