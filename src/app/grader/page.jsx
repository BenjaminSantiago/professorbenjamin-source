'use client'

import Link from 'next/link'
import AssignmentList from './components/AssignmentList'
import GraderSelectionController from './components/GraderSelectionController'
import GradingEditor from './components/GradingEditor'
import useGrader from './useGrader'
import { TeacherAdminNav } from '@/components/admin/TeacherAdminPage'

export default function Grader__PAGE()
{
    const grader = useGrader()

    if(grader.loadError) return <main className = "admin-page"><TeacherAdminNav /><h1>Grader</h1><p className = "admin-error" role = "alert">{grader.loadError}</p><button type = "button" onClick = {() => window.location.reload()}>Retry</button></main>
    if(grader.authorized === null) return <main className = "admin-page"><h1>Loading grader...</h1></main>
    if(!grader.authorized) return <main className = "admin-page"><h1>Grader</h1><Link href = "/teacher?next=/grader">Log in</Link></main>

    return (
        <main className = "admin-page grader-page">
            <TeacherAdminNav />
            <Link className = "teacher-back-link" href = "/teacher/grades">← Back to Grades</Link>
            <nav className = "teacher-section-links" aria-label = "Assignment setup">
                <Link href = "/teacher/projects">Projects</Link>
                <Link href = "/teacher/exercises">Exercises</Link>
                <Link href = "/teacher/offerings">Grading setup</Link>
            </nav>
            {grader.notice && <div className = "admin-notice-marquee" role = "status"><span>{grader.notice}</span></div>}
            <GraderSelectionController controls = {grader.controls} />
            <div className = "grader-layout">
                <AssignmentList assignments = {grader.assignments} formatScore = {grader.formatScore} />
                <GradingEditor projectEditor = {grader.projectEditor} exerciseEditor = {grader.exerciseEditor} />
            </div>
        </main>
    )
}
