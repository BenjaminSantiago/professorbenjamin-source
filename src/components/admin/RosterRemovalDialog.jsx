'use client'

import { useEffect, useId, useRef } from 'react'

export default function RosterRemovalDialog({ student, className, modifierCount = 0, hasFinalGrade = false, busy = false, onConfirm, onClose, triggerRef })
{
    const dialog_ref = useRef(null)
    const confirm_ref = useRef(null)
    const title_id = useId()
    const description_id = useId()
    const is_open = Boolean(student)

    useEffect(() =>
    {
        if(!is_open) return undefined
        const dialog = dialog_ref.current
        const trigger = triggerRef?.current
        const previous_overflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        dialog.showModal()
        confirm_ref.current?.focus({ preventScroll: true })
        return () =>
        {
            dialog.close()
            document.body.style.overflow = previous_overflow
            if(trigger?.isConnected) trigger.focus({ preventScroll: true })
        }
    }, [is_open, triggerRef])

    return <dialog
        ref = {dialog_ref}
        className = "roster-removal-dialog"
        aria-labelledby = {title_id}
        aria-describedby = {description_id}
        onCancel = {event =>
        {
            if(busy) event.preventDefault()
            else onClose()
        }}
        onClick = {event => { if(event.target === event.currentTarget && !busy) onClose() }}
    >
        <div className = "roster-removal-panel">
            <h2 id = {title_id}>Are you sure?</h2>
            <div id = {description_id} className = "roster-removal-copy">
                <p>{student && <><strong>{student.first_name} {student.last_name}</strong> will be removed from {className || 'this class'}.</>}</p>
                <p>The student account, assignment grades, and attendance history will remain.</p>
                {modifierCount > 0 && <p>{modifierCount} class-level grade modifier{modifierCount === 1 ? '' : 's'} attached to this enrollment will be deleted.</p>}
                {hasFinalGrade && <p>The saved final grade or comment for this enrollment will also be deleted.</p>}
            </div>
            <div className = "roster-removal-actions">
                <button type = "button" disabled = {busy} onClick = {onClose}>Cancel</button>
                <button type = "button" ref = {confirm_ref} disabled = {busy || !student} onClick = {onConfirm}>
                    {busy ? 'Removing…' : 'Remove from class'}
                </button>
            </div>
        </div>
    </dialog>
}
