import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { admin__APIguard } from '@/lib/authServer'
import { integer__ID } from '@/lib/apiValidation'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const MAXIMUM_BYTES = 5 * 1024 * 1024
const TYPES = new Map([
    ['image/gif', '.gif'],
    ['image/jpeg', '.jpg'],
    ['image/png', '.png'],
    ['image/webp', '.webp'],
])

function has__MAGIC(bytes, type)
{
    if(type === 'image/png') return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    if(type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    if(type === 'image/gif') return String.fromCharCode(...bytes.slice(0, 6)).startsWith('GIF8')
    if(type === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    return false
}

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    const declared_length = Number(request.headers.get('content-length'))
    if(Number.isFinite(declared_length) && declared_length > MAXIMUM_BYTES + 64 * 1024)
    {
        return NextResponse.json({ error: 'Image must be 5 MB or smaller.' }, { status: 413 })
    }

    const form = await request.formData().catch(() => null)
    const file = form?.get('file')
    let campaign_id
    try { campaign_id = integer__ID(form?.get('campaignId'), 'Campaign') }
    catch { return NextResponse.json({ error: 'Choose a valid dungeon campaign.' }, { status: 400 }) }

    const campaign = await prisma.dungeonCampaign.findUnique({
        where: { id: campaign_id },
        select: { id: true },
    })
    if(!campaign) return NextResponse.json({ error: 'Dungeon campaign not found.' }, { status: 404 })

    if(!(file instanceof File) || !TYPES.has(file.type) || file.size < 1 || file.size > MAXIMUM_BYTES)
    {
        return NextResponse.json({ error: 'Choose a PNG, JPEG, GIF, or WebP image up to 5 MB.' }, { status: 400 })
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if(!has__MAGIC(bytes, file.type))
    {
        return NextResponse.json({ error: 'The file contents do not match its image type.' }, { status: 400 })
    }

    const filename = `${randomUUID()}${TYPES.get(file.type)}`
    const directory = path.join(process.cwd(), 'private', 'dungeons', 'uploads', String(campaign_id))
    await fs.mkdir(directory, { recursive: true })
    await fs.writeFile(path.join(directory, filename), bytes, { flag: 'wx' })

    return NextResponse.json({
        path: `/api/dungeon/assets/uploads/${campaign_id}/${filename}`,
        name: file.name,
    }, { status: 201 })
}
