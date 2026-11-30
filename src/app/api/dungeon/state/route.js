import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { get__SERVERsession } from '@/lib/authServer'
import { dungeon__PUBLISHEDview, dungeon__UNLOCKstate } from '@/lib/dungeonCore'
import { input__RESPONSE, integer__ID, read__JSON, required__STRING } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

const campaign__INCLUDE = {
    offering: {
        include: {
            enrollments: {
                select: { studentId: true, student: { select: { PNum: true } } },
            },
        },
    },
    chambers: {
        include: {
            responses: { select: { studentId: true, body: true, completedAt: true, submittedAt: true } },
            prerequisites: {
                include: {
                    prerequisite: {
                        select: {
                            id       : true,
                            title    : true,
                            responses: { select: { studentId: true, completedAt: true } },
                        },
                    },
                },
            },
        },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    },
}

async function campaign__FOR(id, session)
{
    const campaign = await prisma.dungeonCampaign.findUnique({
        where: { id },
        include: campaign__INCLUDE,
    })
    if(!campaign) return null
    if(session.role === 'admin') return campaign
    if(!campaign.published) return null

    const enrolled = campaign.offering.enrollments.some(item => item.studentId === session.student_id)
    return enrolled ? campaign : null
}

export async function GET(request)
{
    const session = await get__SERVERsession()
    if(!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    try
    {
        const campaign_id = integer__ID(new URL(request.url).searchParams.get('campaignId'), 'Campaign')
        const campaign = await campaign__FOR(campaign_id, session)
        if(!campaign) return NextResponse.json({ error: 'Dungeon campaign not found' }, { status: 404 })

        const visible_campaign = session.role === 'admin' ? campaign : dungeon__PUBLISHEDview(campaign)
        const chambers = dungeon__UNLOCKstate(visible_campaign, session.student_id)
            .map(chamber => session.role === 'admin' ? { ...chamber, unlocked: true } : chamber)

        return NextResponse.json({
            viewer: { role: session.role },
            campaign: {
                id                 : campaign.id,
                name               : campaign.name,
                slug               : campaign.slug,
                freePlayEnabled    : campaign.freePlayEnabled,
                classSessionActive : campaign.classSessionActive,
                breakMode          : campaign.breakMode,
                completed          : chambers.length > 0 && chambers.every(chamber => chamber.completed),
            },
            chambers,
        })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to load dungeon state.')
    }
}

export async function POST(request)
{
    const session = await get__SERVERsession()
    if(session?.role !== 'student') return NextResponse.json({ error: 'Student sign-in required' }, { status: 401 })

    try
    {
        const body = await read__JSON(request, { maximum_bytes: 16 * 1024 })
        const campaign_id = integer__ID(body.campaignId, 'Campaign')
        const chamber_id = integer__ID(body.chamberId, 'Chamber')
        const campaign = await campaign__FOR(campaign_id, session)
        if(!campaign) return NextResponse.json({ error: 'Dungeon campaign not found' }, { status: 404 })

        const state = dungeon__UNLOCKstate(dungeon__PUBLISHEDview(campaign), session.student_id)
        const chamber = state.find(item => item.id === chamber_id)
        if(!chamber || !chamber.unlocked) return NextResponse.json({ error: 'That chamber is still locked' }, { status: 403 })

        if(body.action === 'complete')
        {
            const completed_at = new Date()
            const response = await prisma.dungeonResponse.upsert({
                where: { chamberId_studentId: { chamberId: chamber_id, studentId: session.student_id } },
                create: {
                    chamberId: chamber_id,
                    studentId: session.student_id,
                    body: '',
                    completedAt: completed_at,
                },
                update: { completedAt: completed_at },
                select: { id: true, completedAt: true, submittedAt: true },
            })
            return NextResponse.json({ ok: true, completed: true, response })
        }

        const response_body = required__STRING(body.response, 'Response', 12000)
        if(!chamber.responseRequired) return NextResponse.json({ error: 'That chamber does not accept responses' }, { status: 400 })

        const response = await prisma.dungeonResponse.upsert({
            where: { chamberId_studentId: { chamberId: chamber_id, studentId: session.student_id } },
            create: { chamberId: chamber_id, studentId: session.student_id, body: response_body },
            update: { body: response_body, submittedAt: new Date() },
            select: { id: true, submittedAt: true },
        })
        return NextResponse.json({ ok: true, response })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to save dungeon response.')
    }
}
