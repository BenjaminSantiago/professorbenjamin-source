function first__HEADERvalue(value)
{
    return String(value || '').split(',')[0].trim().toLowerCase()
}

export function has__SAFErequestOrigin({ origin, host, forwarded_host })
{
    if(!origin) return true

    let origin_host

    try
    {
        origin_host = new URL(origin).host.toLowerCase()
    }
    catch
    {
        return false
    }

    const allowed_hosts = [forwarded_host, host]
        .map(first__HEADERvalue)
        .filter(Boolean)

    return allowed_hosts.includes(origin_host)
}
