'use client'

import { useEffect, useState } from 'react'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'

function offering__LABEL(offering)
{
    return `${offering.class.course_num} — ${offering.class.name} (${offering.semester.season} ${offering.semester.year})`
}

function grading__FORM(offering)
{
    const weights = Object.fromEntries((offering.weights || []).map(item => [item.category, item.weight]))

    return {
        gradingType      : offering.gradingType || 'PROJECTS_ONLY',
        gradingCapsEnabled: !!offering.gradingCapsEnabled,
        projects         : weights.projects ?? 100,
        exercises        : weights.exercises ?? 0,
        participation    : weights.participation ?? 0,
    }
}

export default function Offerings__PAGE()
{
    const [classes, set__CLASSES] = useState([])
    const [semesters, set__SEMESTERS] = useState([])
    const [offerings, set__OFFERINGS] = useState([])
    const [form, set__FORM] = useState({ classId: '', semesterId: '' })
    const [grading_forms, set__GRADINGforms] = useState({})
    const [notice, set__NOTICE] = useState('')
    const [error, set__ERROR] = useState('')

    async function load__DATA()
    {
        try
        {
            const [class_data, semester_data, offering_data] = await Promise.all([
                request__JSON('/api/classes', { cache: 'no-store' }),
                request__JSON('/api/semesters', { cache: 'no-store' }),
                request__JSON('/api/offerings', { cache: 'no-store' }),
            ])
            set__CLASSES(class_data)
            set__SEMESTERS(semester_data)
            set__OFFERINGS(offering_data)
            set__GRADINGforms(Object.fromEntries(offering_data.map(item => [item.id, grading__FORM(item)])))
        }catch(load_error)
        {
            set__ERROR(load_error.message)
        }
    }

    useEffect(() =>
    {
        let active = true
        Promise.all([
            request__JSON('/api/classes', { cache: 'no-store' }),
            request__JSON('/api/semesters', { cache: 'no-store' }),
            request__JSON('/api/offerings', { cache: 'no-store' }),
        ]).then(([class_data, semester_data, offering_data]) =>
        {
            if(!active) return
            set__CLASSES(class_data)
            set__SEMESTERS(semester_data)
            set__OFFERINGS(offering_data)
            set__GRADINGforms(Object.fromEntries(offering_data.map(item => [item.id, grading__FORM(item)])))
        }).catch(load_error => { if(active) set__ERROR(load_error.message) })
        return () => { active = false }
    }, [])

    async function submit__OFFERING(event)
    {
        event.preventDefault()
        set__ERROR('')

        try
        {
            await request__JSON('/api/offerings', json__OPTIONS('POST', {
                classId   : Number(form.classId),
                semesterId: Number(form.semesterId),
            }))
            set__FORM({ classId: '', semesterId: '' })
            set__NOTICE('Class offering added.')
            await load__DATA()
        }catch(save_error)
        {
            set__ERROR(save_error.message)
        }
    }

    async function save__GRADING(offering)
    {
        const grading = grading_forms[offering.id]
        const weights = grading.gradingType === 'PROJECTS_ONLY'
            ? { projects: 100 }
            : {
                projects     : Number(grading.projects),
                exercises    : Number(grading.exercises),
                participation: Number(grading.participation),
            }

        if(grading.gradingType === 'MIXED' && Object.values(weights).reduce((sum, value) => sum + value, 0) !== 100)
        {
            set__ERROR('Mixed grading weights must add up to 100%.')
            return
        }

        set__ERROR('')
        try
        {
            await request__JSON(`/api/offerings/${offering.id}/grading`, json__OPTIONS('POST', {
                gradingType      : grading.gradingType,
                gradingCapsEnabled: grading.gradingCapsEnabled,
                weights,
            }))
            set__NOTICE(`Saved grading rules for ${offering__LABEL(offering)}.`)
        }catch(save_error)
        {
            set__ERROR(save_error.message)
        }
    }

    function change__GRADING(offering_id, key, value)
    {
        set__GRADINGforms(current => ({
            ...current,
            [offering_id]: { ...current[offering_id], [key]: value },
        }))
    }

    return (
        <TeacherAdminPage
            title = "Class Offerings"
            notice = {notice}
            error = {error}
        >
            <section className = "admin-card">
                <h2>Add class offering</h2>
                <form className = "admin-form" onSubmit = {submit__OFFERING}>
                    <label>Class<select value = {form.classId} onChange = {(event) => set__FORM({ ...form, classId: event.target.value })} required><option value = "">Choose class</option>{classes.map(course => <option key = {course.id} value = {course.id}>{course.course_num} — {course.name}</option>)}</select></label>
                    <label>Semester<select value = {form.semesterId} onChange = {(event) => set__FORM({ ...form, semesterId: event.target.value })} required><option value = "">Choose semester</option>{semesters.map(semester => <option key = {semester.id} value = {semester.id}>{semester.season} {semester.year}</option>)}</select></label>
                    <button type = "submit">Add offering</button>
                </form>
            </section>

            <section className = "admin-card">
                <h2>Grading setup</h2>
                <div className = "admin-card-grid">
                    {offerings.map(offering => {
                        const grading = grading_forms[offering.id] || grading__FORM(offering)
                        return (
                            <article className = "admin-card admin-card-nested" key = {offering.id}>
                                <h3>{offering__LABEL(offering)}</h3>
                                {offering.completed && <p className = "admin-notice">Completed</p>}
                                <fieldset className = "admin-readonly-fields" disabled = {offering.completed}>
                                <label>Grading type<select value = {grading.gradingType} onChange = {(event) => change__GRADING(offering.id, 'gradingType', event.target.value)}><option value = "PROJECTS_ONLY">Projects only</option><option value = "MIXED">Mixed</option></select></label>
                                <label className = "admin-checkbox-label"><input type = "checkbox" checked = {grading.gradingCapsEnabled} onChange = {(event) => change__GRADING(offering.id, 'gradingCapsEnabled', event.target.checked)} /> Use missing-work grade caps</label>
                                {grading.gradingType === 'MIXED' && (
                                    <div className = "admin-weight-grid">
                                        {['projects', 'exercises', 'participation'].map(category => <label key = {category}>{category}<input type = "number" min = "0" max = "100" value = {grading[category]} onChange = {(event) => change__GRADING(offering.id, category, Number(event.target.value))} /></label>)}
                                    </div>
                                )}
                                <button type = "button" onClick = {() => save__GRADING(offering)}>Save grading</button>
                                </fieldset>
                            </article>
                        )
                    })}
                </div>
            </section>
        </TeacherAdminPage>
    )
}
