'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { TeacherAdminNav } from '@/components/admin/TeacherAdminPage'
import OfferingOptions from '@/components/admin/OfferingOptions'
import { default__OFFERING } from '@/lib/classOfferingCore.mjs'

function semesterLabel(semester)
{
    return `${semester.season} ${semester.year}`
}

function semesterRank(label)
{
    const [season, year] = label.split(' ')
    const seasonOrder = { Spring: 1, Summer: 2, Fall: 3, Winter: 4 }

    return (Number(year) * 10) + (seasonOrder[season] ?? 0)
}

export default function Class_grade_viewer__PAGE()
{
    const [authorized, setAuthorized] = useState(false)
    const [checkedAuth, setCheckedAuth] = useState(false)
    const [offerings, setOfferings] = useState([])
    const [selectedSemester, setSelectedSemester] = useState('')
    const [selectedOfferingId, setSelectedOfferingId] = useState('')

    useEffect(() =>
    {
        fetch('/api/auth/session')
            .then(res => res.json())
            .then(async data =>
            {
                const is_admin = data.authenticated && data.role === 'admin'
                setAuthorized(is_admin)
                setCheckedAuth(true)

                if (!is_admin) return

                const gradeRes = await fetch('/api/class-grade-summary', {
                    cache: 'no-store',
                })
                const gradeData = await gradeRes.json()
                setOfferings(gradeData)

                const firstOffering = default__OFFERING(gradeData)
                const latestSemester = firstOffering ? semesterLabel(firstOffering.semester) : ''

                setSelectedSemester(latestSemester || '')
                setSelectedOfferingId(String(firstOffering?.id || ''))
            })
    }, [])

    const semesters = useMemo(() => (
        Array.from(new Set(offerings.map(offering => semesterLabel(offering.semester))))
            .sort((a, b) => semesterRank(b) - semesterRank(a))
    ), [offerings])

    const offeringsForSemester = offerings.filter(offering =>
        semesterLabel(offering.semester) === selectedSemester
    )

    const selectedOffering = offerings.find(offering => offering.id === Number(selectedOfferingId))
    const students = (selectedOffering?.students ?? []).slice().sort((a, b) =>
        a.last_name.localeCompare(b.last_name) ||
        a.first_name.localeCompare(b.first_name)
    )

    if (!checkedAuth) return <h1>Loading</h1>
    if (!authorized) return <h1>Unauthorized</h1>

    return (
        <main className="admin-page class-grade-viewer-page">
            <TeacherAdminNav />
            <Link className = "teacher-back-link" href = "/teacher/grades">← Back to Grades</Link>
            <header className="teacher-admin-header">
                <h1>Class Grade Viewer</h1>
            </header>

            <div className="grader-class-picker">
                <div className="grader-control-row">
                    <label htmlFor="class-grade-semester-select">Semester</label>
                    <select
                        id="class-grade-semester-select"
                        value={selectedSemester}
                        onChange={(e) =>
                        {
                            const nextSemester = e.target.value
                            const nextOffering = default__OFFERING(offerings.filter(offering =>
                                semesterLabel(offering.semester) === nextSemester
                            ))

                            setSelectedSemester(nextSemester)
                            setSelectedOfferingId(String(nextOffering?.id || ''))
                        }}
                    >
                        {semesters.map(semester => (
                            <option key={semester} value={semester}>
                                {semester}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="grader-control-row">
                    <label htmlFor="class-grade-class-select">Class</label>
                    <select
                        id="class-grade-class-select"
                        value={selectedOfferingId}
                        onChange={(e) => setSelectedOfferingId(e.target.value)}
                    >
                        <OfferingOptions offerings = {offeringsForSemester} label = {offering => `(${offering.class.course_num}) ${offering.class.name}`} />
                    </select>
                </div>
            </div>

            {selectedOffering && (
            <section className="admin-section">
                <h2>{selectedOffering.class.name}</h2>
                <p>({selectedOffering.class.course_num})</p>

                <div className="admin-table-wrap">
                    <table className="grade-viewer-box">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Grade (Letter)</th>
                                <th>Grade (Number)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {students.map(student => (
                                <tr key={student.id}>
                                    <td>{student.first_name} {student.last_name}</td>
                                    <td>{student.letter ?? '-'}</td>
                                    <td>{student.grade == null ? '-' : student.grade.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
            )}
        </main>
    )
}
