'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import LogoutButton from '@/components/LogoutButton'

const THEMES = ['dark', 'light', 'gray']
const THEME_LABELS = {
    dark : 'CMYK',
    light: 'RGB',
    gray : 'gray',
}
const FONTS = ['terminal', 'iosevka', 'garamond', 'sans']
const FONT_LABELS = {
    terminal: 'terminal',
    iosevka : 'iosevka',
    garamond: 'serif',
    sans    : 'sans',
}

function Preference__VALUE({ value, choices })
{
    return (
        <span className = "prefs-value">
            <span className = "prefs-value-current">{value}</span>
            {choices.map(choice => (
                <span key = {choice} className = "prefs-value-measure" aria-hidden = "true">
                    {choice}
                </span>
            ))}
        </span>
    )
}

function subscribe__PREFERENCES(callback)
{
    window.addEventListener('storage', callback)
    window.addEventListener('professorbenjamin:preferences', callback)

    return () =>
    {
        window.removeEventListener('storage', callback)
        window.removeEventListener('professorbenjamin:preferences', callback)
    }
}

function get__PREFERENCEsnapshot()
{
    const stored_theme = localStorage.getItem('theme')
    const stored_font = localStorage.getItem('font')
    const theme = THEMES.includes(stored_theme) ? stored_theme : 'dark'
    const font = FONTS.includes(stored_font) ? stored_font : 'terminal'

    return `${theme}:${font}`
}

function get__SERVERsnapshot()
{
    return 'dark:terminal'
}

function get__LOGINlabel(session)
{
    if(session?.role === 'admin') return 'logged in as PROF'
    if(session?.role !== 'student') return null

    return session.pnum ? `logged in with ${session.pnum}` : 'logged in'
}

export default function Theme__TOGGLEpanel({ sessionDisplay = null })
{
    const preference_snapshot = useSyncExternalStore(
        subscribe__PREFERENCES,
        get__PREFERENCEsnapshot,
        get__SERVERsnapshot
    )
    const [theme, font] = preference_snapshot.split(':')
    const [collapsed, set__COLLAPSED] = useState(false)
    const login_label = get__LOGINlabel(sessionDisplay)

    function apply__PREFERENCES(next_theme, next_font)
    {
        const root = document.documentElement

        root.classList.remove(
            'theme-light', 'theme-dark', 'theme-gray',
            'font-terminal', 'font-iosevka', 'font-garamond', 'font-sans'
        )
        root.classList.add(`theme-${next_theme}`, `font-${next_font}`)

        localStorage.setItem('theme', next_theme)
        localStorage.setItem('font', next_font)
        window.dispatchEvent(new Event('professorbenjamin:preferences'))
    }

    function cycle__THEME()
    {
        const next = (THEMES.indexOf(theme) + 1) % THEMES.length
        apply__PREFERENCES(THEMES[next], font)
    }

    function cycle__FONT()
    {
        const next = (FONTS.indexOf(font) + 1) % FONTS.length
        apply__PREFERENCES(theme, FONTS[next])
    }

    return (
        <div className = {`prefs-widget${collapsed ? ' is-collapsed' : ''}`}>
            {login_label && <div className = "prefs-session">
                <p className = "prefs-session-label" role = "status">{sessionDisplay?.role === 'admin'
                    ? <>logged in as <Link href = "/teacher_mode">PROF</Link></> : login_label}</p>
                {sessionDisplay?.role === 'admin' && <LogoutButton className = "prefs-logout" aria-label = "Log out of teacher mode" title = "Log out of teacher mode">&times;</LogoutButton>}
            </div>}
            {collapsed ? (
                <button
                    type = "button"
                    onClick = {() => set__COLLAPSED(false)}
                    className = "prefs-toggle"
                    aria-label = "Show preferences"
                    aria-expanded = {false}
                >
                    <span aria-hidden = "true">◀</span>
                </button>
            ) : (
                <div className = "prefs-panel" role = "group" aria-label = "Display preferences">
                    <button type = "button" onClick = {cycle__THEME} className = "prefs-choice">
                        <span className = "prefs-label">Scheme</span>
                        <Preference__VALUE
                            value = {THEME_LABELS[theme]}
                            choices = {Object.values(THEME_LABELS)}
                        />
                    </button>

                    <button type = "button" onClick = {cycle__FONT} className = "prefs-choice">
                        <span className = "prefs-label">Font</span>
                        <Preference__VALUE value = {FONT_LABELS[font]} choices = {Object.values(FONT_LABELS)} />
                    </button>

                    <button
                        type = "button"
                        onClick = {() => set__COLLAPSED(true)}
                        className = "prefs-close"
                        aria-label = "Hide preferences"
                        aria-expanded = {true}
                    >
                        <span aria-hidden = "true">▶</span>
                    </button>
                </div>
            )}
        </div>
    )
}
