import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import { input__RESPONSE, integer__ID, optional__STRING, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const projects = await prisma.project.findMany(
    {
      include: 
      {
        offering: {
          include: {
            class: true,
            semester: true,
          },
        },
        rubricItems: true,
        grades: {
          include: { rubricItem: true },
        },
        modifiers: true,
        studentProjects: true,
      },
    })
  
    return NextResponse.json(projects)
}

export async function POST(req) 
{
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  try 
  {
    const body = await read__JSON(req)
    await assert__OFFERINGeditable(prisma, { offeringId: body.offeringId })
    const created = await prisma.project.create({ data: {
      name      : required__STRING(body.name, 'Project name'),
      type      : optional__STRING(body.type, 'Project type', 100),
      description: optional__STRING(body.description, 'Description'),
      offeringId: integer__ID(body.offeringId, 'Class offering'),
    } })
    return NextResponse.json(created, { status: 201 })
  } catch (err) 
  {
    return input__RESPONSE(err, 'Unable to create project.')
  }
}
