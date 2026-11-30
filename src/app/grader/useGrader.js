'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { json__OPTIONS, request__JSON } from '@/lib/clientApi'
import { score__TOletter } from '@/lib/grading.mjs'
import { compare__OFFERINGS } from '@/lib/classOfferingCore.mjs'
import { adjacent__STUDENT, read__GRADERmemory, saved__ASSIGNMENT, write__GRADERmemory } from './graderNavigation.mjs'
import {
    exercise__GRADEinfo,
    format__SCORE,
    offering__GRADEsummary,
    project__GRADEinfo,
} from './graderDomain.mjs'

const EMPTY_MODIFIER = { name: '', points: 0, reason: '' }
const ABSENCE_PARTICIPATION_PENALTY = 12.5
const LATENESS_PARTICIPATION_PENALTY = ABSENCE_PARTICIPATION_PENALTY / 3

export function student__NAME(student)
{
    return [student?.first_name, student?.last_name].filter(Boolean).join(' ')
}

function semester__RANK(label)
{
    const [season, year] = String(label).split(' ')
    const season_order = { winter: 1, spring: 2, summer: 3, fall: 4 }
    return (Number(year) * 10) + (season_order[season.toLowerCase()] ?? 0)
}

function courses__FORsemester(classes, semester)
{
    return classes.flatMap(course =>
    {
        const offering = course.students.flatMap(student => student.enrollments).find(enrollment =>
            enrollment.offering.classId === course.id &&
            `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === semester)?.offering
        return offering ? [{ ...course, completed: !!offering.completed }] : []
    }).sort((left, right) => Number(left.completed) - Number(right.completed) || left.course_num.localeCompare(right.course_num))
}

function participation__KEY(student_id, offering_id)
{
    return `${student_id}-${offering_id}`
}

function group__BYoffering(items)
{
    return items.reduce((groups, item) =>
    {
        ;(groups[item.offeringId] ||= []).push(item)
        return groups
    }, {})
}

async function load__PARTICIPATION(classes, students)
{
    const pairs = classes.flatMap(course => students.flatMap(student =>
    {
        const enrollment = student.enrollments.find(item => item.offering.classId === course.id)
        if(!enrollment || enrollment.offering.gradingType !== 'MIXED') return []
        return [{ student, offering: enrollment.offering }]
    }))
    const records = await Promise.all(pairs.map(async ({ student, offering }) => ({
        student,
        offering,
        record: await request__JSON(`/api/participation-grades?studentId=${student.id}&offeringId=${offering.id}`),
    })))
    const drafts = {}
    const attendance = {}

    records.forEach(({ student, offering, record }) =>
    {
        if(!record) return
        const key = participation__KEY(student.id, offering.id)
        drafts[key] = { score: record.score, comment: record.comment || '' }
        attendance[key] = {
            latenesses: record.latenesses ?? 0,
            absences  : record.absences ?? 0,
        }
    })

    return { drafts, attendance }
}

export default function useGrader()
{
    const [authorized, set__AUTHORIZED] = useState(null)
    const [load_error, set__LOADerror] = useState('')
    const [notice, set__NOTICE] = useState('')
    const notice_timer = useRef(null)
    const [classes, set__CLASSES] = useState([])
    const [projects, set__PROJECTS] = useState([])
    const [exercises, set__EXERCISES] = useState([])
    const [selected_semester, set__SELECTEDsemester] = useState('')
    const [selected_class_id, set__SELECTEDclassId] = useState('')
    const [selected_student_id, set__SELECTEDstudentId] = useState('')
    const [controls_open, set__CONTROLSopen] = useState(true)
    const [selection, set__SELECTION] = useState(null)
    const grader_memory = useRef({})
    const [selection_loading, set__SELECTIONloading] = useState(false)
    const [selection_error, set__SELECTIONerror] = useState('')
    const [mutation_busy, set__MUTATIONbusy] = useState(false)
    const [scores, set__SCORES] = useState({})
    const [comment, set__COMMENT] = useState('')
    const [project_modifiers, set__PROJECTmodifiers] = useState([])
    const [project_modifier_form, set__PROJECTmodifierForm] = useState(EMPTY_MODIFIER)
    const [project_graded, set__PROJECTgraded] = useState(false)
    const [project_completed, set__PROJECTcompleted] = useState(false)
    const [exercise_modifiers, set__EXERCISEmodifiers] = useState([])
    const [exercise_modifier_form, set__EXERCISEmodifierForm] = useState(EMPTY_MODIFIER)
    const [exercise_completed, set__EXERCISEcompleted] = useState(false)
    const [participation_drafts, set__PARTICIPATIONdrafts] = useState({})
    const [attendance_drafts, set__ATTENDANCEdrafts] = useState({})
    const [class_modifiers, set__CLASSmodifiers] = useState([])
    const [class_modifier_form, set__CLASSmodifierForm] = useState(EMPTY_MODIFIER)

    function show__NOTICE(message)
    {
        set__NOTICE(message)
        if(notice_timer.current) window.clearTimeout(notice_timer.current)
        notice_timer.current = window.setTimeout(() => set__NOTICE(''), 3500)
    }

    useEffect(() => () =>
    {
        if(notice_timer.current) window.clearTimeout(notice_timer.current)
    }, [])

    useEffect(() =>
    {
        let active = true
        try { grader_memory.current = read__GRADERmemory(window.localStorage) }
        catch { grader_memory.current = {} }

        request__JSON('/api/auth/session')
            .then(session =>
            {
                if(!active) return null
                if(!session.authenticated || session.role !== 'admin')
                {
                    set__AUTHORIZED(false)
                    return null
                }

                set__AUTHORIZED(true)
                return Promise.all([
                    request__JSON('/api/classes'),
                    request__JSON('/api/students'),
                    request__JSON('/api/projects'),
                    request__JSON('/api/exercises'),
                ])
            })
            .then(async data =>
            {
                if(!active || !data) return
                const [class_data, students, project_data, exercise_data] = data
                const grouped = class_data.map(course => ({
                    ...course,
                    students: students.filter(student =>
                        student.enrollments.some(enrollment => enrollment.offering.classId === course.id)
                    ),
                }))
                const available_offerings = students.flatMap(student => student.enrollments.map(enrollment => enrollment.offering))
                    .sort(compare__OFFERINGS)
                const active_offerings = available_offerings.filter(offering => !offering.completed)
                const preferred_offerings = active_offerings.length ? active_offerings : available_offerings
                const preferred_semesters = preferred_offerings.map(offering => `${offering.semester.season} ${offering.semester.year}`)
                const semester = preferred_semesters.includes(grader_memory.current.semester)
                    ? grader_memory.current.semester : preferred_semesters[0] || ''
                const eligible_classes = courses__FORsemester(grouped, semester)
                const course = eligible_classes.find(item => !item.completed && item.id === Number(grader_memory.current.classId)) || eligible_classes[0]
                const eligible_students = (course?.students.filter(item => item.enrollments.some(enrollment =>
                    enrollment.offering.classId === course.id &&
                    `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === semester
                )) || []).sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name))
                const student = eligible_students.find(item => item.id === Number(grader_memory.current.studentId)) || eligible_students[0]
                const participation = await load__PARTICIPATION(grouped, students)

                if(!active) return
                set__CLASSES(grouped)
                set__PROJECTS(project_data)
                set__EXERCISES(exercise_data)
                set__SELECTEDsemester(semester)
                set__SELECTEDclassId(String(course?.id || ''))
                set__SELECTEDstudentId(String(student?.id || ''))
                set__PARTICIPATIONdrafts(participation.drafts)
                set__ATTENDANCEdrafts(participation.attendance)
                const offering = student?.enrollments.find(item => item.offering.classId === course?.id &&
                    `${item.offering.semester.season} ${item.offering.semester.year}` === semester)?.offering
                const remembered = saved__ASSIGNMENT(grader_memory.current.assignments?.[offering?.id], offering?.id, project_data, exercise_data)
                if(remembered)
                {
                    set__SELECTIONloading(true)
                    set__SELECTION({ student, offering, ...remembered })
                }
            })
            .catch(error =>
            {
                if(active)
                {
                    set__LOADerror(error.message || 'Unable to load Grader.')
                }
            })

        return () => { active = false }
    }, [])

    useEffect(() =>
    {
        if(!selected_semester || !selected_class_id) return
        grader_memory.current = { ...grader_memory.current, semester: selected_semester, classId: selected_class_id, studentId: selected_student_id }
        try { write__GRADERmemory(window.localStorage, grader_memory.current) } catch {}
    }, [selected_semester, selected_class_id, selected_student_id])

    const projects_by_offering = useMemo(() => group__BYoffering(projects), [projects])
    const exercises_by_offering = useMemo(() => group__BYoffering(exercises), [exercises])
    const semesters = useMemo(() => Array.from(new Set(classes.flatMap(course =>
        course.students.flatMap(student => student.enrollments.map(enrollment =>
            `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}`
        ))
    ))).sort((left, right) => semester__RANK(right) - semester__RANK(left)), [classes])
    const classes_for_semester = useMemo(() => courses__FORsemester(classes, selected_semester), [classes, selected_semester])
    const completed_semesters = semesters.filter(semester => courses__FORsemester(classes, semester).every(course => course.completed))
    const selected_class = classes_for_semester.find(course => course.id === Number(selected_class_id))
    const students_for_class = useMemo(() => selected_class
        ? selected_class.students.filter(student => student.enrollments.some(enrollment =>
            enrollment.offering.classId === selected_class.id &&
            `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === selected_semester
        )).sort((left, right) =>
            left.last_name.localeCompare(right.last_name) || left.first_name.localeCompare(right.first_name)
        )
        : [], [selected_class, selected_semester])
    const selected_student = students_for_class.find(student => student.id === Number(selected_student_id))
    const selected_enrollment = selected_student?.enrollments.find(enrollment =>
        enrollment.offering.classId === selected_class?.id &&
        `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === selected_semester
    )

    function clear__SELECTION()
    {
        set__SELECTION(null)
        set__SELECTIONloading(false)
        set__SELECTIONerror('')
        set__CLASSmodifiers([])
    }

    function restore__SELECTION(student, class_id, semester)
    {
        clear__SELECTION()
        const offering = student?.enrollments.find(item => item.offering.classId === Number(class_id) &&
            `${item.offering.semester.season} ${item.offering.semester.year}` === semester)?.offering
        const remembered = saved__ASSIGNMENT(grader_memory.current.assignments?.[offering?.id], offering?.id, projects, exercises)
        if(remembered?.project) select__PROJECT(student, remembered.project, offering)
        if(remembered?.exercise) select__EXERCISE(student, remembered.exercise, offering)
    }

    function remember__ASSIGNMENT(type, item, offering)
    {
        grader_memory.current = { ...grader_memory.current,
            assignments: { ...grader_memory.current.assignments, [offering.id]: { type, id: item.id } },
        }
        try { write__GRADERmemory(window.localStorage, grader_memory.current) } catch {}
    }

    function select__SEMESTER(semester)
    {
        const next_classes = courses__FORsemester(classes, semester)
        const course = next_classes[0]
        const student = course?.students.find(item => item.enrollments.some(enrollment =>
            enrollment.offering.classId === course.id &&
            `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === semester
        ))

        set__SELECTEDsemester(semester)
        set__SELECTEDclassId(String(course?.id || ''))
        set__SELECTEDstudentId(String(student?.id || ''))
        restore__SELECTION(student, course?.id, semester)
    }

    function select__CLASS(class_id)
    {
        const course = classes_for_semester.find(item => item.id === Number(class_id))
        const student = course?.students.find(item => item.enrollments.some(enrollment =>
            enrollment.offering.classId === Number(class_id) &&
            `${enrollment.offering.semester.season} ${enrollment.offering.semester.year}` === selected_semester
        ))

        set__SELECTEDclassId(class_id)
        set__SELECTEDstudentId(String(student?.id || ''))
        restore__SELECTION(student, class_id, selected_semester)
    }

    function select__STUDENT(student_id)
    {
        if(mutation_busy || student_id === selected_student_id) return
        set__SELECTEDstudentId(student_id)
        restore__SELECTION(students_for_class.find(item => item.id === Number(student_id)), selected_class_id, selected_semester)
    }

    function select__PROJECT(student, project, offering)
    {
        set__SELECTIONloading(true)
        set__SELECTIONerror('')
        remember__ASSIGNMENT('project', project, offering)
        set__PROJECTmodifierForm(EMPTY_MODIFIER)
        set__SELECTION({ student, project, offering })
        set__SCORES(Object.fromEntries(project.rubricItems.map(item => [item.id, 100])))
        set__COMMENT('')
        set__PROJECTmodifiers([])
        set__PROJECTgraded(false)
        set__PROJECTcompleted(false)
    }

    function select__EXERCISE(student, exercise, offering)
    {
        set__SELECTIONloading(true)
        set__SELECTIONerror('')
        remember__ASSIGNMENT('exercise', exercise, offering)
        set__EXERCISEmodifierForm(EMPTY_MODIFIER)
        set__SELECTION({ student, exercise, offering })
        set__SCORES({ exercise: exercise.maxScore })
        set__COMMENT('')
        set__EXERCISEmodifiers([])
        set__EXERCISEcompleted(false)
    }

    useEffect(() =>
    {
        if(!selection?.project) return
        let active = true
        const { student, project } = selection

        Promise.all([
            request__JSON(`/api/modifiers?studentId=${student.id}&projectId=${project.id}`),
            request__JSON(`/api/student-project?studentId=${student.id}&projectId=${project.id}`),
            request__JSON(`/api/project-grades?studentId=${student.id}&projectId=${project.id}`),
        ]).then(([modifiers, status, grades]) =>
        {
            if(!active) return
            const defaults = Object.fromEntries(project.rubricItems.map(item => [item.id, 100]))
            const rubric_scores = Object.fromEntries(grades
                .filter(grade => grade.rubricItemId != null)
                .map(grade => [grade.rubricItemId, grade.score]))
            const comment_row = grades.find(grade => grade.rubricItemId == null && grade.comment)
            set__PROJECTmodifiers(modifiers)
            set__PROJECTgraded(!!status?.graded)
            set__PROJECTcompleted(!!status?.completed)
            set__SCORES({ ...defaults, ...rubric_scores })
            set__COMMENT(comment_row?.comment || '')
        }).catch(error => { if(active) set__SELECTIONerror(error.message) })
            .finally(() => { if(active) set__SELECTIONloading(false) })

        return () => { active = false }
    }, [selection])

    useEffect(() =>
    {
        if(!selection?.exercise) return
        let active = true
        const { student, exercise } = selection

        Promise.all([
            request__JSON(`/api/student-exercise?studentId=${student.id}&exerciseId=${exercise.id}`),
            request__JSON(`/api/exercise-grades?studentId=${student.id}&exerciseId=${exercise.id}`),
            request__JSON(`/api/exercise-modifiers?studentId=${student.id}&exerciseId=${exercise.id}`),
        ]).then(([status, grade, modifiers]) =>
        {
            if(!active) return
            set__EXERCISEcompleted(!!status?.completed)
            set__SCORES({ exercise: grade?.score ?? exercise.maxScore })
            set__COMMENT(grade?.comment || '')
            set__EXERCISEmodifiers(modifiers)
        }).catch(error => { if(active) set__SELECTIONerror(error.message) })
            .finally(() => { if(active) set__SELECTIONloading(false) })

        return () => { active = false }
    }, [selection])

    useEffect(() =>
    {
        if(!selected_enrollment?.id) return
        let active = true

        request__JSON(`/api/class-modifiers?enrollmentId=${selected_enrollment.id}`)
            .then(modifiers => { if(active) set__CLASSmodifiers(modifiers) })
            .catch(error => { if(active) show__NOTICE(`Error: ${error.message}`) })

        return () => { active = false }
    }, [selected_enrollment?.id])

    async function refresh__ASSIGNMENTS()
    {
        const [project_data, exercise_data] = await Promise.all([
            request__JSON('/api/projects'),
            request__JSON('/api/exercises'),
        ])
        set__PROJECTS(project_data)
        set__EXERCISES(exercise_data)
    }

    async function perform__MUTATION(action, success_message)
    {
        if(mutation_busy || selected_enrollment?.offering.completed) return null
        set__MUTATIONbusy(true)
        try
        {
            const result = await action()
            if(success_message) show__NOTICE(success_message)
            return result
        }catch(error)
        {
            show__NOTICE(`Error: ${error.message}`)
            return null
        }
        finally { set__MUTATIONbusy(false) }
    }

    async function save__PROJECTgrade()
    {
        if(!selection?.project) return
        const { student, project } = selection
        const saved = await perform__MUTATION(async () =>
        {
            await Promise.all(Object.entries(scores).map(([rubric_item_id, score]) =>
                request__JSON('/api/project-grades', json__OPTIONS('POST', {
                    studentId: student.id,
                    projectId: project.id,
                    rubricItemId: Number(rubric_item_id),
                    score: Number(score),
                    comment: null,
                }))
            ))
            if(comment.trim())
            {
                await request__JSON('/api/project-grades', json__OPTIONS('POST', {
                    studentId: student.id,
                    projectId: project.id,
                    rubricItemId: null,
                    score: 0,
                    comment: comment.trim(),
                }))
            }
            await refresh__ASSIGNMENTS()
            return true
        }, `Saved grade for ${project.name} for ${student__NAME(student)}`)
        return !!saved
    }

    async function add__PROJECTmodifier()
    {
        if(!selection?.project) return
        const { student, project } = selection
        const saved = await perform__MUTATION(async () =>
        {
            await request__JSON('/api/modifiers', json__OPTIONS('POST', {
                studentId: student.id,
                projectId: project.id,
                name: 'Modifier',
                points: Number(project_modifier_form.points),
                reason: project_modifier_form.reason || null,
            }))
            const modifiers = await request__JSON(`/api/modifiers?studentId=${student.id}&projectId=${project.id}`)
            set__PROJECTmodifiers(modifiers)
            set__PROJECTmodifierForm(EMPTY_MODIFIER)
            await refresh__ASSIGNMENTS()
            return true
        })
        return !!saved
    }

    async function remove__PROJECTmodifier(id)
    {
        await perform__MUTATION(async () =>
        {
            await request__JSON(`/api/modifiers/${id}`, { method: 'DELETE' })
            set__PROJECTmodifiers(current => current.filter(modifier => modifier.id !== id))
            await refresh__ASSIGNMENTS()
        })
    }

    async function toggle__PROJECTstatus(field, next)
    {
        if(!selection?.project) return
        const saved = await perform__MUTATION(() => request__JSON('/api/student-project', json__OPTIONS('POST', {
            studentId: selection.student.id,
            projectId: selection.project.id,
            [field]: next,
        })))
        if(!saved) return
        if(field === 'graded') set__PROJECTgraded(next)
        if(field === 'completed') set__PROJECTcompleted(next)
        await refresh__ASSIGNMENTS()
    }

    async function save__EXERCISEgrade()
    {
        if(!selection?.exercise) return
        const { student, exercise } = selection
        await perform__MUTATION(async () =>
        {
            await request__JSON('/api/exercise-grades', json__OPTIONS('POST', {
                studentId: student.id,
                exerciseId: exercise.id,
                score: scores.exercise ?? exercise.maxScore,
                comment: comment || null,
            }))
            await refresh__ASSIGNMENTS()
        }, `Saved grade for ${exercise.name} for ${student__NAME(student)}`)
    }

    async function add__EXERCISEmodifier()
    {
        if(!selection?.exercise) return
        const { student, exercise } = selection
        await perform__MUTATION(async () =>
        {
            await request__JSON('/api/exercise-modifiers', json__OPTIONS('POST', {
                studentId: student.id,
                exerciseId: exercise.id,
                name: 'Modifier',
                points: Number(exercise_modifier_form.points),
                reason: exercise_modifier_form.reason || null,
            }))
            set__EXERCISEmodifierForm(EMPTY_MODIFIER)
            set__EXERCISEmodifiers(await request__JSON(`/api/exercise-modifiers?studentId=${student.id}&exerciseId=${exercise.id}`))
            await refresh__ASSIGNMENTS()
        })
    }

    async function remove__EXERCISEmodifier(id)
    {
        await perform__MUTATION(async () =>
        {
            await request__JSON(`/api/exercise-modifiers/${id}`, { method: 'DELETE' })
            set__EXERCISEmodifiers(current => current.filter(modifier => modifier.id !== id))
            await refresh__ASSIGNMENTS()
        })
    }

    async function toggle__EXERCISEcompleted(next)
    {
        if(!selection?.exercise) return
        const saved = await perform__MUTATION(() => request__JSON('/api/student-exercise', json__OPTIONS('POST', {
            studentId: selection.student.id,
            exerciseId: selection.exercise.id,
            completed: next,
        })))
        if(!saved) return
        set__EXERCISEcompleted(next)
        await refresh__ASSIGNMENTS()
    }

    async function save__PARTICIPATION(offering, draft, attendance)
    {
        if(!selected_student) return
        await perform__MUTATION(() => request__JSON('/api/participation-grades', json__OPTIONS('POST', {
            studentId: selected_student.id,
            offeringId: offering.id,
            score: draft.score,
            latenesses: attendance.latenesses,
            absences: attendance.absences,
            comment: draft.comment || null,
        })), `Saved participation for ${student__NAME(selected_student)}`)
    }

    function change__PARTICIPATION(key, draft, patch)
    {
        set__PARTICIPATIONdrafts(current => ({ ...current, [key]: { ...draft, ...patch } }))
    }

    function change__ATTENDANCE(key, draft, type, next_count)
    {
        const count = Math.max(0, next_count)
        const current = attendance_drafts[key] ?? { latenesses: 0, absences: 0 }
        const next = { ...current, [type]: count }
        const penalty = (next.latenesses * LATENESS_PARTICIPATION_PENALTY) +
            (next.absences * ABSENCE_PARTICIPATION_PENALTY)
        const maximum = Math.max(0, Number((100 - penalty).toFixed(2)))

        set__ATTENDANCEdrafts(all => ({ ...all, [key]: next }))
        change__PARTICIPATION(key, draft, { score: Math.min(draft.score, maximum) })
    }

    async function add__CLASSmodifier(enrollment_id)
    {
        await perform__MUTATION(async () =>
        {
            await request__JSON('/api/class-modifiers', json__OPTIONS('POST', {
                enrollmentId: enrollment_id,
                name: 'Extra credit',
                points: Number(class_modifier_form.points),
                reason: class_modifier_form.reason || null,
            }))
            set__CLASSmodifierForm(EMPTY_MODIFIER)
            set__CLASSmodifiers(await request__JSON(`/api/class-modifiers?enrollmentId=${enrollment_id}`))
        })
    }

    async function remove__CLASSmodifier(id)
    {
        await perform__MUTATION(async () =>
        {
            await request__JSON(`/api/class-modifiers/${id}`, { method: 'DELETE' })
            set__CLASSmodifiers(current => current.filter(modifier => modifier.id !== id))
        })
    }

    function student__HASungraded(student)
    {
        const enrollment = student.enrollments.find(item =>
            item.offering.classId === selected_class?.id &&
            `${item.offering.semester.season} ${item.offering.semester.year}` === selected_semester
        )
        if(!enrollment) return false
        return (projects_by_offering[enrollment.offering.id] || []).some(project =>
            !project__GRADEinfo(project, student.id).isGraded
        ) || (exercises_by_offering[enrollment.offering.id] || []).some(exercise =>
            !exercise__GRADEinfo(exercise, student.id).isGraded
        )
    }

    function summary__FOR(offering)
    {
        if(!selected_student || !offering) return null
        const key = participation__KEY(selected_student.id, offering.id)
        return offering__GRADEsummary({
            offering,
            studentId: selected_student.id,
            projects: projects_by_offering[offering.id] || [],
            exercises: exercises_by_offering[offering.id] || [],
            participationScore: offering.gradingType === 'MIXED' ? participation_drafts[key]?.score ?? 100 : 0,
            classModifiers: class_modifiers,
        })
    }

    const project_running_score = selection?.project
        ? selection.project.rubricItems.reduce((sum, item) => sum + ((scores[item.id] ?? 0) * (item.weight ?? 0)), 0)
        : 0
    const project_modifier_total = project_modifiers.reduce((sum, modifier) => sum + Number(modifier.points ?? 0), 0)
    const project_final_score = project_running_score + project_modifier_total
    const exercise_running_score = selection?.exercise ? Number(scores.exercise ?? selection.exercise.maxScore) : 0
    const exercise_modifier_total = exercise_modifiers.reduce((sum, modifier) => sum + Number(modifier.points ?? 0), 0)
    const exercise_final_score = exercise_running_score + exercise_modifier_total

    return {
        authorized,
        loadError: load_error,
        notice,
        controls: {
            busy: mutation_busy,
            open: controls_open,
            toggle: () => set__CONTROLSopen(current => !current),
            semesters,
            completedSemesters: completed_semesters,
            selectedSemester: selected_semester,
            selectSemester: select__SEMESTER,
            classes: classes_for_semester,
            selectedClassId: selected_class_id,
            selectClass: select__CLASS,
            students: students_for_class,
            selectedStudentId: selected_student_id,
            selectStudent: select__STUDENT,
            studentHasUngraded: student__HASungraded,
        },
        assignments: {
            busy: mutation_busy,
            previousStudent: adjacent__STUDENT(students_for_class, selected_student_id, -1),
            nextStudent: adjacent__STUDENT(students_for_class, selected_student_id, 1),
            canMoveStudent: students_for_class.length > 1,
            selectStudent: select__STUDENT,
            selectedSemester: selected_semester,
            selectedClass: selected_class,
            selectedStudent: selected_student,
            selectedEnrollment: selected_enrollment,
            projectsByOffering: projects_by_offering,
            exercisesByOffering: exercises_by_offering,
            participationDrafts: participation_drafts,
            attendanceDrafts: attendance_drafts,
            participationKey: participation__KEY,
            changeParticipation: change__PARTICIPATION,
            changeAttendance: change__ATTENDANCE,
            saveParticipation: save__PARTICIPATION,
            classModifiers: class_modifiers,
            classModifierForm: class_modifier_form,
            setClassModifierForm: set__CLASSmodifierForm,
            addClassModifier: add__CLASSmodifier,
            removeClassModifier: remove__CLASSmodifier,
            selectProject: select__PROJECT,
            selectExercise: select__EXERCISE,
            selection,
            summaryFor: summary__FOR,
        },
        projectEditor: {
            loading: selection_loading,
            error: selection_error,
            busy: mutation_busy,
            selection,
            scores,
            setScores: set__SCORES,
            comment,
            setComment: set__COMMENT,
            modifiers: project_modifiers,
            modifierForm: project_modifier_form,
            setModifierForm: set__PROJECTmodifierForm,
            graded: project_graded,
            completed: project_completed,
            toggleGraded: next => toggle__PROJECTstatus('graded', next),
            toggleCompleted: next => toggle__PROJECTstatus('completed', next),
            addModifier: add__PROJECTmodifier,
            removeModifier: remove__PROJECTmodifier,
            save: save__PROJECTgrade,
            runningScore: project_running_score,
            modifierTotal: project_modifier_total,
            finalScore: project_final_score,
            letter: score__TOletter(project_final_score),
        },
        exerciseEditor: {
            loading: selection_loading,
            error: selection_error,
            busy: mutation_busy,
            selection,
            scores,
            setScores: set__SCORES,
            comment,
            setComment: set__COMMENT,
            modifiers: exercise_modifiers,
            modifierForm: exercise_modifier_form,
            setModifierForm: set__EXERCISEmodifierForm,
            completed: exercise_completed,
            toggleCompleted: toggle__EXERCISEcompleted,
            addModifier: add__EXERCISEmodifier,
            removeModifier: remove__EXERCISEmodifier,
            save: save__EXERCISEgrade,
            runningScore: exercise_running_score,
            modifierTotal: exercise_modifier_total,
            finalScore: exercise_final_score,
            letter: score__TOletter(exercise_final_score),
        },
        formatScore: format__SCORE,
    }
}
