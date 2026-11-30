'use client'

import { useEffect, useMemo, useState } from 'react'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'
import OfferingOptions from '@/components/admin/OfferingOptions'
import Link from 'next/link'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'

const EMPTY_FORM = { name: '', description: '', offeringId: '', maxScore: 100 }

function offering__LABEL(offering)
{
    return `${offering.class.course_num} — ${offering.class.name} (${offering.semester.season} ${offering.semester.year})`
}

export default function Exercises__PAGE()
{
    const [offerings, set__OFFERINGS] = useState([])
    const [exercises, set__EXERCISES] = useState([])
    const [offering_filter, set__OFFERINGfilter] = useState('')
    const [form, set__FORM] = useState(EMPTY_FORM)
    const [notice, set__NOTICE] = useState('')
    const [error, set__ERROR] = useState('')

    async function load__DATA()
    {
        try
        {
            const [offering_data, exercise_data] = await Promise.all([
                request__JSON('/api/offerings', { cache: 'no-store' }),
                request__JSON('/api/exercises', { cache: 'no-store' }),
            ])
            set__OFFERINGS(offering_data)
            set__EXERCISES(exercise_data)
        }catch(load_error)
        {
            set__ERROR(load_error.message)
        }
    }

    useEffect(() =>
    {
        let active = true
        Promise.all([
            request__JSON('/api/offerings', { cache: 'no-store' }),
            request__JSON('/api/exercises', { cache: 'no-store' }),
        ]).then(([offering_data, exercise_data]) =>
        {
            if(!active) return
            set__OFFERINGS(offering_data)
            set__EXERCISES(exercise_data)
        }).catch(load_error => { if(active) set__ERROR(load_error.message) })
        return () => { active = false }
    }, [])

    const visible_exercises = useMemo(() => exercises.filter(exercise =>
        !offering_filter || exercise.offeringId === Number(offering_filter)
    ), [exercises, offering_filter])

    async function submit__EXERCISE(event)
    {
        event.preventDefault()
        set__ERROR('')
        try
        {
            await request__JSON('/api/exercises', json__OPTIONS('POST', {
                ...form,
                offeringId: Number(form.offeringId),
                maxScore   : Number(form.maxScore),
            }))
            set__FORM(EMPTY_FORM)
            set__NOTICE('Exercise added.')
            await load__DATA()
        }catch(save_error)
        {
            set__ERROR(save_error.message)
        }
    }

    return (
        <TeacherAdminPage title = "Exercises" notice = {notice} error = {error}>
            <Link className = "teacher-back-link" href = "/grader">← Back to Grader</Link>
            <section className = "admin-card">
                <h2>Add exercise</h2>
                <form className = "admin-form" onSubmit = {submit__EXERCISE}>
                    <label>Name<input value = {form.name} onChange = {(event) => set__FORM({ ...form, name: event.target.value })} required /></label>
                    <label>Description<input value = {form.description} onChange = {(event) => set__FORM({ ...form, description: event.target.value })} /></label>
                    <label>Maximum score<input type = "number" min = "0" step = "0.01" value = {form.maxScore} onChange = {(event) => set__FORM({ ...form, maxScore: event.target.value })} required /></label>
                    <label>Class offering<select value = {form.offeringId} onChange = {(event) => set__FORM({ ...form, offeringId: event.target.value })} required><option value = "">Choose offering</option><OfferingOptions offerings = {offerings} label = {offering__LABEL} /></select></label>
                    <button type = "submit" disabled = {offerings.find(item => item.id === Number(form.offeringId))?.completed}>Add exercise</button>
                    {offerings.find(item => item.id === Number(form.offeringId))?.completed && <span className = "admin-notice">Completed</span>}
                </form>
            </section>

            <section className = "admin-card">
                <h2>Existing exercises</h2>
                <label>Filter by offering<select value = {offering_filter} onChange = {(event) => set__OFFERINGfilter(event.target.value)}><option value = "">All offerings</option><OfferingOptions offerings = {offerings} label = {offering__LABEL} /></select></label>
                <table><thead><tr><th>Exercise</th><th>Offering</th><th>Maximum score</th></tr></thead><tbody>
                    {visible_exercises.map(exercise => <tr key = {exercise.id}><td>{exercise.name}</td><td>{offering__LABEL(exercise.offering)}</td><td>{exercise.maxScore}</td></tr>)}
                </tbody></table>
            </section>
        </TeacherAdminPage>
    )
}
