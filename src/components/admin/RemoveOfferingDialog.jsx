'use client'

import { useEffect, useRef, useState } from 'react'
import TeacherDialog from './TeacherDialog'
import { request__JSON } from '@/lib/clientApi'

export default function RemoveOfferingDialog({ offerings, onRemoved, onClose })
{
    const [selected, set__SELECTED] = useState('')
    const [confirming, set__CONFIRMING] = useState(false)
    const [busy, set__BUSY] = useState(false)
    const [error, set__ERROR] = useState('')
    const offering = offerings.find(item => String(item.id) === selected)
    const cancel_ref = useRef(null)

    useEffect(() =>
    {
        if(confirming) cancel_ref.current?.focus()
    }, [confirming])

    async function remove__SELECTED()
    {
        if(!offering || busy || !confirming) return
        set__BUSY(true)
        set__ERROR('')
        try
        {
            await request__JSON(`/api/offerings/${offering.id}`, { method: 'DELETE' })
            onRemoved(offering)
        }
        catch(error) { set__ERROR(error.message); set__BUSY(false) }
    }

    return <TeacherDialog title = {confirming ? 'Delete this class offering?' : 'Remove class offering'} busy = {busy} onClose = {onClose} actions = {<>
        <button ref = {cancel_ref} type = "button" disabled = {busy} onClick = {onClose}>Cancel</button>
        {confirming && <button type = "button" disabled = {busy} onClick = {() => set__CONFIRMING(false)}>Back</button>}
        <button key = {confirming ? 'delete' : 'continue'} type = "button" disabled = {busy || !offering} onClick = {() => confirming ? remove__SELECTED() : set__CONFIRMING(true)}>{busy ? 'Deleting...' : confirming ? 'Delete offering and records' : 'Continue'}</button>
    </>}>
        {error && <p className = "admin-error" role = "alert">{error}</p>}
        {confirming && offering ? <div className = "offering-delete-copy">
            <p><strong>{offering.class.course_num} — {offering.class.name}</strong><br />{offering.semester.season} {offering.semester.year}</p>
            <p>Permanently delete this offering and its enrollments, assignments, grades, attendance, settings, and dungeon records?</p>
            <p>Student accounts, the course, semester, and public course files are kept.</p>
        </div> : <div className = "offering-picker-table">
            <table><thead><tr><th scope = "col"><span className = "sr-only">Select</span></th><th scope = "col">Name</th><th scope = "col">Semester</th></tr></thead>
                <tbody>{offerings.map(item => <tr key = {item.id} className = {selected === String(item.id) ? 'is-selected' : ''} onClick = {() => set__SELECTED(String(item.id))}>
                    <td><input type = "radio" name = "remove-offering" checked = {selected === String(item.id)} aria-label = {`${item.class.course_num} — ${item.class.name}, ${item.semester.season} ${item.semester.year}`} onChange = {() => set__SELECTED(String(item.id))} /></td>
                    <td>{item.class.course_num} — {item.class.name}</td><td>{item.semester.season} {item.semester.year}</td>
                </tr>)}</tbody>
            </table>
        </div>}
    </TeacherDialog>
}
