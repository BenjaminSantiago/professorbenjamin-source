'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

export default function DungeonResponsePanel({ campaignId, chamberId })
{
    const [title, setTitle] = useState('Dungeon')
    const [chamber, setChamber] = useState(null)
    const [responseText, setResponseText] = useState('')
    const [role, setRole] = useState(null)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [loading, setLoading] = useState(true)

    const load__STATE = useCallback(async () =>
    {
        const [state_response, session_response] = await Promise.all([
            fetch(`/api/dungeon/state?campaignId=${encodeURIComponent(campaignId)}`, { cache: 'no-store' }),
            fetch('/api/auth/session', { cache: 'no-store' }),
        ])
        const session = await session_response.json().catch(() => ({}))
        setRole(session.role || null)
        if(!state_response.ok)
        {
            const data = await state_response.json().catch(() => ({}))
            throw new Error(data.error || 'Sign in to view this chamber gate.')
        }
        const state = await state_response.json()
        const next_chamber = state.chambers.find(item => item.id === Number(chamberId)) || null
        setTitle(state.campaign?.name || next_chamber?.title || 'Dungeon')
        setChamber(next_chamber)
        setResponseText(current => current || next_chamber?.response || '')
        window.dispatchEvent(new CustomEvent('professorbenjamin:dungeon-state', {
            detail: { ...state, currentChamberId: Number(chamberId) },
        }))
    }, [campaignId, chamberId])

    useEffect(() =>
    {
        const timer = window.setTimeout(() =>
        {
            load__STATE().catch(next_error => setError(next_error.message)).finally(() => setLoading(false))
        }, 0)
        return () => window.clearTimeout(timer)
    }, [load__STATE])

    useEffect(() =>
    {
        const refresh = () =>
        {
            setError('')
            load__STATE().catch(next_error => setError(next_error.message))
        }
        window.addEventListener('professorbenjamin:dungeon-refresh', refresh)
        return () => window.removeEventListener('professorbenjamin:dungeon-refresh', refresh)
    }, [load__STATE])

    async function submit__RESPONSE(event)
    {
        event.preventDefault()
        setError('')
        setNotice('')
        const result = await fetch('/api/dungeon/state', {
            method : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body   : JSON.stringify({ campaignId, chamberId, response: responseText }),
        })
        const data = await result.json().catch(() => ({}))
        if(!result.ok)
        {
            setError(data.error || 'Unable to submit response.')
            return
        }
        await load__STATE()
        setNotice('Response saved. This chamber’s class progress has been refreshed.')
    }

    if(loading) return <aside className = "dungeon-response-panel" aria-live = "polite"><h2>{title}</h2><p>Loading dungeon progress…</p></aside>
    if(error && !chamber) return <aside className = "dungeon-response-panel"><h2>{title}</h2><p className = "admin-error">{error}</p><p><Link href = "/grade_viewer">Student sign in</Link></p></aside>
    if(!chamber) return null

    return (
        <aside className = "dungeon-response-panel" aria-labelledby = "dungeon-response-title">
            <h2 id = "dungeon-response-title">{title}</h2>
            <div className = "dungeon-response-status">
                <p>{chamber.unlocked ? 'UNLOCKED' : 'LOCKED'}</p>
                <p>{chamber.completedCount} / {chamber.rosterCount} COMPLETED</p>
            </div>
            {role === 'student' && (
                <p className = {`dungeon-completion-flag ${chamber.completed ? 'is-complete' : 'is-incomplete'}`} role = "status">
                    {chamber.completed
                        ? 'CURRENT DUNGEON COMPLETED · REPLAY AVAILABLE'
                        : 'CURRENT DUNGEON NOT YET COMPLETED'}
                </p>
            )}
            {chamber.responseRequired && chamber.prompt && <p>{chamber.prompt}</p>}
            {role === 'student' && chamber.unlocked && chamber.responseRequired && (
                <form onSubmit = {submit__RESPONSE}>
                    <label htmlFor = "dungeon-written-response">Written response</label>
                    <textarea id = "dungeon-written-response" required maxLength = "12000" value = {responseText} onChange = {event => setResponseText(event.target.value)} />
                    <button type = "submit">{chamber.submitted ? 'Update response' : 'Submit response'}</button>
                </form>
            )}
            {!chamber.unlocked && (
                <p>
                    Complete every prerequisite dungeon through a progressing ending to unlock this section.
                    {chamber.blockedBy?.length > 0 && ` Still required: ${chamber.blockedBy.map(item => item.title).join(', ')}.`}
                </p>
            )}
            {role === 'admin' && <p>Teacher preview: your playthroughs do not record student completion.</p>}
            {notice && <p className = "admin-notice" role = "status">{notice}</p>}
            {error && <p className = "admin-error" role = "alert">{error}</p>}
        </aside>
    )
}
