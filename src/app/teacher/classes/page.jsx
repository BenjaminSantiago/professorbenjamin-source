'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'
import AddOfferingDialog from '@/components/admin/AddOfferingDialog'
import RemoveOfferingDialog from '@/components/admin/RemoveOfferingDialog'
import RosterPanel from '@/components/admin/RosterPanel'
import { compare__OFFERINGS } from '@/lib/classOfferingCore.mjs'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'

export default function Classes__PAGE()
{
    const [offerings, set__OFFERINGS] = useState([])
    const [expanded, set__EXPANDED] = useState({})
    const [loading, set__LOADING] = useState(true)
    const [revision, set__REVISION] = useState(0)
    const [dialog, set__DIALOG] = useState(null)
    const [notice, set__NOTICE] = useState('')
    const [error, set__ERROR] = useState('')
    const [saving, set__SAVING] = useState({})
    const [save_error, set__SAVEerror] = useState('')

    useEffect(() =>
    {
        const controller = new AbortController()
        request__JSON('/api/offerings', { cache: 'no-store', signal: controller.signal })
            .then(data => { if(!controller.signal.aborted) set__OFFERINGS(data) })
            .catch(error => { if(!controller.signal.aborted) set__ERROR(error.message) })
            .finally(() => { if(!controller.signal.aborted) set__LOADING(false) })
        return () => controller.abort()
    }, [revision])

    const update__COUNT = useCallback((id, count) =>
    {
        set__OFFERINGS(current => current.map(item => String(item.id) === id
            ? { ...item, _count: { ...item._count, enrollments: count } } : item))
    }, [])

    const sorted = [...offerings].sort(compare__OFFERINGS)

    async function set__COMPLETED(offering, completed)
    {
        set__SAVING(current => ({ ...current, [offering.id]: true }))
        set__SAVEerror('')
        try
        {
            await request__JSON(`/api/offerings/${offering.id}`, json__OPTIONS('PATCH', { completed }))
            set__OFFERINGS(current => current.map(item => item.id === offering.id ? { ...item, completed } : item))
        }
        catch(error) { set__SAVEerror(error.message) }
        finally { set__SAVING(current => ({ ...current, [offering.id]: false })) }
    }

    return <TeacherAdminPage title = "Classes" notice = {notice} error = {error || save_error}>
        <section className = "admin-card class-offerings" aria-labelledby = "class-offerings-title">
            <header className = "class-offerings-header">
                <h2 id = "class-offerings-title">Class Offerings</h2>
                <div className = "class-offerings-actions">
                    <button type = "button" aria-label = "Add class offering" title = "Add class offering" disabled = {loading || !!error} onClick = {() => set__DIALOG('add')}>+</button>
                    <button type = "button" aria-label = "Remove class offering" title = "Remove class offering" disabled = {loading || !!error || !offerings.length} onClick = {() => set__DIALOG('remove')}>&minus;</button>
                </div>
            </header>
            {loading ? <p role = "status">Loading class offerings...</p> : error ? <p><button type = "button" onClick = {() => { set__LOADING(true); set__ERROR(''); set__REVISION(current => current + 1) }}>Retry</button></p> : <table className = "class-offerings-table">
                <thead><tr><th scope = "col">Name</th><th scope = "col">Semester</th><th scope = "col">Roster</th><th scope = "col" className = "offering-complete-cell">Complete</th></tr></thead>
                <tbody>{sorted.map(offering => <Fragment key = {offering.id}>
                    <tr>
                        <th scope = "row"><span className = "offering-course-number">({offering.class.course_num})</span> {offering.class.name}</th>
                        <td>{offering.semester.season} {offering.semester.year}</td>
                        <td className = "offering-roster-cell"><button type = "button" className = "offering-roster-toggle"
                            aria-expanded = {!!expanded[offering.id]} aria-controls = {`roster-${offering.id}`}
                            aria-label = {`${expanded[offering.id] ? 'Hide' : 'Show'} roster for ${offering.class.course_num}, ${offering.semester.season} ${offering.semester.year}`}
                            onClick = {() => set__EXPANDED(current => ({ ...current, [offering.id]: !current[offering.id] }))}>
                            <span aria-hidden = "true">{expanded[offering.id] ? '▼' : '▶'}</span>
                            <span>{offering._count?.enrollments ?? 0}<span className = "sr-only"> students</span></span>
                        </button></td>
                        <td className = "offering-complete-cell"><input type = "checkbox" checked = {!!offering.completed} disabled = {!!saving[offering.id]}
                            aria-label = {`Complete ${offering.class.course_num}, ${offering.semester.season} ${offering.semester.year}`}
                            onChange = {event => set__COMPLETED(offering, event.target.checked)} /></td>
                    </tr>
                    <tr id = {`roster-${offering.id}`} hidden = {!expanded[offering.id]} className = "offering-roster-row">
                        <td colSpan = {4}>{Object.hasOwn(expanded, offering.id) && <RosterPanel offering = {offering} offerings = {offerings} onRosterChange = {update__COUNT} />}</td>
                    </tr>
                </Fragment>)}{!offerings.length && <tr><td colSpan = {4}>No class offerings.</td></tr>}</tbody>
            </table>}
        </section>
        {dialog === 'add' && <AddOfferingDialog offerings = {offerings} onClose = {() => set__DIALOG(null)} onAdded = {offering =>
        {
            set__OFFERINGS(current => [...current, offering])
            set__DIALOG(null)
            set__NOTICE(`${offering.class.course_num} — ${offering.class.name}, ${offering.semester.season} ${offering.semester.year} added.`)
        }} />}
        {dialog === 'remove' && <RemoveOfferingDialog offerings = {sorted} onClose = {() => set__DIALOG(null)} onRemoved = {offering =>
        {
            set__OFFERINGS(current => current.filter(item => item.id !== offering.id))
            set__DIALOG(null)
            set__NOTICE(`${offering.class.course_num}, ${offering.semester.season} ${offering.semester.year} deleted.`)
        }} />}
    </TeacherAdminPage>
}
