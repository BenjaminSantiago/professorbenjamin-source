const SESSION_COOKIES = {
    admin  : 'professorbenjamin_admin_session',
    student: 'professorbenjamin_student_session',
}
const SESSION_SECONDS = 60 * 60 * 8

function get__AUTHsecret()
{
    const secret = process.env.AUTH_SECRET

    if(!secret || secret.length < 32)
    {
        throw new Error('AUTH_SECRET must contain at least 32 characters')
    }

    return secret
}

function encode__BASE64url(value)
{
    const bytes = typeof value === 'string'
        ? new TextEncoder().encode(value)
        : value

    let binary = ''

    for(const byte of bytes)
    {
        binary += String.fromCharCode(byte)
    }

    return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '')
}

function decode__BASE64url(value)
{
    const normalized = value
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(value.length / 4) * 4, '=')
    const binary = atob(normalized)
    const bytes = new Uint8Array(binary.length)

    for(let i = 0; i < binary.length; i++)
    {
        bytes[i] = binary.charCodeAt(i)
    }

    return bytes
}

async function sign__VALUE(value)
{
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(get__AUTHsecret()),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    )
    const signature = await crypto.subtle.sign(
        'HMAC',
        key,
        new TextEncoder().encode(value)
    )

    return new Uint8Array(signature)
}

function compare__BYTES(left, right)
{
    if(left.length !== right.length) return false

    let difference = 0

    for(let i = 0; i < left.length; i++)
    {
        difference |= left[i] ^ right[i]
    }

    return difference === 0
}

export function get__SESSIONcookieName(role)
{
    return SESSION_COOKIES[role]
}

export function get__SESSIONcookieNames()
{
    return Object.values(SESSION_COOKIES)
}

export function get__SESSIONcookieOptions()
{
    return {
        httpOnly: true,
        secure  : process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path    : '/',
        maxAge  : SESSION_SECONDS,
    }
}

export async function create__SESSIONtoken(session)
{
    const now = Math.floor(Date.now() / 1000)
    const payload = encode__BASE64url(JSON.stringify({
        ...session,
        issued_at : now,
        expires_at: now + SESSION_SECONDS,
    }))
    const signature = encode__BASE64url(await sign__VALUE(payload))

    return `${payload}.${signature}`
}

export async function verify__SESSIONtoken(token)
{
    if(!token || typeof token !== 'string') return null

    const [payload, supplied_signature, extra] = token.split('.')

    if(!payload || !supplied_signature || extra) return null

    try
    {
        const expected_signature = await sign__VALUE(payload)
        const actual_signature = decode__BASE64url(supplied_signature)

        if(!compare__BYTES(expected_signature, actual_signature)) return null

        const session = JSON.parse(
            new TextDecoder().decode(decode__BASE64url(payload))
        )
        const now = Math.floor(Date.now() / 1000)

        if(!session.expires_at || session.expires_at <= now) return null
        if(session.role !== 'admin' && session.role !== 'student') return null

        return session
    }catch
    {
        return null
    }
}

export async function get__REQUESTsession(request)
{
    for(const role of ['admin', 'student'])
    {
        const token = request.cookies.get(SESSION_COOKIES[role])?.value
        const session = await verify__SESSIONtoken(token)

        if(session?.role === role) return session
    }

    return null
}
