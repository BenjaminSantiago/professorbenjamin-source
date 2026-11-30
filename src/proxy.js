import { NextResponse } from 'next/server'
import { get__REQUESTsession } from '@/lib/authSession'
import { has__SAFErequestOrigin } from '@/lib/requestOriginCore.mjs'
import { is__PUBLICgroupBoardRequest } from '@/lib/groupBoardEmbed.mjs'

const PUBLIC_API_PATHS = new Set([
    '/api/auth/admin-login',
    '/api/auth/student-login',
    '/api/auth/logout',
    '/api/auth/session',
])

const ADMIN_PAGE_PREFIXES = [
    '/grader',
    '/updater',
    '/class_grade_viewer',
    '/teacher_mode',
    '/attendance',
    '/teacher/',
]

function is__MUTATIONmethod(method)
{
    return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
}

function has__SAFEorigin(request)
{
    return has__SAFErequestOrigin({
        origin        : request.headers.get('origin'),
        host          : request.headers.get('host'),
        forwarded_host: request.headers.get('x-forwarded-host'),
    })
}

function unauthorized__API()
{
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function proxy(request)
{
    const path = request.nextUrl.pathname

    if(is__MUTATIONmethod(request.method) && !has__SAFEorigin(request))
    {
        return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 })
    }

    if(PUBLIC_API_PATHS.has(path)) return NextResponse.next()
    if(is__PUBLICgroupBoardRequest(request.method, path)) return NextResponse.next()

    if(request.method === 'GET' && path.startsWith('/api/page-pdf/'))
    {
        return NextResponse.next()
    }

    const session = await get__REQUESTsession(request)

    if(path === '/teacher' && session?.role === 'admin')
    {
        return NextResponse.redirect(new URL('/teacher_mode', request.url))
    }

    if(path === '/api/student-grades')
    {
        return session?.role === 'student' || session?.role === 'admin'
            ? NextResponse.next()
            : unauthorized__API()
    }

    if(path.startsWith('/api/dungeon/'))
    {
        return session?.role === 'student' || session?.role === 'admin'
            ? NextResponse.next()
            : unauthorized__API()
    }

    if(path.startsWith('/api/'))
    {
        return session?.role === 'admin'
            ? NextResponse.next()
            : unauthorized__API()
    }

    if(ADMIN_PAGE_PREFIXES.some(prefix => path.startsWith(prefix)))
    {
        if(session?.role === 'admin') return NextResponse.next()

        const login_url = new URL('/teacher', request.url)
        login_url.searchParams.set('next', path)
        return NextResponse.redirect(login_url)
    }

    return NextResponse.next()
}

export const config = {
    matcher: [
        '/api/:path*',
        '/grader/:path*',
        '/updater/:path*',
        '/class_grade_viewer/:path*',
        '/teacher_mode/:path*',
        '/attendance/:path*',
        '/teacher/:path*',
    ],
}
