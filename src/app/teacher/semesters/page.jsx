'use client'

import { useEffect, useState } from 'react'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'

const EMPTY_FORM = { season: '', year: '' }

export default function Semesters__PAGE()
{
    const [semesters, set__SEMESTERS] = useState([])
    const [form, set__FORM] = useState(EMPTY_FORM)
    const [notice, set__NOTICE] = useState('')
    const [error, set__ERROR] = useState('')

    async function load__SEMESTERS()
    {
        try
        {
            set__SEMESTERS(await request__JSON('/api/semesters', { cache: 'no-store' }))
        }catch(load_error)
        {
            set__ERROR(load_error.message)
        }
    }

    useEffect(() =>
    {
        let active = true
        request__JSON('/api/semesters', { cache: 'no-store' })
            .then(data => { if(active) set__SEMESTERS(data) })
            .catch(load_error => { if(active) set__ERROR(load_error.message) })
        return () => { active = false }
    }, [])

    async function submit__SEMESTER(event)
    {
        event.preventDefault()
        set__ERROR('')

        try
        {
            await request__JSON('/api/semesters', json__OPTIONS('POST', {
                season: form.season,
                year  : Number(form.year),
            }))
            set__FORM(EMPTY_FORM)
            set__NOTICE('Semester added.')
            await load__SEMESTERS()
        }catch(save_error)
        {
            set__ERROR(save_error.message)
        }
    }

    return (
        <TeacherAdminPage
            title = "Semesters"
            notice = {notice}
            error = {error}
        >
            <section className = "admin-card">
                <h2>Add semester</h2>
                <form className = "admin-form" onSubmit = {submit__SEMESTER}>
                    <label>Season<input value = {form.season} onChange = {(event) => set__FORM({ ...form, season: event.target.value })} placeholder = "Fall or Spring" required /></label>
                    <label>Year<input type = "number" min = "2000" max = "2200" value = {form.year} onChange = {(event) => set__FORM({ ...form, year: event.target.value })} required /></label>
                    <button type = "submit">Add semester</button>
                </form>
            </section>

            <section className = "admin-card">
                <h2>Existing semesters</h2>
                <table><thead><tr><th>Season</th><th>Year</th></tr></thead><tbody>
                    {semesters.map(semester => <tr key = {semester.id}><td>{semester.season}</td><td>{semester.year}</td></tr>)}
                </tbody></table>
            </section>
        </TeacherAdminPage>
    )
}
