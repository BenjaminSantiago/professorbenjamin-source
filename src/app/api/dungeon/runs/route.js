import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { input__RESPONSE, integer__ID } from '@/lib/apiValidation'

export const dynamic = 'force-dynamic'

export async function GET(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const campaignId = integer__ID(new URL(request.url).searchParams.get('campaignId'), 'Campaign')
        const runs = await prisma.dungeonRun.findMany({
            where: { campaignId },
            orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
            take: 100,
            select: {
                id: true, startedAt: true, endedAt: true, score: true, extraCreditPoints: true, stateJson: true,
                student: { select: { first_name: true, last_name: true } },
            },
        })
        return NextResponse.json(runs.map(({ stateJson, ...run }) => {
            let state = {}
            try { state = JSON.parse(stateJson || '{}') || {} } catch {}
            return { ...run, seed: state.seed ?? null, outcome: state.outcome || (run.endedAt ? 'finished' : 'in progress'), stats: state.stats || null, review: 'pending' }
        }))
    }catch(error)
    {
        return input__RESPONSE(error, 'Unable to load dungeon runs.')
    }
}
