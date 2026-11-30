import { NextResponse } from 'next/server'
import {
    get__SESSIONcookieName,
    get__SESSIONcookieNames,
    get__SESSIONcookieOptions,
} from '@/lib/authSession'
import { read__JSON } from '@/lib/apiValidation'

export async function POST(request)
{
    const response = NextResponse.json({ ok: true })
    const body = await read__JSON(request, { maximum_bytes: 1024 }).catch(() => ({}))
    const cookie_names = body.role === 'admin' || body.role === 'student'
        ? [get__SESSIONcookieName(body.role)]
        : get__SESSIONcookieNames()

    for(const cookie_name of cookie_names)
    {
        response.cookies.set(
            cookie_name,
            '',
            { ...get__SESSIONcookieOptions(), maxAge: 0 }
        )
    }

    return response
}
