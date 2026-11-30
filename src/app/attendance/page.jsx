'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { TeacherAdminNav } from '@/components/admin/TeacherAdminPage'
import RosterRemovalDialog from '@/components/admin/RosterRemovalDialog'
import AttendanceStudentName from '@/components/admin/AttendanceStudentName'
import OfferingOptions from '@/components/admin/OfferingOptions'
import { attendance__CURRENTterm, attendance__CURRENTOfferings } from '@/lib/attendanceOfferings.mjs'
import { attendance__WEEKS, attendance__CURRENTweek } from '@/lib/attendanceWeeks.mjs'

const MOBILE_QUERY = '(max-width: 700px)'
function subscribe__MOBILE(listener)
{
    const query = window.matchMedia(MOBILE_QUERY)
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
}
const get__MOBILE = () => window.matchMedia(MOBILE_QUERY).matches
const get__SERVERmobile = () => false

const STATUS_OPTIONS = [
    { code: '',    value: 'UNRECORDED',        label: 'Not recorded' },
    { code: 'X',   value: 'PRESENT',           label: 'Present' },
    { code: 'AE',  value: 'ABSENT_EXCUSED',    label: 'Absent, excused' },
    { code: 'AU',  value: 'ABSENT_UNEXCUSED',  label: 'Absent, unexcused' },
    { code: 'LE',  value: 'LATE_EXCUSED',      label: 'Late, excused' },
    { code: 'LU',  value: 'LATE_UNEXCUSED',    label: 'Late, unexcused' },
    { code: 'BE',  value: 'BOUNCED_EXCUSED',   label: 'Left early, excused' },
    { code: 'BU',  value: 'BOUNCED_UNEXCUSED', label: 'Left early, unexcused' },
]

const CODE_TO_VALUE = Object.fromEntries(
    STATUS_OPTIONS.map(option => [option.code, option.value])
)
const VALUE_TO_CODE = Object.fromEntries(
    STATUS_OPTIONS.map(option => [option.value, option.code])
)

function status__CLASS(code)
{
    const value = CODE_TO_VALUE[String(code || '').toUpperCase()] || 'UNRECORDED'

    if(value === 'PRESENT') return ' attendance-status-present'
    if(value !== 'UNRECORDED') return ` attendance-status-${value.toLowerCase().replaceAll('_', '-')}`
    return ''
}

const WEEKDAYS = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
    { value: 0, label: 'Sun' },
]

