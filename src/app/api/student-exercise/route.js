import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { boolean__VALUE, input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export async function GET(req)
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	const { searchParams } = new URL(req.url)
	const studentId = Number(searchParams.get('studentId'))
	const exerciseId = Number(searchParams.get('exerciseId'))

	const status = await prisma.studentExercise.findUnique(
	{
		where:
		{
			studentId_exerciseId: { studentId, exerciseId }
		},
	})

	return NextResponse.json(status)
}

export async function POST(req)
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	try
	{
		const body = await read__JSON(req)
		await assert__OFFERINGeditable(prisma, { exerciseId: body.exerciseId })
		const studentId = integer__ID(body.studentId, 'Student')
		const exerciseId = integer__ID(body.exerciseId, 'Exercise')
		const completed = boolean__VALUE(body.completed, 'Completed')

		const status = await prisma.studentExercise.upsert(
		{
			where: { studentId_exerciseId: { studentId, exerciseId } },
			update: { completed },
			create: { studentId, exerciseId, completed },
		})

		return NextResponse.json(status)
	}
	catch (err)
	{
		return input__RESPONSE(err, 'Failed to save exercise status.')
	}
}
