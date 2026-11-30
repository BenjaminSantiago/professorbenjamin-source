import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { prisma } from "@/lib/prisma";
import { NextResponse } from 'next/server';
import { admin__APIguard } from '@/lib/authServer'
import {
    boolean__VALUE,
    Input__ERROR,
    input__RESPONSE,
    integer__ID,
    optional__STRING,
    read__JSON,
    required__STRING,
} from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET(req, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const { id: rawId } = await params
        const id = integer__ID(rawId, 'Project')
        const project = await prisma.project.findUnique({
            where: { id },
            include: { offering: true, rubricItems: true, modifiers: true },
        })

        if(!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 })
        return NextResponse.json(project)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to load project.')
    }
}

export async function POST(req, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const { id: rawId } = await params
        const id = integer__ID(rawId, 'Project')
        await assert__OFFERINGeditable(prisma, { projectId: id })
        const body = await read__JSON(req)
        const data = {}

        if(Object.hasOwn(body, 'name')) data.name = required__STRING(body.name, 'Project name')
        if(Object.hasOwn(body, 'description')) data.description = optional__STRING(body.description, 'Description')
        if(Object.hasOwn(body, 'type')) data.type = optional__STRING(body.type, 'Project type', 100)
        if(Object.hasOwn(body, 'slug')) data.slug = optional__STRING(body.slug, 'Slug', 128)
        if(Object.hasOwn(body, 'pageSlug')) data.pageSlug = optional__STRING(body.pageSlug, 'Page slug', 128)
        if(Object.hasOwn(body, 'published')) data.published = boolean__VALUE(body.published, 'Published')
        if(Object.keys(data).length === 0) throw new Input__ERROR('No editable project fields were provided.')

        const updated = await prisma.project.update({ where: { id }, data })

        return NextResponse.json(updated)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to update project.')
    }
}

export async function DELETE(req, { params } )
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const { id: rawId } = await params
        const id = integer__ID(rawId, 'Project')
        await assert__OFFERINGeditable(prisma, { projectId: id })
        const deleted = await prisma.project.delete({ where: { id } })

        return NextResponse.json(deleted)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to delete project.')
    }
}
