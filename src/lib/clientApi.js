export async function request__JSON(url, options = {})
{
    const response = await fetch(url, options)
    const data = await response.json().catch(() => ({}))

    if(!response.ok)
    {
        throw new Error(data.error || data.message || `Request failed (${response.status})`)
    }

    return data
}

export function json__OPTIONS(method, body)
{
    return {
        method,
        headers: { 'Content-Type': 'application/json' },
        body   : JSON.stringify(body),
    }
}
