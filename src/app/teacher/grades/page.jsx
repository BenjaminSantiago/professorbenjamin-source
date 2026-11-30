import Link from 'next/link'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'

export default function Grades__PAGE()
{
    return <TeacherAdminPage title = "Grades">
        <nav className = "teacher-launch-grid" aria-label = "Grade tools">
            <Link className = "teacher-launch-card" href = "/grader"><h2>Grader</h2></Link>
            <Link className = "teacher-launch-card" href = "/class_grade_viewer"><h2>View grades</h2></Link>
        </nav>
    </TeacherAdminPage>
}
