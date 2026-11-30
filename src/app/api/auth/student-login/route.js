import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
    create__SESSIONtoken,
    get__SESSIONcookieName,
    get__SESSIONcookieOptions,
} from '@/lib/authSession'
import {
    clear__LOGINfailures,
    is__LOGINblocked,
    record__LOGINfailure,
} from '@/lib/loginRateLimit'
import { read__JSON } from '@/lib/apiValidation'

const LOGIN_TYPE = 'student'

function normalize__PNUM(value)
{
    return String(value || '').replace(/\s+/g, '').toUpperCase()
}

export async function POST(request)
{
    if(is__LOGINblocked(request, LOGIN_TYPE))
    {
        return NextResponse.json(
            { error: 'Too many attempts. Try again later.' },
            { status: 429 }
        )
    }

    const body = await read__JSON(request, { maximum_bytes: 8 * 1024 }).catch(() => null)
    const supplied_pnum = normalize__PNUM(body?.pnum)

    if(!supplied_pnum || supplied_pnum.length > 24)
    {
        record__LOGINfailure(request, LOGIN_TYPE)
        return NextResponse.json(
            { error: 'Unable to sign in with that P-number' },
            { status: 401 }
        )
    }

    const student = await prisma.student.findFirst({
        where: {
            OR: [
                { PNum: supplied_pnum },
                { PNum: String(body?.pnum || '').trim() },
            ],
        },
        select: { id: true },
    })

    if(!student)
    {
        record__LOGINfailure(request, LOGIN_TYPE)
        return NextResponse.json(
            { error: 'Unable to sign in with that P-number' },
            { status: 401 }
        )
    }

    clear__LOGINfailures(request, LOGIN_TYPE)

    const token = await create__SESSIONtoken({
        role      : 'student',
        student_id: student.id,
    })
    const response = NextResponse.json({ ok: true, role: 'student' })

    response.cookies.set(
        get__SESSIONcookieName('student'),
        token,
        get__SESSIONcookieOptions()
    )

    return response
}
