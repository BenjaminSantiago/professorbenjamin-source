'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useId, useRef, useState } from 'react'
import LogoutButton from '@/components/LogoutButton'

const ADMIN_LINKS = [
    { href: '/', label: 'Public Site ↗' },
    { href: '/attendance', label: 'Attendance' },
    { href: '/teacher/classes', label: 'Classes', paths: ['/teacher/semesters', '/teacher/offerings', '/teacher/roster'] },
    { href: '/teacher/grades', label: 'Grades', paths: ['/grader', '/class_grade_viewer', '/teacher/projects', '/teacher/exercises'] },
    { href: '/teacher/dungeon', label: 'Dungeon Lab' },
]

function is__CURRENTtool(link, pathname)
{
    return pathname === link.href || link.paths?.includes(pathname) ||
        (link.href === '/teacher/dungeon' && pathname.startsWith('/teacher/dungeon/'))
}

export function TeacherAdminNav()
{
    const pathname = usePathname()
    const [collapsed, set__COLLAPSED] = useState(false)
    const menu_id = useId()
    const panel_id = `${menu_id}-panel`
    const collapse_ref = useRef(null)

    function handle__MENUkey(event)
    {
        if(event.key !== 'Escape') return

        if(!collapsed)
        {
            event.preventDefault()
            set__COLLAPSED(true)
            collapse_ref.current?.focus()
        }
    }

    return (
        <nav className = {`teacher-admin-nav${collapsed ? ' is-collapsed' : ''}`} aria-label = "Teacher tools" onKeyDown = {handle__MENUkey}>
            <button
                type = "button"
                ref = {collapse_ref}
                className = "teacher-admin-nav-collapse"
                aria-expanded = {!collapsed}
                aria-controls = {panel_id}
                aria-label = {collapsed ? 'Expand teacher tools' : 'Collapse teacher tools'}
                title = {collapsed ? 'Expand teacher tools' : 'Collapse teacher tools'}
                onClick = {() => set__COLLAPSED(current => !current)}
            >
                <span aria-hidden = "true">{collapsed ? '▶' : '▲'}</span>
            </button>
            <div id = {panel_id} className = "teacher-admin-nav-panel" hidden = {collapsed}>
                <div className = "teacher-admin-nav-links">
                    {ADMIN_LINKS.map(link => (
                        <Link
                            key = {link.href}
                            href = {link.href}
                            aria-current = {is__CURRENTtool(link, pathname) ? 'page' : undefined}
                        >
                            {link.label}
                        </Link>
                    ))}
                    <LogoutButton />
                </div>
            </div>
        </nav>
    )
}

export default function TeacherAdminPage({ title, notice, error, children })
{
    return (
        <main className = "admin-page teacher-admin-page">
            <TeacherAdminNav />
            <header className = "teacher-admin-header">
                <h1>{title}</h1>
            </header>
            {notice && <p className = "admin-notice" role = "status">{notice}</p>}
            {error && <p className = "admin-error" role = "alert">{error}</p>}
            {children}
        </main>
    )
}
