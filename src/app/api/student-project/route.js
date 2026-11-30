import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { boolean__VALUE, Input__ERROR, input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'

export async function GET(req) 
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	const { searchParams } = new URL(req.url)
	const studentId = Number(searchParams.get('studentId'))
	const projectId = Number(searchParams.get('projectId'))

	const sp = await prisma.studentProject.findUnique(
	{
		where: 
		{ 
			studentId_projectId: { studentId, projectId } 
		},
	})
	return NextResponse.json(sp)
}

export async function POST(req) 
{
	const unauthorized = await admin__APIguard()
	if(unauthorized) return unauthorized
	try
	{
		const body = await read__JSON(req)
		await assert__OFFERINGeditable(prisma, { projectId: body.projectId })
		const studentId = integer__ID(body.studentId, 'Student')
		const projectId = integer__ID(body.projectId, 'Project')
		const graded = body.graded === undefined ? undefined : boolean__VALUE(body.graded, 'Graded')
		const completed = body.completed === undefined ? undefined : boolean__VALUE(body.completed, 'Completed')
		if(graded === undefined && completed === undefined)
		{
			throw new Input__ERROR('Graded or completed is required.')
		}
		const data = {}
		if (graded !== undefined) data.graded = graded
		if (completed !== undefined) data.completed = completed

		const sp = await prisma.studentProject.upsert(
			{
				where: { studentId_projectId: { studentId, projectId}},
				update:	data,
				create: { studentId, projectId, graded: graded ?? false, completed: completed ?? false }
			})

			return NextResponse.json(sp)
	}catch (err)
	{
		return input__RESPONSE(err, 'Failed to save project status.')
	}
}
