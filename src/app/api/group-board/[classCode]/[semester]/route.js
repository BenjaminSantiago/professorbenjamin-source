import { NextResponse } from 'next/server'
import { admin__APIguard, get__SERVERsession } from '@/lib/authServer'
import { input__RESPONSE, read__JSON } from '@/lib/apiValidation'
import { load__GROUPboard, save__GROUPboard } from '@/lib/groupBoardServer'
import { has__SAFErequestOrigin } from '@/lib/requestOriginCore.mjs'

export const dynamic = 'force-dynamic'

const private__HEADERS = { 'Cache-Control': 'private, no-store' }

export async function GET(request, { params })
{
    try
    {
        const { classCode, semester } = await params
        const [state, session] = await Promise.all([
            load__GROUPboard(classCode, semester),
            get__SERVERsession(),
        ])
        return NextResponse.json({ ...state, canEdit: session?.role === 'admin' }, { headers: private__HEADERS })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to load the project board.')
    }
}

export async function PUT(request, { params })
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    if(!has__SAFErequestOrigin({
        origin: request.headers.get('origin'),
        host: request.headers.get('host'),
        forwarded_host: request.headers.get('x-forwarded-host'),
    }))
    {
        return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 })
    }

    try
    {
        const { classCode, semester } = await params
        const payload = await read__JSON(request, { maximum_bytes: 512 * 1024 })
        const state = await save__GROUPboard(classCode, semester, payload)
        return NextResponse.json({ ...state, canEdit: true }, { headers: private__HEADERS })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to save the project board.')
    }
}
