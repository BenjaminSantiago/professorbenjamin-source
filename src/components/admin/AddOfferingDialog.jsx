'use client'

import { useEffect, useId, useState } from 'react'
import TeacherDialog from './TeacherDialog'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'

export default function AddOfferingDialog({ offerings, onAdded, onClose })
{
    const id = useId()
    const [classes, set__CLASSES] = useState([])
    const [semesters, set__SEMESTERS] = useState([])
    const [class_id, set__CLASSid] = useState('')
    const [semester_id, set__SEMESTERid] = useState('')
    const [course, set__COURSE] = useState({ course_num: '', name: '' })
    const [semester, set__SEMESTER] = useState({ season: 'Fall', year: String(new Date().getFullYear()) })
    const [loading, set__LOADING] = useState(true)
    const [revision, set__REVISION] = useState(0)
    const [saving, set__SAVING] = useState('')
    const [error, set__ERROR] = useState('')
    const [notice, set__NOTICE] = useState('')
    const busy = !!saving
    const exists = offerings.some(item => String(item.classId) === class_id && String(item.semesterId) === semester_id)

    useEffect(() =>
    {
        const controller = new AbortController()
        Promise.all([
            request__JSON('/api/classes', { cache: 'no-store', signal: controller.signal }),
            request__JSON('/api/semesters', { cache: 'no-store', signal: controller.signal }),
        ]).then(([class_data, semester_data]) =>
        {
            if(controller.signal.aborted) return
            set__CLASSES(class_data)
            set__SEMESTERS(semester_data)
        }).catch(error => { if(!controller.signal.aborted) set__ERROR(error.message) })
            .finally(() => { if(!controller.signal.aborted) set__LOADING(false) })
        return () => controller.abort()
    }, [revision])

    async function add__CLASS(event)
    {
        event.preventDefault()
        if(busy) return
        set__SAVING('class')
        set__ERROR('')
        set__NOTICE('')
        try
        {
            const added = await request__JSON('/api/classes', json__OPTIONS('POST', course))
            set__CLASSES(current => [...current, added])
            set__CLASSid(String(added.id))
            set__COURSE({ course_num: '', name: '' })
            set__NOTICE(`${added.course_num} — ${added.name} added and selected.`)
        }
        catch(error) { set__ERROR(error.message) }
        finally { set__SAVING('') }
    }

    async function add__SEMESTER(event)
    {
        event.preventDefault()
        if(busy) return
        set__SAVING('semester')
        set__ERROR('')
        set__NOTICE('')
        try
        {
            const added = await request__JSON('/api/semesters', json__OPTIONS('POST', { ...semester, year: Number(semester.year) }))
            set__SEMESTERS(current => [...current, added])
            set__SEMESTERid(String(added.id))
            set__NOTICE(`${added.season} ${added.year} added and selected.`)
        }
        catch(error) { set__ERROR(error.message) }
        finally { set__SAVING('') }
    }

    async function add__OFFERING()
    {
        if(busy || !class_id || !semester_id || exists) return
        set__SAVING('offering')
        set__ERROR('')
        try
        {
            const added = await request__JSON('/api/offerings', json__OPTIONS('POST', {
                classId: Number(class_id), semesterId: Number(semester_id),
            }))
            onAdded({ ...added,
                class: classes.find(item => item.id === added.classId),
                semester: semesters.find(item => item.id === added.semesterId),
                _count: { enrollments: 0 },
            })
        }
        catch(error) { set__ERROR(error.message); set__SAVING('') }
    }

    return <TeacherDialog title = "Add class offering" busy = {busy} onClose = {onClose} actions = {<>
        <button type = "button" disabled = {busy} onClick = {onClose}>Cancel</button>
        <button type = "button" disabled = {busy || loading || !class_id || !semester_id || exists} onClick = {add__OFFERING}>{saving === 'offering' ? 'Adding...' : 'Add offering'}</button>
    </>}>
        {error && <p className = "admin-error" role = "alert">{error} {!busy && <button type = "button" onClick = {() => { set__LOADING(true); set__ERROR(''); set__REVISION(current => current + 1) }}>Reload lists</button>}</p>}
        {notice && <p className = "admin-notice" role = "status">{notice}</p>}
        {exists && <p role = "status">This class offering already exists.</p>}
        {loading ? <p role = "status">Loading classes and semesters...</p> : <div className = "offering-picker-grid">
            <section aria-labelledby = {`${id}-classes`}>
                <h3 id = {`${id}-classes`}>Classes</h3>
                <details className = "offering-create-form">
                    <summary>Add new class</summary>
                    <form onSubmit = {add__CLASS}>
                        <label>Course number<input value = {course.course_num} maxLength = {40} disabled = {busy} required onChange = {event => set__COURSE(current => ({ ...current, course_num: event.target.value }))} /></label>
                        <label>Class name<input value = {course.name} maxLength = {200} disabled = {busy} required onChange = {event => set__COURSE(current => ({ ...current, name: event.target.value }))} /></label>
                        <button type = "submit" disabled = {busy}>{saving === 'class' ? 'Adding...' : 'Add class'}</button>
                    </form>
                </details>
                <div className = "offering-picker-table">
                    <table><thead><tr><th scope = "col"><span className = "sr-only">Select</span></th><th scope = "col">Course number</th><th scope = "col">Name</th></tr></thead>
                        <tbody>{[...classes].sort((a, b) => a.course_num.localeCompare(b.course_num, undefined, { numeric: true }) || a.name.localeCompare(b.name)).map(item =>
                            <tr key = {item.id} className = {class_id === String(item.id) ? 'is-selected' : ''} onClick = {() => { if(!busy) set__CLASSid(String(item.id)) }}>
                                <td><input type = "radio" name = {`${id}-class`} id = {`${id}-class-${item.id}`} aria-label = {`${item.course_num} — ${item.name}`} checked = {class_id === String(item.id)} disabled = {busy} onChange = {() => set__CLASSid(String(item.id))} /></td>
                                <td><label htmlFor = {`${id}-class-${item.id}`}>{item.course_num}</label></td><td><label htmlFor = {`${id}-class-${item.id}`}>{item.name}</label></td>
                            </tr>
                        )}{!classes.length && <tr><td colSpan = {3}>No classes.</td></tr>}</tbody>
                    </table>
                </div>
            </section>
            <section aria-labelledby = {`${id}-semesters`}>
                <h3 id = {`${id}-semesters`}>Semesters</h3>
                <details className = "offering-create-form">
                    <summary>Add new semester</summary>
                    <form onSubmit = {add__SEMESTER}>
                        <label>Season<select value = {semester.season} disabled = {busy} onChange = {event => set__SEMESTER(current => ({ ...current, season: event.target.value }))}>{['Fall', 'Spring', 'Summer', 'Winter'].map(season => <option key = {season}>{season}</option>)}</select></label>
                        <label>Year<input type = "number" min = "2000" max = "2200" step = "1" value = {semester.year} disabled = {busy} required onChange = {event => set__SEMESTER(current => ({ ...current, year: event.target.value }))} /></label>
                        <button type = "submit" disabled = {busy}>{saving === 'semester' ? 'Adding...' : 'Add semester'}</button>
                    </form>
                </details>
                <div className = "offering-picker-table">
                    <table><thead><tr><th scope = "col"><span className = "sr-only">Select</span></th><th scope = "col">Season</th><th scope = "col">Year</th></tr></thead>
                        <tbody>{[...semesters].sort((a, b) => b.year - a.year || a.season.localeCompare(b.season)).map(item =>
                            <tr key = {item.id} className = {semester_id === String(item.id) ? 'is-selected' : ''} onClick = {() => { if(!busy) set__SEMESTERid(String(item.id)) }}>
                                <td><input type = "radio" name = {`${id}-semester`} id = {`${id}-semester-${item.id}`} aria-label = {`${item.season} ${item.year}`} checked = {semester_id === String(item.id)} disabled = {busy} onChange = {() => set__SEMESTERid(String(item.id))} /></td>
                                <td><label htmlFor = {`${id}-semester-${item.id}`}>{item.season}</label></td><td><label htmlFor = {`${id}-semester-${item.id}`}>{item.year}</label></td>
                            </tr>
                        )}{!semesters.length && <tr><td colSpan = {3}>No semesters.</td></tr>}</tbody>
                    </table>
                </div>
            </section>
        </div>}
    </TeacherDialog>
}
