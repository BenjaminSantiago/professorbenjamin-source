import { NextResponse } from 'next/server'
import { get__SERVERsession } from '@/lib/authServer'

export async function GET()
{
    const session = await get__SERVERsession()

    if(!session)
    {
        return NextResponse.json({ authenticated: false }, { status: 401 })
    }

    return NextResponse.json({
        authenticated: true,
        role         : session.role,
    })
}
