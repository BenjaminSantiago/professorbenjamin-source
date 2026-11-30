'use client'

import { useEffect } from 'react'

const DEFAULTS = 
{
    theme : 'dark',
    font  : 'terminal',
}
const THEMES = new Set(['dark', 'light', 'gray'])
const FONTS = new Set(['terminal', 'iosevka', 'garamond', 'sans'])

export default function PreferencesProvider()
{
    useEffect(() => 
    {
        const stored_theme = localStorage.getItem('theme')
        const stored_font = localStorage.getItem('font')
        const prefs = {
            theme: THEMES.has(stored_theme) ? stored_theme : DEFAULTS.theme,
            font : FONTS.has(stored_font) ? stored_font : DEFAULTS.font,
        }

        const root = document.documentElement

        root.classList.remove(
            'theme-light', 'theme-dark', 'theme-gray',
            'font-terminal', 'font-iosevka', 'font-garamond', 'font-sans'
        )

        root.classList.add(
            `theme-${prefs.theme}`, 
            `font-${prefs.font}`
        )
    }, [])

    return null;
}
