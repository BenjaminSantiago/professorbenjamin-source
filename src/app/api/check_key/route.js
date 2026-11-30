import { NextResponse } from 'next/server'
import { require__ADMINsession } from '@/lib/authServer'

export async function GET()
{
      const session = await require__ADMINsession()
      return NextResponse.json({ ok: !!session })
}
