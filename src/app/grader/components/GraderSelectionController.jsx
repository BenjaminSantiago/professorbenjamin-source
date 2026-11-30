import { student__NAME } from '../useGrader'

export default function GraderSelectionController({ controls })
{
    return (
        <header className = "grader-controls">
            <h1>
                GRADER
                <button className = "twirl" type = "button" onClick = {controls.toggle}>
                    {controls.open ? '▾' : '▸'}
                </button>
            </h1>

            {controls.open && (
                <div className = "grader-class-picker">
                    <div className = "grader-control-row">
                        <label htmlFor = "grader-semester-select">Semester</label>
                        <select disabled = {controls.busy} id = "grader-semester-select" value = {controls.selectedSemester} onChange = {(event) => controls.selectSemester(event.target.value)}>
                            {controls.semesters.filter(semester => !controls.completedSemesters.includes(semester)).map(semester => <option key = {semester} value = {semester}>{semester}</option>)}
                            {controls.completedSemesters.length > 0 && <optgroup label = "Completed">{controls.completedSemesters.map(semester => <option key = {semester} value = {semester}>{semester}</option>)}</optgroup>}
                        </select>
                    </div>

                    <div className = "grader-control-row">
                        <label htmlFor = "grader-class-select">Class</label>
                        <select disabled = {controls.busy} id = "grader-class-select" value = {controls.selectedClassId} onChange = {(event) => controls.selectClass(event.target.value)}>
                            {controls.classes.filter(course => !course.completed).map(course => <option key = {course.id} value = {course.id}>({course.course_num}) {course.name}</option>)}
                            {controls.classes.some(course => course.completed) && <optgroup label = "Completed">{controls.classes.filter(course => course.completed).map(course => <option key = {course.id} value = {course.id}>({course.course_num}) {course.name}</option>)}</optgroup>}
                        </select>
                    </div>

                    <div className = "grader-control-row">
                        <label htmlFor = "grader-student-select">Student</label>
                        <select disabled = {controls.busy} id = "grader-student-select" value = {controls.selectedStudentId} onChange = {(event) => controls.selectStudent(event.target.value)}>
                            {controls.students.map(student => (
                                <option key = {student.id} value = {student.id}>
                                    {controls.studentHasUngraded(student) ? '*' : ''}{student__NAME(student)}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            )}
        </header>
    )
}
