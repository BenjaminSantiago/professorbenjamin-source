import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { finite__NUMBER, input__RESPONSE, integer__ID, optional__STRING, read__JSON, required__STRING } from '@/lib/apiValidation'

// GET all exercises
export async function GET()
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	const exercises = await prisma.exercise.findMany({
		include: {
			offering: {
				include: {
					class: true,
					semester: true,
				},
			},
			grades: true,
			modifiers: true,
			studentExercises: true,
		},
	})

	return NextResponse.json(exercises)
}

// CREATE new exercise
export async function POST(req)
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	try
	{
		const body = await read__JSON(req)
		await assert__OFFERINGeditable(prisma, { offeringId: body.offeringId })
		const exercise = await prisma.exercise.create({ data: {
			name       : required__STRING(body.name, 'Exercise name'),
			description: optional__STRING(body.description, 'Description'),
			maxScore   : finite__NUMBER(body.maxScore ?? 100, 'Maximum score', { minimum: 0, maximum: 10000 }),
			offeringId : integer__ID(body.offeringId, 'Class offering'),
		} })
		return NextResponse.json(exercise, { status: 201 })
	}catch(error)
	{
		return input__RESPONSE(error, 'Unable to create exercise.')
	}
}
