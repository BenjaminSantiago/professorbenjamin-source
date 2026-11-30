import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { admin__APIguard } from '@/lib/authServer'
import { input__RESPONSE, read__JSON } from '@/lib/apiValidation'

function valid__HTTPSurl(value)
{
    try
    {
        const url = new URL(value)
        return url.protocol === 'https:'
    }catch
    {
        return false
    }
}

function valid__SLUG(value)
{
    return !value || /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(value)
}

export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const offerings = await prisma.classOffering.findMany({
        orderBy: { semester: { year: 'desc' } },
        include: {
            class     : true,
            semester  : true,
            classLinks: { orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] },
            projects  : {
                orderBy: { name: 'asc' },
                include: {
                    rubricItems: true,
                    milestones : { orderBy: { date: 'asc' } },
                },
            },
        },
    })

    return NextResponse.json(offerings)
}

async function save__OFFERINGsettings(body)
{
    const offering_id = Number(body.offeringId)
    const message = String(body.gradesInProgressMessage || '').trim()

    if(!Number.isInteger(offering_id))
    {
        return NextResponse.json({ error: 'Invalid offering' }, { status: 400 })
    }

    const offering = await prisma.classOffering.update({
        where: { id: offering_id },
        data: {
            gradesInProgress       : !!body.gradesInProgress,
            gradesInProgressMessage: message || null,
        },
    })

    return NextResponse.json(offering)
}

async function save__CLASSlink(body)
{
    const offering_id = Number(body.offeringId)
    const label = String(body.label || '').trim()
    const url = String(body.url || '').trim()
    const sort_order = Number(body.sortOrder || 0)

    if(!Number.isInteger(offering_id) || !label || !valid__HTTPSurl(url))
    {
        return NextResponse.json(
            { error: 'A label and valid HTTPS URL are required' },
            { status: 400 }
        )
    }

    const link = await prisma.classLink.create({
        data: {
            offeringId: offering_id,
            label,
            url,
            sortOrder: Number.isFinite(sort_order) ? sort_order : 0,
        },
    })

    return NextResponse.json(link)
}

async function save__PROJECT(body)
{
    const offering_id = Number(body.offeringId)
    const name = String(body.name || '').trim()
    const slug = String(body.slug || '').trim() || null
    const page_slug = String(body.pageSlug || '').trim() || null

    if(!Number.isInteger(offering_id) || !name || !valid__SLUG(slug) || !valid__SLUG(page_slug))
    {
        return NextResponse.json({ error: 'Invalid project details' }, { status: 400 })
    }

    const project = await prisma.project.create({
        data: {
            offeringId: offering_id,
            name,
            slug,
            pageSlug   : page_slug,
            description: String(body.description || '').trim() || null,
            type       : String(body.type || '').trim() || null,
            published  : body.published !== false,
        },
    })

    return NextResponse.json(project)
}

async function save__MILESTONE(body)
{
    const project_id = Number(body.projectId)
    const kind = String(body.kind || '').trim().toUpperCase()
    const label = String(body.label || '').trim()
    const date = new Date(`${body.date}T12:00:00.000Z`)

    if(
        !Number.isInteger(project_id) ||
        !kind ||
        !label ||
        Number.isNaN(date.getTime())
    )
    {
        return NextResponse.json({ error: 'Invalid project milestone' }, { status: 400 })
    }

    const milestone = await prisma.projectMilestone.create({
        data: { projectId: project_id, kind, label, date },
    })

    return NextResponse.json(milestone)
}

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    let body
    try
    {
        body = await read__JSON(request)
        await assert__OFFERINGeditable(prisma, body.action === 'milestone' ? { projectId: body.projectId } : { offeringId: body.offeringId })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Invalid request body.')
    }

    if(body.action === 'offering-settings') return save__OFFERINGsettings(body)
    if(body.action === 'class-link') return save__CLASSlink(body)
    if(body.action === 'project') return save__PROJECT(body)
    if(body.action === 'milestone') return save__MILESTONE(body)

    return NextResponse.json({ error: 'Unknown settings action' }, { status: 400 })
}