function format__DATE(value)
{
    if(!value) return 'Not set'
    const date = new Date(value)
    return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}/${date.getUTCFullYear()}`
}

function semester__LABEL(offering)
{
    return `${offering.semester.season} ${offering.semester.year}`
}

function Attendance__CELL({
    code,
    disabled,
    label,
    on__SAVE,
    on__MOVE,
    register__INPUT,
})
{
    const [draft, set__DRAFT] = useState(null)
    const [saving, set__SAVING] = useState(false)
    const [failed, set__FAILED] = useState(false)
    const saving_ref = useRef(false)
    const input_ref = useRef(null)
    const [menu_open, set__MENUopen] = useState(false)
    const [menu_value, set__MENUvalue] = useState(CODE_TO_VALUE[code] || 'UNRECORDED')
    const displayed_code = draft ?? code

    async function commit__CODE(next_code, movement)
    {
        if(disabled || saving_ref.current) return
        const normalized = String(next_code || '').trim().toUpperCase().replaceAll('.', '')

        if(!(normalized in CODE_TO_VALUE))
        {
            set__DRAFT(null)
            return
        }

        if(normalized === code)
        {
            set__DRAFT(null)
            if(movement) on__MOVE(...movement)
            return
        }

        saving_ref.current = true
        set__SAVING(true)
        set__FAILED(false)
        set__DRAFT(normalized)
        const saved = await on__SAVE(CODE_TO_VALUE[normalized])
        set__DRAFT(null)
        set__SAVING(false)
        set__FAILED(!saved)
        saving_ref.current = false
        if(saved && movement) on__MOVE(...movement)
    }

    function cycle__STATUS()
    {
        if(disabled || saving_ref.current) return
        const current_index = Math.max(0, STATUS_OPTIONS.findIndex(option => option.code === displayed_code))
        commit__CODE(STATUS_OPTIONS[(current_index + 1) % STATUS_OPTIONS.length].code)
    }

    function handle__KEY(event)
    {
        if(disabled || saving_ref.current) return

        if(event.key === 'Escape')
        {
            set__DRAFT(null)
            return
        }

        if(event.key === 'Enter')
        {
            event.preventDefault()
            if(displayed_code !== code || event.shiftKey)
            {
                commit__CODE(displayed_code, [event.shiftKey ? -1 : 1, 0])
            }else
            {
                set__MENUvalue(CODE_TO_VALUE[code] || 'UNRECORDED')
                set__MENUopen(true)
            }
            return
        }

        const movement = {
            ArrowUp   : [-1, 0],
            ArrowDown : [1, 0],
            ArrowLeft : [0, -1],
            ArrowRight: [0, 1],
        }[event.key]

        if(movement)
        {
            event.preventDefault()
            commit__CODE(displayed_code, movement)
        }
    }

    return (
        <div className = "attendance-cell-wrap">
            <input
                ref = {(element) =>
                {
                    input_ref.current = element
                    register__INPUT(element)
                }}
                className = {`attendance-cell${status__CLASS(displayed_code)}${saving ? ' is-saving' : ''}`}
                value = {displayed_code}
                placeholder = "—"
                aria-label = {`${label}: ${STATUS_OPTIONS.find(option => option.code === code)?.label || 'Not recorded'}`}
                aria-haspopup = "listbox"
                aria-invalid = {failed || undefined}
                aria-busy = {saving}
                disabled = {disabled}
                readOnly = {saving}
                autoComplete = "off"
                autoCapitalize = "characters"
                spellCheck = {false}
                size = {2}
                maxLength = {3}
                onChange = {(event) => set__DRAFT(event.target.value.toUpperCase().replaceAll('.', ''))}
                onClick = {cycle__STATUS}
                onFocus = {(event) =>
                {
                    event.target.select()
                }}
                onBlur = {() =>
                {
                    if(!menu_open && displayed_code !== code) commit__CODE(displayed_code)
                }}
                onKeyDown = {handle__KEY}
            />
            {menu_open && (
                <select
                    className = "attendance-cell-menu"
                    aria-label = {`Choose status for ${label}`}
                    size = {STATUS_OPTIONS.length}
                    autoFocus
                    value = {menu_value}
                    onChange = {(event) => set__MENUvalue(event.target.value)}
                    onBlur = {() => set__MENUopen(false)}
                    onKeyDown = {(event) =>
                    {
                        if(event.key === 'Escape')
                        {
                            set__MENUopen(false)
                            input_ref.current?.focus()
                        }
                        if(event.key === 'Enter')
                        {
                            event.preventDefault()
                            set__MENUopen(false)
                            input_ref.current?.focus()
                            commit__CODE(VALUE_TO_CODE[menu_value], [1, 0])
                        }
                    }}
                >
                    {STATUS_OPTIONS.map(option => <option key = {option.value} value = {option.value}>{option.code || '—'} — {option.label}</option>)}
                </select>
            )}
        </div>
    )
}

export default function Attendance__PAGE()
{
    const mobile = useSyncExternalStore(subscribe__MOBILE, get__MOBILE, get__SERVERmobile)
    const [week_selection, set__WEEKselection] = useState(null)
    const [reference_date] = useState(() => new Date())
    const current_term = attendance__CURRENTterm(reference_date)
    const [offerings, set__OFFERINGS] = useState([])
    const [offerings_loading, set__OFFERINGSloading] = useState(true)
    const [offering_id, set__OFFERINGid] = useState('')
    const [attendance, set__ATTENDANCE] = useState(null)
    const [loading, set__LOADING] = useState(false)
    const [start_date, set__STARTdate] = useState('')
    const [end_date, set__ENDdate] = useState('')
    const [meeting_days, set__MEETINGdays] = useState([1])
    const [exception_date, set__EXCEPTIONdate] = useState('')
    const [exception_kind, set__EXCEPTIONkind] = useState('CANCELLED')
    const [exception_note, set__EXCEPTIONnote] = useState('')
    const [notice, set__NOTICE] = useState('')
    const [error, set__ERROR] = useState('')
    const [pending_saves, set__PENDINGsaves] = useState(0)
    const [saved, set__SAVED] = useState(false)
    const [schedule_saving, set__SCHEDULEsaving] = useState(false)
    const [editing_dates, set__EDITINGdates] = useState(false)
    const [pending_removal, set__PENDINGremoval] = useState(null)
    const [removing_id, set__REMOVINGid] = useState(null)
    const input_refs = useRef(new Map())
    const load_request = useRef(0)
    const remove_trigger_ref = useRef(null)

    useEffect(() =>
    {
        const controller = new AbortController()
        async function load__OFFERINGS()
        {
            try
            {
                const response = await fetch('/api/offerings', { signal: controller.signal, cache: 'no-store' })
                const data = await response.json()
                if(!response.ok || !Array.isArray(data)) throw new Error(data.error || 'Unable to load classes.')
                const current = attendance__CURRENTOfferings(data, reference_date)
                const available = [...current, ...data.filter(item => item.completed && !current.some(offering => offering.id === item.id))]
                set__OFFERINGS(available)
                set__OFFERINGid(String(current.find(item => !item.completed)?.id || available[0]?.id || ''))
            }catch(error)
            {
                if(!controller.signal.aborted) set__ERROR(error.message || 'Unable to load classes.')
            }finally
            {
                if(!controller.signal.aborted) set__OFFERINGSloading(false)
            }
        }
        load__OFFERINGS()
        return () => controller.abort()
    }, [reference_date])

    const load__ATTENDANCE = useCallback(async () =>
    {
        if(!offering_id) return
        const request_id = ++load_request.current
        set__LOADING(true)
        try
        {
            const response = await fetch(`/api/attendance?offeringId=${offering_id}`, { cache: 'no-store' })
            const data = await response.json()
            if(request_id !== load_request.current) return
            if(!response.ok) throw new Error(data.error || 'Unable to load attendance.')
            set__ATTENDANCE(data)
            set__STARTdate(data.attendanceStartDate?.slice(0, 10) || '')
            set__ENDdate(data.attendanceEndDate?.slice(0, 10) || '')
            set__EDITINGdates(data.attendanceMeetings.length === 0)
            let saved_days = [1]
            try
            {
                const parsed = JSON.parse(data.attendanceMeetingDays || '[]')
                if(Array.isArray(parsed) && parsed.length) saved_days = parsed
            }catch {}
            set__MEETINGdays(saved_days)
        }catch(error)
        {
            if(request_id === load_request.current) set__ERROR(error.message || 'Unable to load attendance.')
        }finally
        {
            if(request_id === load_request.current) set__LOADING(false)
        }
    }, [offering_id])

    useEffect(() =>
    {
        const timer = window.setTimeout(load__ATTENDANCE, 0)
        return () =>
        {
            window.clearTimeout(timer)
            load_request.current += 1
        }
    }, [load__ATTENDANCE])

    const students = useMemo(
        () => attendance?.enrollments.map(enrollment => enrollment.student) || [],
        [attendance]
    )
    const meetings = useMemo(
        () => attendance?.attendanceMeetings || [],
        [attendance]
    )

    const records = useMemo(() =>
    {
        const map = new Map()

        for(const meeting of meetings)
        {
            for(const record of meeting.records)
            {
                map.set(`${record.studentId}:${meeting.id}`, record.status)
            }
        }

        return map
    }, [meetings])

    const week_groups = useMemo(() => attendance__WEEKS(meetings), [meetings])
    const selected_index = week_selection?.offeringId === offering_id
        ? week_groups.findIndex(group => group.key === week_selection.key) : -1
    const week_index = selected_index >= 0 ? selected_index : attendance__CURRENTweek(week_groups, reference_date)
    const visible_week = week_groups[week_index]
    const visible_meetings = mobile ? visible_week?.meetings || [] : meetings
    const week_direction = selected_index >= 0 ? week_selection.direction : 0

    function move__WEEK(direction)
    {
        const next = week_groups[week_index + direction]
        if(!next || pending_saves || schedule_saving || removing_id !== null) return
        set__WEEKselection({ offeringId: offering_id, key: next.key, direction })
    }

    function focus__CELL(row, column, direction = 1)
    {
        const safe_row = Math.max(0, Math.min(students.length - 1, row))
        let safe_column = Math.max(0, Math.min(visible_meetings.length - 1, column))
        if(visible_meetings[safe_column]?.kind !== 'CLASS')
        {
            while(safe_column >= 0 && safe_column < visible_meetings.length && visible_meetings[safe_column]?.kind !== 'CLASS') safe_column += direction
        }
        input_refs.current.get(`${safe_row}:${safe_column}`)?.focus()
    }

    async function save__RECORD(student_id, meeting_id, status)
    {
        set__PENDINGsaves(count => count + 1)
        set__ERROR('')
        try
        {
            const response = await fetch('/api/attendance', {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({ action: 'record', studentId: student_id, meetingId: meeting_id, status }),
            })
            if(!response.ok)
            {
                const data = await response.json().catch(() => ({}))
                throw new Error(data.error || 'Attendance was not saved.')
            }
            set__ATTENDANCE(current => !current || String(current.id) !== offering_id ? current : ({
                ...current,
                attendanceMeetings: current.attendanceMeetings.map(meeting => meeting.id !== meeting_id ? meeting : ({
                    ...meeting,
                    records: [...meeting.records.filter(record => record.studentId !== student_id), { studentId: student_id, status }],
                })),
            }))
            set__SAVED(true)
            return true
        }catch(error)
        {
            set__ERROR(`${error.message || 'Attendance was not saved.'} The previous status has been restored.`)
            return false
        }finally
        {
            set__PENDINGsaves(count => count - 1)
        }
    }

    async function remove__STUDENT()
    {
        if(!pending_removal) return
        const enrollment = pending_removal
        const student = enrollment.student
        const name = `${student.first_name} ${student.last_name}`
        set__REMOVINGid(student.id)
        set__ERROR('')
        set__NOTICE('')

        try
        {
            const response = await fetch('/api/enroll', {
                method : 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({ studentId: student.id, offeringId: Number(offering_id) }),
            })
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error || `Student could not be removed (${response.status}).`)

            set__PENDINGremoval(null)
            set__NOTICE(`${name} was removed from this class roster.`)
            await load__ATTENDANCE()
        }
        catch(error)
        {
            set__PENDINGremoval(null)
            set__ERROR(error.message || 'Student could not be removed.')
        }
        finally
        {
            set__REMOVINGid(null)
        }
    }

    async function submit__SETUP(event)
    {
        event.preventDefault()
        set__SCHEDULEsaving(true)
        set__ERROR('')
        try
        {
            const response = await fetch('/api/attendance', {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({
                    action     : 'setup',
                    offeringId : Number(offering_id),
                    startDate  : start_date,
                    endDate    : end_date,
                    meetingDays: meeting_days,
                    regenerate : meetings.length > 0,
                }),
            })
            const data = await response.json()
            if(!response.ok) throw new Error(data.error || 'Unable to create attendance dates.')
            set__NOTICE(`${data.meetingsAdded} added, ${data.meetingsRemoved} removed. ${data.meetingsPreserved ? `${data.meetingsPreserved} recorded date${data.meetingsPreserved === 1 ? '' : 's'} preserved.` : ''}`.trim())
            await load__ATTENDANCE()
        }catch(error)
        {
            set__ERROR(error.message || 'Unable to create attendance dates.')
        }finally
        {
            set__SCHEDULEsaving(false)
        }
    }

    async function submit__EXCEPTION(event)
    {
        event.preventDefault()
        set__SCHEDULEsaving(true)
        set__ERROR('')
        try
        {
            const response = await fetch('/api/attendance', {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({
                    action    : 'exception',
                    offeringId: Number(offering_id),
                    date      : exception_date,
                    kind      : exception_kind,
                    note      : exception_note,
                }),
            })
            const data = await response.json()
            if(!response.ok) throw new Error(data.error || 'Unable to save calendar exception.')
            set__NOTICE('Calendar exception saved.')
            set__EXCEPTIONdate('')
            set__EXCEPTIONnote('')
            await load__ATTENDANCE()
        }catch(error)
        {
            set__ERROR(error.message || 'Unable to save calendar exception.')
        }finally
        {
            set__SCHEDULEsaving(false)
        }
    }

    return (
        <main className = "admin-page attendance-page">
            <TeacherAdminNav />
            <header className = "teacher-admin-header attendance-header">
                <h1>Attendance</h1>
                <p>{current_term.season} {current_term.year} <span>Semester sheet</span></p>
            </header>

            <div className = "attendance-toolbar">
                <label htmlFor = "attendance-offering">Class
                    <select
                        id = "attendance-offering"
                        value = {offering_id}
                        disabled = {offerings_loading || !offerings.length || schedule_saving || pending_saves > 0 || removing_id !== null}
                        onChange = {(event) =>
                        {
                            load_request.current += 1
                            set__ATTENDANCE(null)
                            set__LOADING(true)
                            set__EDITINGdates(false)
                            set__ERROR('')
                            set__NOTICE('')
                            set__SAVED(false)
                            set__OFFERINGid(event.target.value)
                        }}
                    >
                        {!offerings.length && <option value = "">{offerings_loading ? 'Loading classes…' : 'No current classes'}</option>}
                        <OfferingOptions offerings = {offerings} />
                    </select>
                </label>
                <div className = "attendance-sheet-meta">
                    {attendance && <span>{students.length} students · {meetings.filter(meeting => meeting.kind === 'CLASS').length} class meetings</span>}
                    <span className = "attendance-save-state" role = "status" aria-live = "polite">
                        {pending_saves > 0 ? 'Saving…' : schedule_saving ? 'Updating schedule…' : loading ? 'Loading sheet…' : error ? 'Needs attention' : saved ? 'All changes saved' : ''}
                    </span>
                </div>
            </div>

            {error && <p className = "admin-error" role = "alert">{error}</p>}
            {notice && <p className = "admin-notice" role = "status">{notice}</p>}

            {!offerings_loading && !offerings.length && !error && (
                <p className = "attendance-empty">No class offerings for {current_term.season} {current_term.year}.</p>
            )}
            {offering_id && !attendance && !loading && error && (
                <button type = "button" onClick = {() => { set__ERROR(''); load__ATTENDANCE() }}>Retry loading sheet</button>
            )}

            {attendance && <>
                {attendance.completed && <p className = "admin-notice">Completed</p>}
                {meetings.length > 0 ? <>

                    {mobile && visible_week && <nav className = "attendance-week-nav" aria-label = "Attendance weeks">
                        <button type = "button" aria-label = "Previous week" disabled = {week_index === 0 || pending_saves > 0 || schedule_saving || removing_id !== null} onClick = {() => move__WEEK(-1)}><span aria-hidden = "true">◀</span></button>
                        <span role = "status" aria-live = "polite">Week {visible_week.week}<small>{format__DATE(visible_week.date).slice(0, 5)}–{format__DATE(visible_week.end).slice(0, 5)}</small></span>
                        <button type = "button" aria-label = "Next week" disabled = {week_index === week_groups.length - 1 || pending_saves > 0 || schedule_saving || removing_id !== null} onClick = {() => move__WEEK(1)}><span aria-hidden = "true">▶</span></button>
                    </nav>}
                    <div className = {mobile ? 'attendance-week-viewport' : undefined}>
                        <table key = {mobile ? `${offering_id}:${visible_week?.key}` : 'semester'}
                            className = {`attendance-grid${mobile ? ' attendance-grid-mobile' : ''}${mobile && week_direction ? week_direction > 0 ? ' attendance-slide-next' : ' attendance-slide-previous' : ''}`}
                            style = {{ '--attendance-meeting-count': visible_meetings.length }}>
                            <caption>{semester__LABEL(attendance)} — {attendance.class.course_num} attendance</caption>
                            <colgroup>
                                <col className = "attendance-student-column" />
                                {visible_meetings.map(meeting => <col key = {meeting.id} className = "attendance-meeting-column" />)}
                                {mobile && !visible_meetings.length && <col />}
                            </colgroup>
                            <thead>
                                <tr>
                                    <th rowSpan = {mobile ? 1 : 2} scope = "col" className = "attendance-student-heading">Student</th>
                                    {visible_meetings.map(meeting => (
                                        <th
                                            key = {meeting.id}
                                            scope = "col"
                                            className = {`attendance-date-heading${meeting.kind !== 'CLASS' ? ' attendance-exception' : ''}`}
                                            title = {`${format__DATE(meeting.date)}${meeting.kind !== 'CLASS' ? ` — ${meeting.kind}` : ''}${meeting.note ? ` — ${meeting.note}` : ''}`}
                                        >
                                            <span className = "attendance-date-label">
                                                <time dateTime = {meeting.date.slice(0, 10)}>{mobile ? <><span>{WEEKDAYS.find(day => day.value === new Date(meeting.date).getUTCDay())?.label}</span>{format__DATE(meeting.date).slice(0, 5)}</> : format__DATE(meeting.date)}</time>
                                                {meeting.kind !== 'CLASS' && <span className = "sr-only"> — {meeting.kind === 'HOLIDAY' ? 'Holiday' : 'Cancelled'}</span>}
                                            </span>
                                        </th>
                                    ))}
                                    {mobile && !visible_meetings.length && <th scope = "col" className = "attendance-date-heading"><span className = "attendance-date-label">No meetings</span></th>}
                                </tr>
                                {!mobile && <tr>
                                    {week_groups.filter(group => group.count).map(group => (
                                        <th
                                            key = {group.key}
                                            colSpan = {group.count}
                                            scope = "colgroup"
                                            className = {`attendance-week-heading${group.exception_only ? ' attendance-exception' : ''}`}
                                            aria-label = {`Week ${group.week}`}
                                        >
                                            <span className = "attendance-week-label">W{String(group.week).padStart(2, '0')}</span>
                                        </th>
                                    ))}
                                </tr>}
                            </thead>
                            <tbody>
                                {students.map((student, row) => (
                                    <tr key = {student.id}>
                                        <th scope = "row" className = "attendance-student-heading">
                                            <span className = "attendance-student-label">
                                                <button
                                                    type = "button"
                                                    className = "attendance-remove-student"
                                                    aria-label = {`Remove ${student.first_name} ${student.last_name} from class`}
                                                    title = "Remove from class"
                                                    disabled = {attendance.completed || schedule_saving || loading || pending_saves > 0 || removing_id !== null}
                                                    onClick = {event =>
                                                    {
                                                        remove_trigger_ref.current = event.currentTarget
                                                        set__PENDINGremoval(attendance.enrollments[row])
                                                    }}
                                                >×</button>
                                                <AttendanceStudentName student = {student} />
                                            </span>
                                        </th>
                                        {visible_meetings.map((meeting, column) =>
                                        {
                                            const value = records.get(`${student.id}:${meeting.id}`) || 'UNRECORDED'
                                            return (
                                                <td key = {meeting.id} className = {meeting.kind !== 'CLASS' ? 'attendance-exception' : status__CLASS(VALUE_TO_CODE[value])}>
                                                    {meeting.kind === 'CLASS' ? <Attendance__CELL
                                                        code = {VALUE_TO_CODE[value] || ''}
                                                        label = {`${student.first_name} ${student.last_name}, ${format__DATE(meeting.date)}`}
                                                        disabled = {attendance.completed || schedule_saving || loading}
                                                        on__SAVE = {(status) => save__RECORD(student.id, meeting.id, status)}
                                                        on__MOVE = {(row_delta, column_delta) => focus__CELL(row + row_delta, column + column_delta, column_delta < 0 ? -1 : 1)}
                                                        register__INPUT = {(element) =>
                                                        {
                                                            if(element) input_refs.current.set(`${row}:${column}`, element)
                                                            else input_refs.current.delete(`${row}:${column}`)
                                                        }}
                                                    /> : <span className = "attendance-no-class" role = "img" aria-label = {meeting.kind === 'HOLIDAY' ? 'Holiday — no class' : 'Cancelled — no class'} />}
                                                </td>
                                            )
                                        })}
                                        {mobile && !visible_meetings.length && <td className = "attendance-week-empty">—</td>}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {!students.length && <p className = "attendance-empty">No students enrolled.</p>}
                    <table className = "attendance-legend">
                        <caption className = "sr-only">Attendance status legend</caption>
                        <tbody>{[STATUS_OPTIONS.slice(0, 4), STATUS_OPTIONS.slice(4)].map((row, index) => <tr key = {index}>
                            {row.map(option => <td key = {option.value}><div>
                                <strong className = {status__CLASS(option.code)}>{option.code || '—'}</strong><span>{option.label}</span>
                            </div></td>)}
                        </tr>)}</tbody>
                    </table>
                </> : <p className = "attendance-empty">No attendance schedule.</p>}

                <details className = "attendance-settings" open = {editing_dates} onToggle = {(event) => set__EDITINGdates(event.currentTarget.open)}>
                    <summary>
                        <span>Schedule settings</span>
                        {meetings.length > 0 && <span>{format__DATE(start_date)}–{format__DATE(end_date)} · {WEEKDAYS.filter(day => meeting_days.includes(day.value)).map(day => day.label).join(', ')}</span>}
                    </summary>
                    <fieldset className = "admin-readonly-fields attendance-settings-forms" disabled = {attendance.completed}>
                        <form className = "attendance-setup" onSubmit = {submit__SETUP}>
                            <h2>Semester dates</h2>
                            <label>Start date
                                <input type = "date" value = {start_date} onChange = {(event) => set__STARTdate(event.target.value)} required />
                            </label>
                            <label>End date
                                <input type = "date" value = {end_date} onChange = {(event) => set__ENDdate(event.target.value)} required />
                            </label>
                            <fieldset>
                                <legend>Meeting days</legend>
                                <div className = "attendance-weekdays">
                                    {WEEKDAYS.map(day => (
                                        <label key = {day.value}>
                                            <input
                                                type = "checkbox"
                                                checked = {meeting_days.includes(day.value)}
                                                onChange = {(event) => set__MEETINGdays(current => event.target.checked ? [...current, day.value] : current.filter(value => value !== day.value))}
                                            />
                                            {day.label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <button type = "submit" disabled = {schedule_saving || loading || pending_saves > 0}>{schedule_saving ? 'Saving…' : meetings.length > 0 ? 'Update dates' : 'Create semester sheet'}</button>
                        </form>
                        <form className = "attendance-exception-form" onSubmit = {submit__EXCEPTION}>
                            <h2>Holidays & cancellations</h2>
                            <label>Date
                                <input type = "date" value = {exception_date} onChange = {(event) => set__EXCEPTIONdate(event.target.value)} required />
                            </label>
                            <label>Meeting type
                                <select value = {exception_kind} onChange = {(event) => set__EXCEPTIONkind(event.target.value)}>
                                    <option value = "CANCELLED">Cancelled</option>
                                    <option value = "HOLIDAY">Holiday</option>
                                    <option value = "CLASS">Restore as class meeting</option>
                                </select>
                            </label>
                            <label className = "attendance-exception-note">Reason or note
                                <input value = {exception_note} onChange = {(event) => set__EXCEPTIONnote(event.target.value)} placeholder = "Optional" />
                            </label>
                            <button type = "submit" disabled = {schedule_saving || loading || pending_saves > 0}>Save date</button>
                        </form>
                    </fieldset>
                </details>
            </>}
            <RosterRemovalDialog
                student = {pending_removal?.student}
                className = {attendance?.class.name}
                modifierCount = {pending_removal?._count?.classModifiers || 0}
                hasFinalGrade = {pending_removal?.finalGrade != null || Boolean(pending_removal?.finalComment)}
                busy = {removing_id !== null}
                onConfirm = {remove__STUDENT}
                onClose = {() => set__PENDINGremoval(null)}
                triggerRef = {remove_trigger_ref}
            />
        </main>
    )
}
