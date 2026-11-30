'use client'

import { useState } from 'react'
import { get__SAFEadminRedirect } from '@/lib/adminRedirectCore.mjs'

export default function Teacher__PAGE()
{
    const [username, set__USERNAME] = useState('')
    const [password, set__PASSWORD] = useState('')
    const [error, set__ERROR] = useState('')
    const [submitting, set__SUBMITTING] = useState(false)

    async function submit__LOGIN(event)
    {
        event.preventDefault()
        set__ERROR('')
        set__SUBMITTING(true)

        const response = await fetch('/api/auth/admin-login', {
            method : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body   : JSON.stringify({ username, password }),
        })
        const data = await response.json().catch(() => ({}))

        if(!response.ok)
        {
            set__ERROR(data.error || 'Unable to sign in')
            set__SUBMITTING(false)
            return
        }

        const next_path = new URLSearchParams(window.location.search).get('next')
        const safe_path = get__SAFEadminRedirect(next_path, window.location.origin)

        window.location.replace(safe_path)
    }

    return (
        <main className = "admin-page auth-page">
            <h1>Teacher Login</h1>
            <form onSubmit = {submit__LOGIN} className = "auth-form">
                <label htmlFor = "teacher-username">Username</label>
                <input
                    id = "teacher-username"
                    name = "username"
                    autoComplete = "username"
                    value = {username}
                    onChange = {(event) => set__USERNAME(event.target.value)}
                    required
                />

                <label htmlFor = "teacher-password">Password</label>
                <input
                    id = "teacher-password"
                    name = "password"
                    type = "password"
                    autoComplete = "current-password"
                    value = {password}
                    onChange = {(event) => set__PASSWORD(event.target.value)}
                    required
                />

                <button type = "submit" disabled = {submitting}>
                    {submitting ? 'Signing in...' : 'Sign in'}
                </button>
            </form>
            {error && <p className = "admin-error" role = "alert">{error}</p>}
        </main>
    )
}
