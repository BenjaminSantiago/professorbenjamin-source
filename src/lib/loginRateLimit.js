const login_attempts = new Map()
const WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS = 8
const MAX_TRACKED_CLIENTS = 5000
let operation_count = 0

function prune__LOGINattempts(now)
{
    operation_count += 1
    if(operation_count % 100 !== 0 && login_attempts.size < MAX_TRACKED_CLIENTS) return

    for(const [key, attempt] of login_attempts)
    {
        if(now - attempt.started_at > WINDOW_MS) login_attempts.delete(key)
    }

    while(login_attempts.size >= MAX_TRACKED_CLIENTS)
    {
        const oldest_key = login_attempts.keys().next().value
        if(oldest_key == null) break
        login_attempts.delete(oldest_key)
    }
}

function get__CLIENTkey(request, login_type)
{
    const forwarded = request.headers.get('x-forwarded-for')
    const direct = request.headers.get('x-real-ip')
    const address = (forwarded?.split(',')[0]?.trim() || direct?.trim() || 'local').slice(0, 64)
    return `${login_type}:${address}`
}

export function is__LOGINblocked(request, login_type)
{
    const key = get__CLIENTkey(request, login_type)
    const now = Date.now()
    prune__LOGINattempts(now)
    const attempt = login_attempts.get(key)

    if(!attempt || now - attempt.started_at > WINDOW_MS)
    {
        login_attempts.delete(key)
        return false
    }

    return attempt.count >= MAX_ATTEMPTS
}

export function record__LOGINfailure(request, login_type)
{
    const key = get__CLIENTkey(request, login_type)
    const now = Date.now()
    prune__LOGINattempts(now)
    const attempt = login_attempts.get(key)

    if(!attempt || now - attempt.started_at > WINDOW_MS)
    {
        login_attempts.set(key, { count: 1, started_at: now })
        return
    }

    attempt.count += 1
    login_attempts.set(key, attempt)
}

export function clear__LOGINfailures(request, login_type)
{
    login_attempts.delete(get__CLIENTkey(request, login_type))
}
