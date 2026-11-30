'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import RosterRemovalDialog from '@/components/admin/RosterRemovalDialog'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'
import { read__ROSTERfile } from '@/lib/rosterFile.mjs'
import {
    match__ROSTERoffering,
    normalize__ROSTERrow,
} from '@/lib/rosterImportCore.mjs'

const EMPTY_ROW = {
    first_name: '',
    last_name : '',
    PNum      : '',
    email     : '',
}

const ROSTER_FIELDS = [
    ['first_name', 'First name'],
    ['last_name', 'Last name'],
    ['PNum', 'P-number'],
    ['email', 'Email'],
]

function offering__LABEL(offering)
{
    return `${offering.semester.season} ${offering.semester.year} — (${offering.class.course_num}) ${offering.class.name}`
}

export default function RosterPanel({ offering, offerings = [], onRosterChange })
{
    const offering_id = String(offering.id)
    const [students, set__STUDENTS] = useState([])
    const [students_loading, set__STUDENTSloading] = useState(true)
    const [students_error, set__STUDENTSerror] = useState('')
    const [student_query, set__STUDENTquery] = useState('')
    const [student_id, set__STUDENTid] = useState('')
    const [add_mode, set__ADDmode] = useState('existing')
    const [importing, set__IMPORTING] = useState(false)
    const [reading_file, set__READINGfile] = useState(false)
    const [sheets, set__SHEETS] = useState([])
    const [sheet_index, set__SHEETindex] = useState(0)
    const [manual_row, set__MANUALrow] = useState(EMPTY_ROW)
    const [preview_rows, set__PREVIEWrows] = useState([])
    const [roster, set__ROSTER] = useState([])
    const [roster_loading, set__ROSTERloading] = useState(true)
    const [roster_revision, set__ROSTERrevision] = useState(0)
    const [removing_id, set__REMOVINGid] = useState(null)
    const [pending_removal, set__PENDINGremoval] = useState(null)
    const [editing, set__EDITING] = useState(null)
    const [saving_field, set__SAVINGfield] = useState(false)
    const [notice, set__NOTICE] = useState('')
    const [notice_kind, set__NOTICEkind] = useState('status')
    const remove_trigger_ref = useRef(null)

    function reload__ROSTER()
    {
        set__ROSTERloading(true)
        set__STUDENTSloading(true)
        set__STUDENTSerror('')
        set__ROSTERrevision(current => current + 1)
    }

    useEffect(() =>
    {
        const controller = new AbortController()
        request__JSON('/api/students?picker=1', { cache: 'no-store', signal: controller.signal })
            .then(data => { if(!controller.signal.aborted) set__STUDENTS(data) })
            .catch(error => { if(!controller.signal.aborted) set__STUDENTSerror(error.message) })
            .finally(() => { if(!controller.signal.aborted) set__STUDENTSloading(false) })
        return () => controller.abort()
    }, [roster_revision])

    useEffect(() =>
    {
        const controller = new AbortController()

        fetch(`/api/enroll?offeringId=${encodeURIComponent(offering_id)}`, {
            cache: 'no-store',
            signal: controller.signal,
        })
            .then(async response =>
            {
                const data = await response.json().catch(() => null)
                if(!response.ok) throw new Error(data?.error || 'Roster could not be loaded.')
                if(!Array.isArray(data)) throw new Error('Roster returned an invalid response.')
                return data
            })
            .then(data =>
            {
                if(controller.signal.aborted) return
                set__ROSTER(data)
                onRosterChange?.(offering_id, data.length)
            })
            .catch(error =>
            {
                if(controller.signal.aborted) return
                set__NOTICEkind('error')
                set__NOTICE(error.message)
            })
            .finally(() =>
            {
                if(!controller.signal.aborted) set__ROSTERloading(false)
            })

        return () => controller.abort()
    }, [offering_id, roster_revision, onRosterChange])

    const preview_errors = useMemo(() => preview_rows.map((row, index) =>
        normalize__ROSTERrow(row, index).errors
    ), [preview_rows])

    const preview_duplicates = useMemo(() =>
    {
        const seen_pnums = new Set()

        return preview_rows.map(row =>
        {
            const pnumber = row.PNum.replace(/\s+/g, '').toUpperCase()
            if(!pnumber) return false
            if(seen_pnums.has(pnumber)) return true
            seen_pnums.add(pnumber)
            return false
        })
    }, [preview_rows])

    async function import__ROWS(rows)
    {
        if(importing) return false
        set__IMPORTING(true)
        set__NOTICE('')
        set__NOTICEkind('status')

        try
        {
            if(!offering_id) throw new Error('Choose a class offering before importing.')

            const response = await fetch('/api/roster-import', {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({ offeringId: Number(offering_id), rows }),
            })
            const data = await response.json().catch(() => ({}))

            if(!response.ok) throw new Error(data.error || `Roster import failed (${response.status}).`)

            const messages = [
                `${data.processed} unique student${data.processed === 1 ? '' : 's'} processed`,
                `${data.created} new student${data.created === 1 ? '' : 's'} created and enrolled`,
                `${data.existingStudentsEnrolled} existing student${data.existingStudentsEnrolled === 1 ? '' : 's'} added to this class`,
                `${data.alreadyEnrolled} already enrolled`,
            ]
            if(data.duplicatesSkipped)
            {
                messages.push(`${data.duplicatesSkipped} duplicate row${data.duplicatesSkipped === 1 ? '' : 's'} skipped`)
            }
            set__NOTICE(`${messages.join('; ')}.`)
            reload__ROSTER()
            return true
        }
        catch(error)
        {
            set__NOTICEkind('error')
            set__NOTICE(error.message || 'Roster was not imported.')
            return false
        }
        finally
        {
            set__IMPORTING(false)
        }
    }

    async function enroll__EXISTING(event)
    {
        event.preventDefault()
        if(importing || !student_id) return
        set__IMPORTING(true)
        set__NOTICE('')
        try
        {
            await request__JSON('/api/enroll', json__OPTIONS('POST', {
                studentId: Number(student_id), offeringId: Number(offering_id),
            }))
            set__STUDENTid('')
            set__STUDENTquery('')
            set__NOTICEkind('status')
            set__NOTICE('Student added to this class roster.')
            reload__ROSTER()
        }
        catch(error)
        {
            set__NOTICEkind('error')
            set__NOTICE(error.message)
        }
        finally { set__IMPORTING(false) }
    }

    function preview__SHEET(next_sheets, index)
    {
        set__SHEETindex(index)
        set__PREVIEWrows([])
        const rows = next_sheets[index]?.rows || []
        if(!rows.length) throw new Error('No roster rows were found in this sheet.')
        if(rows.length > 500) throw new Error('A roster import can contain at most 500 rows.')
        set__PREVIEWrows(rows)
    }

    async function read__FILE(event)
    {
        const file = event.target.files?.[0]
        if(!file) return
        set__READINGfile(true)
        set__PREVIEWrows([])
        set__SHEETS([])
        set__NOTICE('')
        try
        {
            const matched = match__ROSTERoffering(offerings, file.name)
            if(matched && matched.id !== offering.id)
            {
                throw new Error(`This filename belongs to ${offering__LABEL(matched)}. Open that class's roster to import it.`)
            }
            const next_sheets = await read__ROSTERfile(file)
            set__SHEETS(next_sheets)
            preview__SHEET(next_sheets, Math.max(0, next_sheets.findIndex(sheet => sheet.rows.length)))
            set__NOTICEkind('status')
            set__NOTICE(`Review ${file.name} below, then confirm to add students to ${offering__LABEL(offering)}.`)
        }
        catch(error)
        {
            set__NOTICEkind('error')
            set__NOTICE(error.message || 'The roster file could not be read.')
        }
        finally
        {
            event.target.value = ''
            set__READINGfile(false)
        }
    }

    async function save__FIELD(event)
    {
        event.preventDefault()
        if(!editing || saving_field) return
        const { studentId, field, value, original } = editing
        if(value.trim() === original)
        {
            set__EDITING(null)
            return
        }

        set__SAVINGfield(true)
        set__NOTICE('')
        try
        {
            const response = await fetch(`/api/students/${studentId}`, {
                method : 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({ [field]: value }),
            })
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error || `Student could not be updated (${response.status}).`)

            set__ROSTER(current => current.map(enrollment =>
                enrollment.studentId === studentId ? { ...enrollment, student: data } : enrollment
            ).sort((left, right) =>
                left.student.last_name.localeCompare(right.student.last_name) ||
                left.student.first_name.localeCompare(right.student.first_name)
            ))
            set__EDITING(null)
            set__NOTICEkind('status')
            set__NOTICE('Student details saved.')
        }
        catch(error)
        {
            set__NOTICEkind('error')
            set__NOTICE(error.message || 'Student could not be updated.')
        }
        finally
        {
            set__SAVINGfield(false)
        }
    }

    async function remove__STUDENT()
    {
        if(!pending_removal) return
        const enrollment = pending_removal
        const student = enrollment.student
        const name = `${student.first_name} ${student.last_name}`

        set__REMOVINGid(enrollment.studentId)
        set__NOTICE('')
        set__NOTICEkind('status')

        try
        {
            const response = await fetch('/api/enroll', {
                method : 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({ studentId: enrollment.studentId, offeringId: Number(offering_id) }),
            })
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error || `Student could not be removed (${response.status}).`)

            set__PENDINGremoval(null)
            reload__ROSTER()
            set__NOTICE(`${name} was removed from this class roster.`)
        }
        catch(error)
        {
            set__PENDINGremoval(null)
            set__NOTICEkind('error')
            set__NOTICE(error.message || 'Student could not be removed.')
        }
        finally
        {
            set__REMOVINGid(null)
        }
    }

    async function toggle__TESTstudent(studentId, isTestStudent)
    {
        if(saving_field) return
        set__SAVINGfield(true)
        set__NOTICE('')
        try
        {
            const response = await fetch(`/api/students/${studentId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isTestStudent }),
            })
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error || 'Test student setting could not be saved.')
            set__ROSTER(current => current.map(enrollment =>
                enrollment.studentId === studentId ? { ...enrollment, student: data } : enrollment
            ))
            set__NOTICEkind('status')
            set__NOTICE(`${data.first_name} ${data.last_name} ${data.isTestStudent ? 'is now a test student.' : 'is now included in grading and attendance.'}`)
        }
        catch(error)
        {
            set__NOTICEkind('error')
            set__NOTICE(error.message)
        }
        finally
        {
            set__SAVINGfield(false)
        }
    }

    const busy = importing || reading_file || saving_field || removing_id !== null
    const query = student_query.trim().toLowerCase()
    const available_students = students.filter(student =>
        !roster.some(enrollment => enrollment.studentId === student.id) &&
        `${student.first_name} ${student.last_name} ${student.PNum}`.toLowerCase().includes(query)
    )

    return (
        <div className = "roster-panel" aria-label = {`Roster for ${offering__LABEL(offering)}`}>
            {notice && <p className = {notice_kind === 'error' ? 'admin-error' : 'admin-notice'} role = {notice_kind === 'error' ? 'alert' : 'status'}>{notice}</p>}
            {offering.completed && <p className = "admin-notice">Completed</p>}
            <fieldset className = "admin-readonly-fields" disabled = {offering.completed}>
            <div className = "roster-actions">
                <details className = "admin-card roster-action">
                    <summary>Add student</summary>
                    <div className = "admin-card-copy">
                        <label>Add student
                            <select value = {add_mode} disabled = {busy} onChange = {event => set__ADDmode(event.target.value)}>
                                <option value = "existing">Choose existing student</option>
                                <option value = "new">Create new student</option>
                            </select>
                        </label>
                    </div>
                    {add_mode === 'existing' ? (
                        <form className = "admin-form" onSubmit = {enroll__EXISTING}>
                            <label>Find student
                                <input type = "search" value = {student_query} disabled = {busy} placeholder = "Name or P-number" onChange = {event => { set__STUDENTquery(event.target.value); set__STUDENTid('') }} />
                            </label>
                            <label>Existing student
                                <select value = {student_id} disabled = {busy || students_loading || roster_loading || !!students_error} required onChange = {event => set__STUDENTid(event.target.value)}>
                                    <option value = "">{students_loading ? 'Loading students...' : 'Choose a student'}</option>
                                    {available_students.map(student => <option key = {student.id} value = {student.id}>{student.last_name}, {student.first_name} — {student.PNum}{student.isTestStudent ? ' (test student)' : ''}</option>)}
                                </select>
                            </label>
                            {students_error && <p className = "admin-error" role = "alert">{students_error} <button type = "button" onClick = {() => reload__ROSTER()}>Retry</button></p>}
                            {!students_loading && !students_error && !available_students.length && <p>No matching unenrolled students.</p>}
                            <button type = "submit" disabled = {busy || roster_loading || !student_id}>{importing ? 'Adding...' : 'Add to roster'}</button>
                        </form>
                    ) : (
                        <form className = "admin-form" onSubmit = {async event =>
                        {
                            event.preventDefault()
                            if(await import__ROWS([manual_row])) set__MANUALrow(EMPTY_ROW)
                        }}>
                            {ROSTER_FIELDS.map(([field, label]) => <label key = {field}>{label}{field === 'email' ? ' (optional)' : ''}
                                <input
                                    type = {field === 'email' ? 'email' : 'text'}
                                    value = {manual_row[field]}
                                    disabled = {busy}
                                    maxLength = {field === 'email' ? 320 : field === 'PNum' ? 24 : 100}
                                    onChange = {event => set__MANUALrow(current => ({ ...current, [field]: event.target.value }))}
                                    required = {field !== 'email'}
                                />
                            </label>)}
                            <button type = "submit" disabled = {busy}>{importing ? 'Adding...' : 'Create and add to roster'}</button>
                        </form>
                    )}
                </details>

                <details className = "admin-card roster-action">
                    <summary>Import roster</summary>
                    <div className = "admin-card-copy">
                        <label className = "admin-file-field">Roster file (CSV, XLS, XLSX)
                            <input type = "file" accept = ".csv,.xls,.xlsx,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled = {busy} onChange = {read__FILE} />
                        </label>
                        {reading_file && <p role = "status">Reading roster...</p>}
                        {sheets.length > 1 && <label>Worksheet
                            <select value = {sheet_index} disabled = {busy} onChange = {event =>
                            {
                                try
                                {
                                    preview__SHEET(sheets, Number(event.target.value))
                                    set__NOTICE('')
                                }
                                catch(error) { set__NOTICEkind('error'); set__NOTICE(error.message) }
                            }}>
                                {sheets.map((sheet, index) => <option key = {index} value = {index}>{sheet.name}</option>)}
                            </select>
                        </label>}
                    </div>
                    {preview_rows.length > 0 && <>
                        <p className = "roster-import-target">Import {preview_rows.length} row{preview_rows.length === 1 ? '' : 's'} into {offering__LABEL(offering)}.</p>
                        <div className = "admin-table-wrap">
                            <table className = "roster-preview">
                                <thead><tr><th scope = "col">First</th><th scope = "col">Last</th><th scope = "col">P-number</th><th scope = "col">Email</th><th scope = "col">Validation</th></tr></thead>
                                <tbody>{preview_rows.map((row, index) => <tr key = {index}>
                                    <td>{row.first_name}</td><td>{row.last_name}</td><td>{row.PNum}</td><td>{row.email || '—'}</td>
                                    <td>{preview_errors[index].length ? preview_errors[index].join(' ') : preview_duplicates[index] ? 'Duplicate P-number — will skip' : 'Ready'}</td>
                                </tr>)}</tbody>
                            </table>
                        </div>
                        <div className = "roster-import-actions">
                            <button type = "button" disabled = {busy || preview_errors.some(errors => errors.length)} onClick = {async () =>
                            {
                                if(await import__ROWS(preview_rows)) { set__PREVIEWrows([]); set__SHEETS([]) }
                            }}>{importing ? 'Importing...' : 'Confirm import'}</button>
                            <button type = "button" disabled = {busy} onClick = {() => { set__PREVIEWrows([]); set__SHEETS([]) }}>Cancel import</button>
                        </div>
                    </>}
                </details>
            </div>
            <section className = "admin-card">
                <h2>Current roster</h2>
                {roster_loading ? <p>Loading roster…</p> : roster.length === 0 ?
                    <p>No students are enrolled in this class offering.</p> :
                    <div className = "admin-table-wrap">
                        <table>
                            <thead><tr>{ROSTER_FIELDS.map(([, label]) => <th key = {label}>{label}</th>)}<th>Test student</th><th>Remove</th></tr></thead>
                            <tbody>
                                {roster.map(enrollment =>
                                {
                                    const student = enrollment.student
                                    return <tr key = {enrollment.studentId}>
                                        {ROSTER_FIELDS.map(([field, label]) =>
                                        {
                                            const is_editing = editing?.studentId === enrollment.studentId && editing.field === field
                                            return <td key = {field}>
                                                {is_editing ? <form className = "roster-field-edit" onSubmit = {save__FIELD}>
                                                    <input
                                                        autoFocus
                                                        aria-label = {`${label} for ${student.first_name} ${student.last_name}`}
                                                        type = {field === 'email' ? 'email' : 'text'}
                                                        value = {editing.value}
                                                        maxLength = {field === 'email' ? 320 : field === 'PNum' ? 24 : 100}
                                                        required
                                                        disabled = {saving_field}
                                                        onChange = {event => set__EDITING(current => ({ ...current, value: event.target.value }))}
                                                        onKeyDown = {event => { if(event.key === 'Escape') set__EDITING(null) }}
                                                    />
                                                    <button type = "submit" disabled = {saving_field}>Save</button>
                                                    <button type = "button" disabled = {saving_field} onClick = {() => set__EDITING(null)}>Cancel</button>
                                                </form> : <div className = "roster-field">
                                                    <span>{student[field] || '—'}</span>
                                                    <button
                                                        type = "button"
                                                        aria-label = {`Edit ${label.toLowerCase()} for ${student.first_name} ${student.last_name}`}
                                                        title = {`Edit ${label.toLowerCase()}`}
                                                        disabled = {busy}
                                                        onClick = {() => set__EDITING({ studentId: enrollment.studentId, field, value: student[field] || '', original: student[field] || '' })}
                                                    >✎</button>
                                                </div>}
                                            </td>
                                        })}
                                        <td>
                                            <label className = "admin-checkbox-label">
                                                <input
                                                    type = "checkbox"
                                                    role = "switch"
                                                    aria-label = {`Test student: ${student.first_name} ${student.last_name}`}
                                                    checked = {!!student.isTestStudent}
                                                    disabled = {busy || editing !== null}
                                                    onChange = {event => toggle__TESTstudent(enrollment.studentId, event.target.checked)}
                                                />
                                                {student.isTestStudent ? 'On' : 'Off'}
                                            </label>
                                        </td>
                                        <td><button
                                            type = "button"
                                            className = "roster-remove-button"
                                            aria-label = {`Remove ${student.first_name} ${student.last_name} from class`}
                                            title = "Remove from class"
                                            disabled = {busy}
                                            onClick = {event =>
                                            {
                                                remove_trigger_ref.current = event.currentTarget
                                                set__PENDINGremoval(enrollment)
                                            }}
                                        >×</button></td>
                                    </tr>
                                })}
                            </tbody>
                        </table>
                    </div>}
            </section>

            <RosterRemovalDialog
                student = {pending_removal?.student}
                className = {offering.class.name}
                modifierCount = {pending_removal?._count?.classModifiers || 0}
                hasFinalGrade = {pending_removal?.finalGrade != null || Boolean(pending_removal?.finalComment)}
                busy = {removing_id !== null}
                onConfirm = {remove__STUDENT}
                onClose = {() => set__PENDINGremoval(null)}
                triggerRef = {remove_trigger_ref}
            />
            </fieldset>
        </div>
    )
}
