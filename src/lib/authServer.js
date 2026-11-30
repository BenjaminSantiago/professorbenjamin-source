import 'server-only'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
    get__SESSIONcookieName,
    verify__SESSIONtoken,
} from '@/lib/authSession'

export async function get__SERVERsession()
{
    const cookie_store = await cookies()

    for(const role of ['admin', 'student'])
    {
        const token = cookie_store.get(get__SESSIONcookieName(role))?.value
        const session = await verify__SESSIONtoken(token)

        if(session?.role === role) return session
    }

    return null
}

export async function require__ADMINsession()
{
    const session = await get__SERVERsession()
    return session?.role === 'admin' ? session : null
}

export async function require__STUDENTsession()
{
    const cookie_store = await cookies()
    const token = cookie_store.get(get__SESSIONcookieName('student'))?.value
    const session = await verify__SESSIONtoken(token)
    return session?.role === 'student' ? session : null
}

export async function admin__APIguard()
{
    const session = await require__ADMINsession()
    return session
        ? null
        : NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}
