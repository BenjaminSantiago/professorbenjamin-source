import fs from 'node:fs/promises'
import path from 'node:path'
import { load__GROUPboardDefinition } from '@/lib/groupBoardServer'
import { input__RESPONSE } from '@/lib/apiValidation'

export const runtime = 'nodejs'

export async function GET(_request, context)
{
    try
    {
        const { classCode, semester } = await context.params
        await load__GROUPboardDefinition(classCode, semester)
        const html = await fs.readFile(path.join(process.cwd(), 'public/html/group-board/index.html'), 'utf8')
        return new Response(html, {
            headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'private, no-store',
                'Content-Security-Policy': [
                    "default-src 'self'",
                    "script-src 'self'",
                    "style-src 'self' 'unsafe-inline'",
                    "font-src 'self'",
                    "connect-src 'self'",
                    "img-src 'self' data:",
                    "object-src 'none'",
                    "base-uri 'none'",
                    "form-action 'self'",
                    "frame-ancestors 'self'",
                ].join('; '),
            },
        })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Unable to open the project board.')
    }
}
