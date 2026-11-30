import fs from 'fs/promises'
import path from 'path'
import { get__SERVERsession } from '@/lib/authServer'
import { dungeon__ASSETrequest } from '@/lib/dungeonCore'
import { dungeon__BUNDLEallowed } from '@/lib/dungeonBundleAccess'
import { dungeon__SHAREDasset } from '@/lib/dungeonSharedAssets.mjs'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const ROOT = path.join(process.cwd(), 'private', 'dungeons')
const TYPES = new Map([
    ['.css', 'text/css; charset=utf-8'],
    ['.html', 'text/html; charset=utf-8'],
    ['.gif', 'image/gif'],
    ['.jpeg', 'image/jpeg'],
    ['.jpg', 'image/jpeg'],
    ['.js', 'text/javascript; charset=utf-8'],
    ['.json', 'application/json; charset=utf-8'],
    ['.png', 'image/png'],
    ['.svg', 'image/svg+xml'],
    ['.ttf', 'font/ttf'],
    ['.wav', 'audio/wav'],
    ['.woff', 'font/woff'],
    ['.woff2', 'font/woff2'],
    ['.webp', 'image/webp'],
])

function response__HEADERS(extension)
{
    return {
        'Cache-Control'          : 'private, no-store, max-age=0',
        'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self';",
        'Content-Type'           : TYPES.get(extension) || 'application/octet-stream',
        'Referrer-Policy'        : 'no-referrer',
        'X-Content-Type-Options' : 'nosniff',
    }
}

export async function GET(request, { params })
{
    const session = await get__SERVERsession()
    if(!session) return new Response('Not found', { status: 404 })

    const { asset } = await params
    let asset_request
    try { asset_request = dungeon__ASSETrequest(asset) }
    catch { return new Response('Not found', { status: 404 }) }
    if(asset_request.fileSegments[0] === 'sound-lab' && session.role !== 'admin') return new Response('Not found', { status: 404 })

    if(session.role === 'student')
    {
        if(!asset_request.campaignId || asset_request.scope === 'teacher-source')
        {
            return new Response('Not found', { status: 404 })
        }
        const campaign = await prisma.dungeonCampaign.findFirst({
            where: {
                id: asset_request.campaignId,
                published: true,
                offering: { enrollments: { some: { studentId: session.student_id } } },
            },
            select: {
                id: true,
                ...(asset_request.scope === 'campaign' ? {
                    chambers: {
                        where: { published: true },
                        select: { published: true, configurationJson: true },
                    },
                } : {}),
            },
        })
        if(!campaign) return new Response('Not found', { status: 404 })
        if(
            asset_request.scope === 'campaign' &&
            !dungeon__BUNDLEallowed(asset_request.fileSegments[0], campaign.chambers)
        ) return new Response('Not found', { status: 404 })
    }

    const shared_asset = dungeon__SHAREDasset(asset_request.fileSegments)
    if(asset_request.fileSegments[1] === 'shared' && !shared_asset)
    {
        return new Response('Not found', { status: 404 })
    }
    const file_path = path.resolve(ROOT, ...(shared_asset || asset_request.fileSegments))
    if(file_path !== ROOT && !file_path.startsWith(`${ROOT}${path.sep}`))
    {
        return new Response('Not found', { status: 404 })
    }

    const extension = path.extname(file_path).toLowerCase()
    if(!TYPES.has(extension)) return new Response('Not found', { status: 404 })

    const file = await fs.readFile(file_path).catch(() => null)
    if(!file) return new Response('Not found', { status: 404 })

    return new Response(file, { headers: response__HEADERS(extension) })
}
