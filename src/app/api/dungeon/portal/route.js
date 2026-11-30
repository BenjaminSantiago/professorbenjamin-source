import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { get__SERVERsession } from '@/lib/authServer'
import { input__RESPONSE, integer__ID } from '@/lib/apiValidation'
import { dungeon__UNLOCKstate } from '@/lib/dungeonCore'
import { dungeonConfiguration, dungeonPortal } from '@/lib/dungeonPortal.mjs'

export const dynamic = 'force-dynamic'

const include = {
    campaign: { include: { offering: { include: { enrollments: { select: { studentId: true, student: { select: { PNum: true } } } } } } } },
    responses: { select: { studentId: true, body: true, completedAt: true, submittedAt: true } },
    prerequisites: { include: { prerequisite: { select: { id: true, title: true, responses: { select: { studentId: true, completedAt: true } } } } } },
}

export async function GET(request)
{
    const session = await get__SERVERsession()
    if(!['admin', 'student'].includes(session?.role)) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401 })
    try {
        const query = new URL(request.url).searchParams
        const campaignId = query.has('campaignId') ? integer__ID(query.get('campaignId'), 'Campaign') : null
        const chamberId = query.has('chamberId') ? integer__ID(query.get('chamberId'), 'Chamber') : null
        const bundle = query.get('bundle') || 'igoes-beholder'
        if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(bundle) || (session.role === 'student' && !campaignId)) return NextResponse.json({ error: 'Chamber not found.' }, { status: 404 })
        const visible = session.role === 'admin' ? {} : { published: true, campaign: { published: true, offering: { enrollments: { some: { studentId: session.student_id } } } } }
        const candidates = await prisma.dungeonChamber.findMany({ where: { ...visible, ...(campaignId ? { campaignId } : {}), ...(chamberId ? { id: chamberId } : {}) }, include, orderBy: { id: 'asc' } })
        const source = candidates.find(chamber => dungeonConfiguration(chamber).map === bundle)
        if(!source) return NextResponse.json({ error: 'Chamber not found.' }, { status: 404 })
        const view = chamber => {
            const state = dungeon__UNLOCKstate({ offering: chamber.campaign.offering, chambers: [chamber] }, session.student_id)[0]
            return session.role === 'admin' ? { ...state, unlocked: true } : state
        }
        const sourceState = view(source)
        if(!sourceState.unlocked) return NextResponse.json({ error: 'This chamber is locked.' }, { status: 403 })
        const portal = dungeonPortal(source)
        const result = { ...portal, source: { campaignId: source.campaignId, chamberId: source.id, role: session.role }, destination: null }
        if(portal.destinationChamberId === null) return NextResponse.json(result)
        const destinations = await prisma.dungeonChamber.findMany({ where: { ...visible, campaign: { ...(visible.campaign || {}), offeringId: source.campaign.offeringId }, ...(Number.isSafeInteger(portal.destinationChamberId) ? { id: portal.destinationChamberId } : {}) }, include, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] })
        const destination = destinations.find(chamber => chamber.id !== source.id && (portal.destinationChamberId !== 'default' || dungeonConfiguration(chamber).map === 'doorless-dungeon'))
        if(!destination) return NextResponse.json({ ...result, unavailable: 'The next chamber is not available yet.' })
        const next = view(destination)
        if(query.get('follow') === '1' && session.role !== 'admin' && !sourceState.completed) return NextResponse.json({ error: 'Complete this chamber before using its portal.' }, { status: 403 })
        if(!next.unlocked) return NextResponse.json({ ...result, unavailable: 'The next chamber is still locked.' })
        const map = dungeonConfiguration(destination).map
        if(typeof map !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(map)) return NextResponse.json({ ...result, unavailable: 'The next chamber has no playable dungeon.' })
        return NextResponse.json({ ...result, destination: {
            url: `/api/dungeon/assets/campaigns/${destination.campaignId}/${map}/index.html?chamberId=${destination.id}`,
            state: { viewer: { role: session.role }, campaign: { id: destination.campaignId, name: destination.campaign.name, slug: destination.campaign.slug }, chambers: [next], currentChamberId: destination.id },
        } })
    } catch(error) { return input__RESPONSE(error, 'Unable to load the portal destination.') }
}
