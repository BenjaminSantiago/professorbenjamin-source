import { NextResponse } from 'next/server'
import { input__DETAILS } from './apiValidationCore.mjs'

export * from './apiValidationCore.mjs'

export function input__RESPONSE(error, fallback = 'Unable to process request.')
{
    const details = input__DETAILS(error, fallback)
    if(details.unexpected) console.error(error)
    return NextResponse.json({ error: details.message }, { status: details.status })
}
