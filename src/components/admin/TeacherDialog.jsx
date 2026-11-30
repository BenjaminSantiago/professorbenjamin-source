'use client'

import { useEffect, useId, useRef } from 'react'

export default function TeacherDialog({ title, busy = false, onClose, children, actions })
{
    const dialog_ref = useRef(null)
    const title_id = useId()

    useEffect(() =>
    {
        const dialog = dialog_ref.current
        const trigger = document.activeElement
        const previous_overflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        dialog.showModal()
        return () =>
        {
            dialog.close()
            document.body.style.overflow = previous_overflow
            if(trigger?.isConnected) trigger.focus({ preventScroll: true })
        }
    }, [])

    return <dialog ref = {dialog_ref} className = "teacher-dialog" aria-labelledby = {title_id}
        onCancel = {event => { event.preventDefault(); if(!busy) onClose() }}>
        <header className = "teacher-dialog-header">
            <h2 id = {title_id}>{title}</h2>
            <button type = "button" aria-label = "Close dialog" disabled = {busy} onClick = {onClose}>&times;</button>
        </header>
        <div className = "teacher-dialog-content">{children}</div>
        <footer className = "teacher-dialog-actions">{actions}</footer>
    </dialog>
}
