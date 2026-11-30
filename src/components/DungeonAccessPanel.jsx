'use client'

import Link from 'next/link'
import { useState } from 'react'

export default function DungeonAccessPanel({ state, returnPath })
{
    const [pnum, setPnum] = useState('')
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)

    async function signIn__STUDENT(event)
    {
        event.preventDefault()
        setError('')
        setSubmitting(true)

        const response = await fetch('/api/auth/student-login', {
            method : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body   : JSON.stringify({ pnum }),
        })
        const result = await response.json().catch(() => ({}))

        if(!response.ok)
        {
            setError(result.error || 'Unable to sign in with that P-number.')
            setSubmitting(false)
            return
        }

        window.location.replace(returnPath)
    }

    if(state === 'unavailable')
    {
        return (
            <aside className = "dungeon-access-panel" aria-labelledby = "dungeon-access-title">
                <p className = "dungeon-access-kicker">Dungeon access</p>
                <h2 id = "dungeon-access-title">This chamber is not available</h2>
                <p>The campaign and chamber must be published, every prerequisite dungeon must be completed, and your student account must be enrolled in this class.</p>
                <div className = "dungeon-access-actions">
                    <Link href = "/grade_viewer">Check student sign-in</Link>
                    <Link href = {`/teacher?next=${encodeURIComponent(returnPath)}`}>Teacher sign-in</Link>
                </div>
            </aside>
        )
    }

    return (
        <aside className = "dungeon-access-panel" aria-labelledby = "dungeon-access-title">
            <p className = "dungeon-access-kicker">Protected class dungeon</p>
            <h2 id = "dungeon-access-title">Sign in to enter</h2>
            <p>The game is loaded only after authentication, so signed-out visitors never receive the protected game bundle or an unstyled API response.</p>
            <form onSubmit = {signIn__STUDENT}>
                <label htmlFor = "dungeon-student-pnum">Student P-number</label>
                <input
                    id = "dungeon-student-pnum"
                    name = "pnum"
                    autoComplete = "username"
                    value = {pnum}
                    onChange = {event => setPnum(event.target.value)}
                    required
                />
                <button type = "submit" disabled = {submitting}>
                    {submitting ? 'Opening dungeon…' : 'Student sign-in'}
                </button>
            </form>
            <div className = "dungeon-access-actions">
                <Link href = {`/teacher?next=${encodeURIComponent(returnPath)}`}>Teacher sign-in</Link>
            </div>
            {error && <p className = "dungeon-access-error" role = "alert">{error}</p>}
        </aside>
    )
}
