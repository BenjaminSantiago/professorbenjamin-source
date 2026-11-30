import bcrypt from 'bcrypt'
import { NextResponse } from 'next/server'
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
import { input__RESPONSE, read__JSON } from '@/lib/apiValidation'

const LOGIN_TYPE = 'admin'

function invalid__LOGINresponse()
{
    return NextResponse.json(
        { error: 'Invalid username or password' },
        { status: 401 }
    )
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

    let body
    try
    {
        body = await read__JSON(request, { maximum_bytes: 16 * 1024 })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Invalid login request.')
    }

    const username = String(body?.username || '').trim()
    const password = String(body?.password || '')

    if(username.length > 200 || password.length > 500)
    {
        record__LOGINfailure(request, LOGIN_TYPE)
        return invalid__LOGINresponse()
    }
    const expected_username = process.env.ADMIN_USERNAME
    const password_hash = process.env.ADMIN_PASSWORD_HASH

    if(!expected_username || !password_hash)
    {
        return NextResponse.json(
            { error: 'Admin login is not configured' },
            { status: 503 }
        )
    }

    const password_matches = await bcrypt.compare(password, password_hash)
    const username_matches = username === expected_username

    if(!username_matches || !password_matches)
    {
        record__LOGINfailure(request, LOGIN_TYPE)
        return invalid__LOGINresponse()
    }

    clear__LOGINfailures(request, LOGIN_TYPE)

    const token = await create__SESSIONtoken({
        role   : 'admin',
        subject: expected_username,
    })
    const response = NextResponse.json({ ok: true, role: 'admin' })

    response.cookies.set(
        get__SESSIONcookieName('admin'),
        token,
        get__SESSIONcookieOptions()
    )

    return response
}
