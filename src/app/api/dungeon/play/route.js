import { NextResponse } from 'next/server'
import { randomInt } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { get__SERVERsession } from '@/lib/authServer'
import { finite__NUMBER, input__RESPONSE, integer__ID, read__JSON } from '@/lib/apiValidation'
import { dungeon__PLAYaccess, dungeon__RUNresult } from '@/lib/dungeonPlayCore'

export const dynamic = 'force-dynamic'

async function play__ACCESS(campaign_id, session)
{
    const campaign = await prisma.dungeonCampaign.findUnique({
        where: { id: campaign_id },
        include: { offering: { include: { enrollments: { select: { studentId: true } } } } },
    })
    return { ...dungeon__PLAYaccess(campaign, session), campaign }
}

export async function GET(request)
{
    const session = await get__SERVERsession()
    try
    {
        const campaign_id = integer__ID(new URL(request.url).searchParams.get('campaignId'), 'Campaign')
        const access = await play__ACCESS(campaign_id, session)
        return NextResponse.json({ allowed: access.allowed, reason: access.reason }, { status: access.allowed ? 200 : 403 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to check play access.')
    }
}

export async function POST(request)
{
    const session = await get__SERVERsession()
    if(!['student', 'admin'].includes(session?.role)) return NextResponse.json({ error: 'Sign-in required' }, { status: 401 })

    try
    {
        const body = await read__JSON(request)
        const campaign_id = integer__ID(body.campaignId, 'Campaign')
        const access = await play__ACCESS(campaign_id, session)
        if(body.action === 'start')
        {
            if(!access.allowed) return NextResponse.json({ error: access.reason }, { status: 403 })
            if(session.role === 'admin') return NextResponse.json({
                ok: true, preview: true, tracked: false, run: null, seed: randomInt(1, 2147483647),
            })
            const result = await prisma.$transaction(async transaction => {
                const active = await transaction.dungeonRun.findFirst({
                    where: { campaignId: campaign_id, studentId: session.student_id, endedAt: null },
                    orderBy: { startedAt: 'desc' },
                    select: { id: true, startedAt: true, stateJson: true },
                })
                let previous = null
                try { previous = JSON.parse(active?.stateJson || 'null') } catch {}
                if(active && Number.isSafeInteger(previous?.seed)) return { run: { id: active.id, startedAt: active.startedAt }, seed: previous.seed }
                const seed = randomInt(1, 2147483647)
                const run = await transaction.dungeonRun.create({
                    data: {
                        campaignId: campaign_id, studentId: session.student_id,
                        stateJson: JSON.stringify({ version: 1, seed, review: 'pending', scoreSource: 'student-reported' }),
                    },
                    select: { id: true, startedAt: true },
                })
                return { run, seed }
            })
            return NextResponse.json({ ok: true, tracked: true, ...result }, { status: 201 })
        }

        if(body.action === 'finish')
        {
            if(session.role !== 'student') return NextResponse.json({ error: 'Teacher previews do not record student runs.' }, { status: 400 })
            // An already-started run can be submitted after activation is switched off.
            if(!access.campaign?.published || !access.campaign.offering.enrollments.some(item => item.studentId === session.student_id))
                return NextResponse.json({ error: 'This dungeon is not available.' }, { status: 403 })
            const run_id = integer__ID(body.runId, 'Run')
            const score = finite__NUMBER(body.score ?? 0, 'Score', { minimum: 0, maximum: 1000000 })
            const result = dungeon__RUNresult(body)
            const existing = await prisma.dungeonRun.findFirst({
                where: { id: run_id, campaignId: campaign_id, studentId: session.student_id, endedAt: null },
                select: { id: true, stateJson: true },
            })
            if(!existing) return NextResponse.json({ error: 'Active run not found' }, { status: 404 })

            let initial = {}
            try { initial = JSON.parse(existing.stateJson || '{}') || {} } catch {}
            const updated = await prisma.dungeonRun.updateMany({
                where: { id: run_id, studentId: session.student_id, campaignId: campaign_id, endedAt: null },
                data: { score: Math.round(score), endedAt: new Date(), extraCreditPoints: 0, stateJson: JSON.stringify({ version: 1, seed: initial.seed, ...result }) },
            })
            if(updated.count !== 1) return NextResponse.json({ error: 'This run was already submitted.' }, { status: 409 })
            const run = await prisma.dungeonRun.findUnique({
                where: { id: run_id },
                select: { id: true, score: true, endedAt: true, extraCreditPoints: true },
            })
            return NextResponse.json({ ok: true, run, note: 'Extra credit remains pending teacher review.' })
        }

        return NextResponse.json({ error: 'Action must be start or finish' }, { status: 400 })
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to update dungeon run.')
    }
}
