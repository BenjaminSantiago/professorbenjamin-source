import { NextResponse } from 'next/server'
import { admin__APIguard } from '@/lib/authServer'

export const dynamic = 'force-dynamic'

export async function GET()
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    return NextResponse.json({ error: 'Not found' }, { status: 404 })
}
