'use client'

export default function Logout__BUTTON({ children = 'Log out', ...button_props })
{
    async function logout__SESSION()
    {
        await fetch('/api/auth/logout', {
            method : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body   : JSON.stringify({ role: 'admin' }),
        })
        window.location.replace('/teacher')
    }

    return (
        <button {...button_props} type = "button" onClick = {logout__SESSION}>
            {children}
        </button>
    )
}
