'use client'

import { useEffect, useState } from 'react'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'
import TeacherDialog from '@/components/admin/TeacherDialog'
import OfferingOptions from '@/components/admin/OfferingOptions'
import { default__OFFERING } from '@/lib/classOfferingCore.mjs'
import Link from 'next/link'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'

const DEFAULT_PROGRESS_MESSAGE = 'Grade in progress — this reflects only the assignments currently graded and may change.'

function offering__LABEL(offering)
{
    return `${offering.semester.season} ${offering.semester.year} — (${offering.class.course_num}) ${offering.class.name}`
}

export default function Projects__PAGE()
{
    const [offerings, set__OFFERINGS] = useState([])
    const [offering_id, set__OFFERINGid] = useState('')
    const [progress_enabled, set__PROGRESSenabled] = useState(false)
    const [progress_message, set__PROGRESSmessage] = useState(DEFAULT_PROGRESS_MESSAGE)
    const [link_form, set__LINKform] = useState({ label: '', url: '', sortOrder: 0 })
    const [project_form, set__PROJECTform] = useState({ name: '', slug: '', pageSlug: '', description: '', type: '' })
    const [milestone_form, set__MILESTONEform] = useState({ projectId: '', kind: 'DUE', label: '', date: '' })
    const [rubric_forms, set__RUBRICforms] = useState({})
    const [notice, set__NOTICE] = useState('')
    const [error, set__ERROR] = useState('')
    const [pending_rubric, set__PENDINGrubric] = useState(null)
    const [removing_rubric, set__REMOVINGrubric] = useState(false)
    const [remove_error, set__REMOVEerror] = useState('')

    async function load__SETTINGS(preferred_id)
    {
        try
        {
            const data = await request__JSON('/api/teacher-settings', { cache: 'no-store' })
            const selected_id = String(preferred_id || offering_id || default__OFFERING(data)?.id || '')
            const selected = data.find(item => item.id === Number(selected_id))
            set__OFFERINGS(data)
            set__OFFERINGid(selected_id)
            if(selected)
            {
                set__PROGRESSenabled(!!selected.gradesInProgress)
                set__PROGRESSmessage(selected.gradesInProgressMessage || DEFAULT_PROGRESS_MESSAGE)
                set__MILESTONEform(current => ({ ...current, projectId: String(selected.projects[0]?.id || '') }))
            }
        }catch(load_error)
        {
            set__ERROR(load_error.message)
        }
    }

    useEffect(() =>
    {
        let active = true
        request__JSON('/api/teacher-settings', { cache: 'no-store' })
            .then(data =>
            {
                if(!active) return
                const selected = default__OFFERING(data)
                set__OFFERINGS(data)
                set__OFFERINGid(String(selected?.id || ''))
                if(selected)
                {
                    set__PROGRESSenabled(!!selected.gradesInProgress)
                    set__PROGRESSmessage(selected.gradesInProgressMessage || DEFAULT_PROGRESS_MESSAGE)
                    set__MILESTONEform(current => ({ ...current, projectId: String(selected.projects[0]?.id || '') }))
                }
            })
            .catch(load_error => { if(active) set__ERROR(load_error.message) })
        return () => { active = false }
    }, [])

    const offering = offerings.find(item => item.id === Number(offering_id))
    const projects = offering?.projects || []

    function select__OFFERING(next_id)
    {
        const selected = offerings.find(item => item.id === Number(next_id))
        set__OFFERINGid(next_id)
        if(!selected) return
        set__PROGRESSenabled(!!selected.gradesInProgress)
        set__PROGRESSmessage(selected.gradesInProgressMessage || DEFAULT_PROGRESS_MESSAGE)
        set__MILESTONEform(current => ({ ...current, projectId: String(selected.projects[0]?.id || '') }))
    }

    async function post__ACTION(payload, success_message)
    {
        set__ERROR('')
        try
        {
            await request__JSON('/api/teacher-settings', json__OPTIONS('POST', payload))
            set__NOTICE(success_message)
            await load__SETTINGS(offering_id)
            return true
        }catch(save_error)
        {
            set__ERROR(save_error.message)
            return false
        }
    }

    async function add__RUBRIC(event, project_id)
    {
        event.preventDefault()
        const form = rubric_forms[project_id] || { name: '', type: '', weight: '' }

        try
        {
            await request__JSON('/api/rubric-items', json__OPTIONS('POST', {
                projectId: project_id,
                name     : form.name,
                type     : form.type,
                weight   : Number(form.weight),
            }))
            set__RUBRICforms(current => ({ ...current, [project_id]: { name: '', type: '', weight: '' } }))
            set__NOTICE('Rubric item added.')
            await load__SETTINGS(offering_id)
        }catch(save_error)
        {
            set__ERROR(save_error.message)
        }
    }

    async function remove__RUBRIC(item)
    {
        if(removing_rubric) return
        set__REMOVINGrubric(true)
        set__REMOVEerror('')
        try
        {
            await request__JSON(`/api/rubric-items/${item.id}`, { method: 'DELETE' })
            set__NOTICE('Rubric item deleted.')
            set__PENDINGrubric(null)
            await load__SETTINGS(offering_id)
        }catch(delete_error)
        {
            set__REMOVEerror(delete_error.message)
        }
        finally { set__REMOVINGrubric(false) }
    }

    const milestones = projects.flatMap(project =>
        project.milestones.map(milestone => ({ ...milestone, projectName: project.name }))
    ).sort((left, right) => new Date(left.date) - new Date(right.date))

    return (
        <TeacherAdminPage title = "Projects" notice = {notice} error = {error}>
            <Link className = "teacher-back-link" href = "/grader">← Back to Grader</Link>
            <div className = "admin-context-bar">
                <label>Class offering<select value = {offering_id} onChange = {(event) => select__OFFERING(event.target.value)}><OfferingOptions offerings = {offerings} label = {offering__LABEL} /></select></label>
            </div>

            {offering?.completed && <p className = "admin-notice">Completed</p>}
            <fieldset className = "admin-readonly-fields" disabled = {!offering || offering.completed}>
            <div className = "admin-card-grid">
                <section className = "admin-card">
                    <h2>Grade publication</h2>
                    <form className = "admin-form" onSubmit = {(event) => { event.preventDefault(); post__ACTION({ action: 'offering-settings', offeringId: Number(offering_id), gradesInProgress: progress_enabled, gradesInProgressMessage: progress_message }, 'Grade-viewer status saved.') }}>
                        <label className = "admin-checkbox-label"><input type = "checkbox" checked = {progress_enabled} onChange = {(event) => set__PROGRESSenabled(event.target.checked)} /> Grades are in progress</label>
                        <label>Status message<textarea value = {progress_message} onChange = {(event) => set__PROGRESSmessage(event.target.value)} /></label>
                        <button type = "submit">Save grade status</button>
                    </form>
                </section>

                <section className = "admin-card">
                    <h2>Perennial class links</h2>
                    <ul>{offering?.classLinks.map(link => <li key = {link.id}><a href = {link.url} target = "_blank" rel = "noreferrer">{link.label} ↗</a></li>)}</ul>
                    <form className = "admin-form" onSubmit = {async (event) => { event.preventDefault(); const saved = await post__ACTION({ action: 'class-link', offeringId: Number(offering_id), ...link_form }, 'Class link added.'); if(saved) set__LINKform({ label: '', url: '', sortOrder: 0 }) }}>
                        <label>Label<input value = {link_form.label} onChange = {(event) => set__LINKform({ ...link_form, label: event.target.value })} placeholder = "Google Drive" required /></label>
                        <label>HTTPS URL<input type = "url" value = {link_form.url} onChange = {(event) => set__LINKform({ ...link_form, url: event.target.value })} required /></label>
                        <label>Display order<input type = "number" value = {link_form.sortOrder} onChange = {(event) => set__LINKform({ ...link_form, sortOrder: event.target.value })} /></label>
                        <button type = "submit">Add link</button>
                    </form>
                </section>
            </div>

            <section className = "admin-card">
                <h2>Create project</h2>
                <form className = "admin-form admin-form-wide" onSubmit = {async (event) => { event.preventDefault(); const saved = await post__ACTION({ action: 'project', offeringId: Number(offering_id), ...project_form }, 'Project created.'); if(saved) set__PROJECTform({ name: '', slug: '', pageSlug: '', description: '', type: '' }) }}>
                    <label>Name<input value = {project_form.name} onChange = {(event) => set__PROJECTform({ ...project_form, name: event.target.value })} required /></label>
                    <label>Type<input value = {project_form.type} onChange = {(event) => set__PROJECTform({ ...project_form, type: event.target.value })} /></label>
                    <label>Stable project slug<input value = {project_form.slug} onChange = {(event) => set__PROJECTform({ ...project_form, slug: event.target.value })} /></label>
                    <label>Markdown page slug<input value = {project_form.pageSlug} onChange = {(event) => set__PROJECTform({ ...project_form, pageSlug: event.target.value })} /></label>
                    <label>Description<textarea value = {project_form.description} onChange = {(event) => set__PROJECTform({ ...project_form, description: event.target.value })} /></label>
                    <button type = "submit">Create project</button>
                </form>
            </section>

            <section className = "admin-card">
                <h2>Rubrics</h2>
                <div className = "admin-card-grid">
                    {projects.map(project => {
                        const rubric_form = rubric_forms[project.id] || { name: '', type: '', weight: '' }
                        return (
                            <article className = "admin-card admin-card-nested" key = {project.id}>
                                <h3>{project.name}</h3>
                                <ul>{project.rubricItems.map(item => <li key = {item.id}>{item.name} ({item.type}) — {item.weight}<button type = "button" className = "button-small" onClick = {() => { set__REMOVEerror(''); set__PENDINGrubric(item) }}>Delete</button></li>)}</ul>
                                <form className = "admin-form" onSubmit = {(event) => add__RUBRIC(event, project.id)}>
                                    <label>Criterion<input value = {rubric_form.name} onChange = {(event) => set__RUBRICforms({ ...rubric_forms, [project.id]: { ...rubric_form, name: event.target.value } })} required /></label>
                                    <label>Type<input value = {rubric_form.type} onChange = {(event) => set__RUBRICforms({ ...rubric_forms, [project.id]: { ...rubric_form, type: event.target.value } })} required /></label>
                                    <label>Weight<input type = "number" min = "0" max = "1" step = "0.001" value = {rubric_form.weight} onChange = {(event) => set__RUBRICforms({ ...rubric_forms, [project.id]: { ...rubric_form, weight: event.target.value } })} required /></label>
                                    <button type = "submit">Add criterion</button>
                                </form>
                            </article>
                        )
                    })}
                </div>
            </section>

            <section className = "admin-card">
                <h2>Project dates</h2>
                <ul>{milestones.map(item => <li key = {item.id}>{item.date.slice(0, 10)} — {item.projectName}: {item.label}</li>)}</ul>
                <form className = "admin-form admin-form-wide" onSubmit = {async (event) => { event.preventDefault(); const saved = await post__ACTION({ action: 'milestone', ...milestone_form, projectId: Number(milestone_form.projectId) }, 'Project date added.'); if(saved) set__MILESTONEform({ ...milestone_form, label: '', date: '' }) }}>
                    <label>Project<select value = {milestone_form.projectId} onChange = {(event) => set__MILESTONEform({ ...milestone_form, projectId: event.target.value })} required>{projects.map(project => <option key = {project.id} value = {project.id}>{project.name}</option>)}</select></label>
                    <label>Kind<select value = {milestone_form.kind} onChange = {(event) => set__MILESTONEform({ ...milestone_form, kind: event.target.value })}><option value = "ASSIGNED">Assigned</option><option value = "CRITIQUE">Critique</option><option value = "DRAFT">Draft</option><option value = "PRESENTATION">Presentation</option><option value = "DUE">Final due</option><option value = "CUSTOM">Custom</option></select></label>
                    <label>Label<input value = {milestone_form.label} onChange = {(event) => set__MILESTONEform({ ...milestone_form, label: event.target.value })} required /></label>
                    <label>Date<input type = "date" value = {milestone_form.date} onChange = {(event) => set__MILESTONEform({ ...milestone_form, date: event.target.value })} required /></label>
                    <button type = "submit">Add project date</button>
                </form>
            </section>
            {pending_rubric && <TeacherDialog title = "Delete rubric item?" busy = {removing_rubric} onClose = {() => set__PENDINGrubric(null)} actions = {<>
                <button type = "button" disabled = {removing_rubric} onClick = {() => set__PENDINGrubric(null)}>Cancel</button>
                <button type = "button" disabled = {removing_rubric} onClick = {() => remove__RUBRIC(pending_rubric)}>{removing_rubric ? 'Deleting...' : 'Delete'}</button>
            </>}>
                <p>{pending_rubric.name}</p>
                {remove_error && <p className = "admin-error" role = "alert">{remove_error}</p>}
            </TeacherDialog>}
            </fieldset>
        </TeacherAdminPage>
    )
}
