import { Input__ERROR } from './apiValidationCore.mjs'

export const DEFAULT_PORTAL_TEXT = 'YOUR JOURNEY OF INTERACTION BEGINS!'

export function dungeonConfiguration(chamber)
{
    try {
        const value = JSON.parse(chamber?.configurationJson || '{}')
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
    } catch { return {} }
}

export function dungeonPortal(chamber)
{
    const configuration = dungeonConfiguration(chamber)
    const portal = configuration.portal || {}
    return {
        text: typeof portal.text === 'string' && portal.text.trim() ? portal.text.trim() : DEFAULT_PORTAL_TEXT,
        destinationChamberId: Object.hasOwn(portal, 'destinationChamberId') ? portal.destinationChamberId : configuration.map === 'igoes-beholder' ? 'default' : null,
    }
}

export function validateDungeonPortal(input)
{
    if(!input || typeof input !== 'object' || Array.isArray(input)) throw new Input__ERROR('Portal settings are required.')
    if(typeof input.text !== 'string' || !input.text.trim() || input.text.length > 1000) throw new Input__ERROR('Portal text must be between 1 and 1,000 characters.')
    const destination = input.destinationChamberId
    if(destination !== null && destination !== 'default' && (!Number.isSafeInteger(destination) || destination < 1)) throw new Input__ERROR('Choose a destination chamber.')
    return { text: input.text.trim(), destinationChamberId: destination }
}
