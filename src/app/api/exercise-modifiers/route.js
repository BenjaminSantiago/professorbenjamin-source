import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, integer__ID, optional__STRING, read__JSON, required__STRING } from '@/lib/apiValidation'

// GET ?studentId=&exerciseId=
export async function GET(req) {
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	const { searchParams } = new URL(req.url)
	const studentId = Number(searchParams.get('studentId'))
	const exerciseId = Number(searchParams.get('exerciseId'))

	if (!studentId || !exerciseId) {
		return NextResponse.json([])
	}

	const mods = await prisma.exerciseModifier.findMany({
		where: { studentId, exerciseId },
	})

	return NextResponse.json(mods)
}

// POST
export async function POST(req) {
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	try {
		const body = await read__JSON(req)
		await assert__OFFERINGeditable(prisma, { exerciseId: body.exerciseId })
		const studentId = integer__ID(body.studentId, 'Student')
		const exerciseId = integer__ID(body.exerciseId, 'Exercise')
		const name = required__STRING(body.name ?? 'Modifier', 'Name', 100)
		const points = finite__NUMBER(body.points ?? 0, 'Points', { minimum: -1000, maximum: 1000 })
		const reason = optional__STRING(body.reason, 'Reason', 2000)

		const mod = await prisma.exerciseModifier.create({
			data: { studentId, exerciseId, name, points, reason },
		})

		return NextResponse.json(mod)
	} catch (error) {
		return input__RESPONSE(error, 'Failed to create exercise modifier.')
	}
}
