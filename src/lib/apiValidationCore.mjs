export class Input__ERROR extends Error
{
    constructor(message, status = 400)
    {
        super(message)
        this.status = status
    }
}

const MAX_JSON_BYTES = 1024 * 1024

export async function read__JSON(request, { maximum_bytes = MAX_JSON_BYTES } = {})
{
    const content_type = request.headers.get('content-type') || ''
    if(!/^application\/json(?:\s*;|$)/i.test(content_type))
    {
        throw new Input__ERROR('Content-Type must be application/json.', 415)
    }

    const declared_length = Number(request.headers.get('content-length'))
    if(Number.isFinite(declared_length) && declared_length > maximum_bytes)
    {
        throw new Input__ERROR('Request body is too large.', 413)
    }

    const source = await request.text()
    if(new TextEncoder().encode(source).byteLength > maximum_bytes)
    {
        throw new Input__ERROR('Request body is too large.', 413)
    }

    let body = null
    try
    {
        body = JSON.parse(source)
    }
    catch {}

    if(!body || typeof body !== 'object' || Array.isArray(body))
    {
        throw new Input__ERROR('A valid JSON object is required.')
    }
    return body
}

export function required__STRING(value, label, maximum = 200)
{
    const text = typeof value === 'string' ? value.trim() : ''
    if(!text) throw new Input__ERROR(`${label} is required.`)
    if(text.length > maximum) throw new Input__ERROR(`${label} must be ${maximum} characters or fewer.`)
    return text
}

export function optional__STRING(value, label, maximum = 2000)
{
    if(value == null || value === '') return null
    const text = typeof value === 'string' ? value.trim() : ''
    if(text.length > maximum) throw new Input__ERROR(`${label} must be ${maximum} characters or fewer.`)
    return text || null
}

export function integer__ID(value, label)
{
    const number = Number(value)
    if(!Number.isInteger(number) || number < 1) throw new Input__ERROR(`${label} is invalid.`)
    return number
}

export function nullable__ID(value, label)
{
    if(value == null || value === '') return null
    return integer__ID(value, label)
}

export function integer__COUNT(value, label, { maximum = 10000 } = {})
{
    const number = Number(value)
    if(!Number.isInteger(number) || number < 0 || number > maximum)
    {
        throw new Input__ERROR(`${label} must be a whole number between 0 and ${maximum}.`)
    }
    return number
}

export function finite__NUMBER(value, label, { minimum = -Infinity, maximum = Infinity } = {})
{
    const number = Number(value)
    if(!Number.isFinite(number) || number < minimum || number > maximum)
    {
        throw new Input__ERROR(`${label} must be between ${minimum} and ${maximum}.`)
    }
    return number
}

export function enum__VALUE(value, label, allowed)
{
    if(!allowed.includes(value)) throw new Input__ERROR(`${label} is invalid.`)
    return value
}

export function boolean__VALUE(value, label)
{
    if(typeof value !== 'boolean') throw new Input__ERROR(`${label} must be true or false.`)
    return value
}

export function date__VALUE(value, label)
{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value || '')))
    {
        throw new Input__ERROR(`${label} must use YYYY-MM-DD format.`)
    }

    const date = new Date(`${value}T12:00:00.000Z`)
    if(Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    {
        throw new Input__ERROR(`${label} is invalid.`)
    }
    return date
}

export function pnumber__VALUE(value)
{
    const pnumber = required__STRING(value, 'P-number', 24).toUpperCase()
    if(!/^[A-Z0-9-]{4,24}$/.test(pnumber))
    {
        throw new Input__ERROR('P-number must contain 4–24 letters, numbers, or hyphens.')
    }
    return pnumber
}

export function email__VALUE(value)
{
    const email = required__STRING(value, 'Email', 320).toLowerCase()
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    {
        throw new Input__ERROR('Email is invalid.')
    }
    return email
}

export function input__DETAILS(error, fallback = 'Unable to process request.')
{
    if(error instanceof Input__ERROR) return { status: error.status, message: error.message }
    if(error?.code === 'P2025') return { status: 404, message: 'The requested record was not found.' }
    if(error?.code === 'P2002') return { status: 409, message: 'A record with those values already exists.' }
    if(error?.code === 'P2003') return { status: 409, message: 'That change conflicts with a related record.' }
    return { status: 500, message: fallback, unexpected: true }
}
