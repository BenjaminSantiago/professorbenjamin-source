import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, integer__ID, optional__STRING, read__JSON } from '@/lib/apiValidation'

export async function GET(req)
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	const { searchParams } = new URL(req.url)
	const studentId = Number(searchParams.get('studentId'))
	const exerciseId = Number(searchParams.get('exerciseId'))

	const grade = await prisma.exerciseGrade.findUnique(
	{
		where: { exerciseId_studentId: { exerciseId, studentId } },
	})

	return NextResponse.json(grade)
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
		const score = finite__NUMBER(body.score, 'Score', { minimum: 0, maximum: 10000 })
		const comment = optional__STRING(body.comment, 'Comment', 5000)

		const grade = await prisma.exerciseGrade.upsert(
		{
			where: { exerciseId_studentId: { exerciseId, studentId } },
			update: { score, comment },
			create: { studentId, exerciseId, score, comment },
		})

		return NextResponse.json(grade)
	}
	catch (err)
	{
		return input__RESPONSE(err, 'Failed to save exercise grade.')
	}
}
