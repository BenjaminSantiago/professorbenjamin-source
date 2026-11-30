'use client'

import { Fragment, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import NoticeMarquee from '@/components/NoticeMarquee'
import { attendance__SUMMARY, project__SCORE, score__TOletter as score_to_letter } from '@/lib/grading.mjs'
import { gradeViewer__SEMESTERS, gradeViewer__SUMMARY } from '@/lib/gradeViewer.mjs'

function formatPoints(value)
{
    return Number(value).toFixed(2)
}

function classAnchorId(cls)
{
    const label = `${cls.course_num}-${cls.semester?.season}-${cls.semester?.year}`
    return label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

function sectionAnchorId(cls, section)
{
    return `${classAnchorId(cls)}-${section}`
}

export default function Grade_viewer__PAGE()
{
    const router = useRouter()
    const [pnum, setPnum] = useState('')
    const [student, setStudent] = useState(null)
    const [error, setError] = useState('')
    const [checkingSession, setCheckingSession] = useState(true)
    const [signingIn, setSigningIn] = useState(false)

    useEffect(() =>
    {
        const controller = new AbortController()
        async function restoreSession()
        {
            try
            {
                const res = await fetch('/api/student-grades', { cache: 'no-store', signal: controller.signal })
                if(res.status === 401 || res.status === 400) return
                if(!res.ok) throw new Error('Unable to load grades. Please sign in again.')
                const data = await res.json()
                if(!controller.signal.aborted) setStudent(data)
            }
            catch(loadError)
            {
                if(!controller.signal.aborted) setError(loadError.message)
            }
            finally
            {
                if(!controller.signal.aborted) setCheckingSession(false)
            }
        }
        restoreSession()
        return () => controller.abort()
    }, [])

    async function lookupStudent(event)
    {
        event.preventDefault()
        setError('')
        setSigningIn(true)
        try
        {
            const loginRes = await fetch('/api/auth/student-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pnum }),
            })
            if(!loginRes.ok) throw new Error('No student found. Confirm your PID # or try removing spaces in your PID entry')
            router.refresh()
            const res = await fetch('/api/student-grades', { cache: 'no-store' })
            if(!res.ok) throw new Error('Unable to load grades. Please sign in again.')
            setStudent(await res.json())
            setPnum('')
        }
        catch(loginError)
        {
            setError(loginError.message)
        }
        finally
        {
            setSigningIn(false)
        }
    }

    async function logoutStudent()
    {
        setError('')
        try
        {
            const res = await fetch('/api/auth/logout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ role: 'student' }),
            })
            if(!res.ok) throw new Error('Unable to log out. Please try again.')
            setStudent(null)
            router.refresh()
        }
        catch(logoutError)
        {
            setError(logoutError.message)
        }
    }

    const semesters = gradeViewer__SEMESTERS(student?.classes || [])
    const progressClasses = semesters.flatMap(semester => semester.classes).filter(cls => cls.gradesInProgress)

    return (
        <>
            {progressClasses.length > 0 && (
                <NoticeMarquee className="grade-progress-notice" label="Grade status" heightProperty="--grade-progress-height">
                    {progressClasses.map(cls => `(${cls.course_num}) ${cls.gradesInProgressMessage || 'Grade in progress — this reflects only the assignments currently graded and may change.'}`).join(' ')}
                </NoticeMarquee>
            )}

            <main id="top" className="admin-page grade-viewer-page">
                {checkingSession && <p role="status">Loading grades…</p>}
                {!checkingSession && !student && (
                    <>
                        <h1>Check Your Grades</h1>
                        <form onSubmit={lookupStudent}>
                            <input value={pnum} onChange={event => setPnum(event.target.value)} placeholder="Enter your PID" aria-label="PID" required />
                            <button type="submit" disabled={signingIn}>{signingIn ? 'Loading…' : 'View Grades'}</button>
                        </form>
                    </>
                )}
                {error && <p className="admin-error" role="alert">{error}</p>}

                {student && (
                    <div className="admin-results">
                        <header className="grade-student-header">
                            <h1>{student.first_name} {student.last_name}</h1>
                            <button type="button" onClick={logoutStudent}>Log out</button>
                        </header>

                        {semesters.map(group => (
                            <details key={group.key} className="grade-semester" open={!group.isPast}>
                                <summary><h2>{group.semester.season} {group.semester.year}</h2></summary>
                                {group.classes.length > 1 && (
                                    <div className="admin-section">
                                        <table className="grade-viewer-box">
                                            <thead><tr><th>Class</th></tr></thead>
                                            <tbody>
                                                {group.classes.map(cls => (
                                                    <tr key={classAnchorId(cls)}>
                                                        <td><a href={`#${classAnchorId(cls)}`}>({cls.course_num}) {cls.name}</a></td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                                {group.classes.map(cls => <ClassGrades key={classAnchorId(cls)} cls={cls} multipleClasses={student.classes.length > 1} />)}
                            </details>
                        ))}
                    </div>
                )}
            </main>
        </>
    )
}

function ClassGrades({ cls, multipleClasses })
{
    const summary = gradeViewer__SUMMARY(cls)
    const class_projects = summary.projects.map(project => {
        const modifier_total = project.modifiers.reduce((sum, modifier) => sum + (modifier.points ?? 0), 0)
        const final_score = project__SCORE(project.grades, project.modifiers)
        return {
            id: project.id,
            name: project.name,
            total_score: final_score - modifier_total,
            modifier_total,
            final_score,
            letter_grade: score_to_letter(final_score),
        }
    })
    const {
        projectAverage: projects_avg,
        exerciseAverage: exercises_avg,
        participation: cappedParticipationScore,
        extraCredit: extraCreditTotal,
        assignments: assignmentsForCap,
        missingCount,
        missingPercent,
        cap: gradeCap,
    } = summary
    const missingAssignments = assignmentsForCap.filter(assignment => !assignment.completed)
    const weightFor = category => summary.effectiveWeights[category]
    const classAnchor = classAnchorId(cls)
    const classTopHref = multipleClasses ? `#${classAnchor}` : '#top'
    const participationAnchor = sectionAnchorId(cls, 'participation')
    const exercisesAnchor = sectionAnchorId(cls, 'exercises')
    const projectsAnchor = sectionAnchorId(cls, 'projects')
    const extraCreditAnchor = sectionAnchorId(cls, 'extra-credit')

    return (
        <div key={classAnchor} id={classAnchor} className="admin-class-block">
            <h3>
                ({cls.course_num}) {cls.name}
            </h3>
            {cls.gradingType !== 'MIXED' && (
                <p className="grade-class-total"><strong>Grade: {summary.grade === null ? '—' : `${summary.grade.toFixed(2)} (${summary.letter})`}</strong></p>
            )}

            {cls.gradingType === 'MIXED' && (() => {
            const participationWeight = weightFor('participation')
            const exerciseWeight = weightFor('exercises')
            const projectWeight = weightFor('projects')
            const participationRaw = cappedParticipationScore
            const exercisesRaw = exercises_avg
            const projectsRaw = projects_avg
            const participationWeighted = participationRaw * participationWeight
            const exercisesWeighted = exercisesRaw * exerciseWeight
            const projectsWeighted = projectsRaw * projectWeight

            return (
                <>
                <div className="grade-viewer-box">
                <table border="1" cellPadding="6">
                <thead>
                    <tr>
                    <th>Category</th>
                    <th>Weight</th>
                    <th>Score (0–100)</th>
                    <th>Contribution</th>
                    </tr>
                </thead>
                <tbody>
                    {!cls.gradesInProgress && <tr>
                    <td>
                        <a href={`#${participationAnchor}`}>Participation</a>
                    </td>
                    <td>{Number((participationWeight * 100).toFixed(2))}%</td>
                    <td>{participationRaw.toFixed(2)}</td>
                    <td>{participationWeighted.toFixed(2)}</td>
                    </tr>}

                    <tr>
                    <td>
                        <a href={`#${exercisesAnchor}`}>Exercises</a>
                    </td>
                    <td>{Number((exerciseWeight * 100).toFixed(2))}%</td>
                    <td>{cls.gradesInProgress && !summary.exercises.length ? '—' : exercisesRaw.toFixed(2)}</td>
                    <td>{exercisesWeighted.toFixed(2)}</td>
                    </tr>

                    <tr>
                    <td>
                        <a href={`#${projectsAnchor}`}>Projects</a>
                    </td>
                    <td>{Number((projectWeight * 100).toFixed(2))}%</td>
                    <td>{cls.gradesInProgress && !class_projects.length ? '—' : projectsRaw.toFixed(2)}</td>
                    <td>{projectsWeighted.toFixed(2)}</td>
                    </tr>

                    <tr>
                    <td>
                        <a href={`#${extraCreditAnchor}`}>Extra Credit</a>
                    </td>
                    <td>--</td>
                    <td>--</td>
                    <td>{extraCreditTotal > 0 ? '+' : ''}{extraCreditTotal.toFixed(2)}</td>
                    </tr>

                    <tr>
                    <td><strong>Total</strong></td>
                    <td><strong>100%</strong></td>
                    <td>—</td>
                    <td>
                        <strong>
                        {summary.grade === null ? '—' : `${summary.grade.toFixed(2)} (${summary.letter})`}
                        </strong>
                    </td>
                    </tr>
                </tbody>
                </table>
                </div>

                {cls.gradingCapsEnabled && (
                <div className="admin-section">
                <h3>Missing Work</h3>
                <table border="1" cellPadding="6" className="grade-viewer-box">
                    <thead>
                        <tr>
                            <th>Type</th>
                            <th>Assignment</th>
                        </tr>
                    </thead>
                    <tbody>
                        {missingAssignments.length === 0 ? (
                        <tr>
                            <td colSpan={2}>No missing work.</td>
                        </tr>
                        ) : (
                        missingAssignments.map((assignment) => (
                            <tr key={`${assignment.type}-${assignment.name}`}>
                                <td>{assignment.type}</td>
                                <td>{assignment.name}</td>
                            </tr>
                        ))
                        )}
                        <tr>
                            <td>
                                <span className="admin-table-total">
                                    {missingCount} / {assignmentsForCap.length}
                                    {' '}({(missingPercent * 100).toFixed(1)}%)
                                </span>
                            </td>
                            <td>
                                <span className="admin-table-total">
                                    {gradeCap
                                        ? `Highest possible class grade is ${gradeCap.label}.`
                                        : 'No cap currently applies.'}
                                </span>
                            </td>
                        </tr>
                    </tbody>
                </table>
                </div>
                )}
                </>
            )
            })()}

            {cls.classModifiers?.length > 0 && (
            <div id={extraCreditAnchor} className="admin-section">
                <h3>Extra Credit <a href={classTopHref}>▲ Back to Top</a></h3>
                <table border="1" cellPadding="6" className="grade-viewer-box">
                    <thead>
                        <tr>
                            <th>Value</th>
                            <th>Description</th>
                        </tr>
                    </thead>
                    <tbody>
                        {cls.classModifiers.map(m => (
                            <tr key={m.id}>
                                <td>{m.points > 0 ? '+' : ''}{m.points}</td>
                                <td>{m.reason || ''}</td>
                            </tr>
                        ))}
                        <tr>
                            <td>
                                <span className="admin-table-total">
                                    {extraCreditTotal > 0 ? '+' : ''}{extraCreditTotal.toFixed(2)}
                                </span>
                            </td>
                            <td>
                                <span className="admin-table-total">
                                    Total Extra Credit
                                </span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            )}

            {cls.gradingType === 'MIXED' && !cls.gradesInProgress && (() => {
            const participationRaw = cls.participation?.score ?? 0
            const participationLatenesses = cls.attendanceSummary?.lateUnexcused ?? cls.participation?.latenesses ?? 0
            const participationAbsences = cls.attendanceSummary?.absentUnexcused ?? cls.participation?.absences ?? 0
            const attendanceFallback = attendance__SUMMARY([
                ...Array(participationAbsences).fill('ABSENT_UNEXCUSED'),
                ...Array(participationLatenesses).fill('LATE_UNEXCUSED'),
            ])
            const effectiveAbsences = cls.attendanceSummary?.effectiveUnexcusedAbsences ?? attendanceFallback.effectiveUnexcusedAbsences
            const participationCap = cls.attendanceSummary?.participationCap ?? attendanceFallback.participationCap

            return (
            <div id={participationAnchor} className="admin-section">
                <h3>Participation <a href={classTopHref}>▲ Back to Top</a></h3>
                <table border="1" cellPadding="6" className="grade-viewer-box">
                    <thead>
                        <tr>
                            <th>Value</th>
                            <th>Description</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>{formatPoints(Math.min(participationRaw, participationCap))} / {formatPoints(participationCap)}</td>
                            <td>Participation score</td>
                        </tr>
                        {participationLatenesses > 0 && (
                        <tr>
                            <td>{participationLatenesses}</td>
                            <td>Unexcused lateness{participationLatenesses === 1 ? '' : 'es'}; each complete group of three equals one absence</td>
                        </tr>
                        )}
                        {participationAbsences > 0 && (
                        <tr>
                            <td>{participationAbsences}</td>
                            <td>{participationAbsences} unexcused absence{participationAbsences === 1 ? '' : 's'}</td>
                        </tr>
                        )}
                        {effectiveAbsences > 0 && (
                        <tr>
                            <td>{effectiveAbsences}</td>
                            <td>Effective unexcused absence{effectiveAbsences === 1 ? '' : 's'}; participation grade cap is {effectiveAbsences >= 3 ? 'F' : effectiveAbsences === 2 ? 'C' : 'B'}</td>
                        </tr>
                        )}
                    </tbody>
                </table>
                {cls.participation?.comment && (
                <p className="admin-note grade-viewer-box">
                    {cls.participation.comment}
                </p>
                )}
            </div>
            )
            })()}

            {summary.exercises.length > 0 && (() => {
            // compute totals once
            const exerciseTotals = summary.exercises.map(ex => {
                const modsTotal =
                ex.modifiers?.reduce((s, m) => s + (m.points ?? 0), 0) ?? 0

                return {
                ...ex,
                modifiersTotal: modsTotal,
                total: (ex.score ?? ex.maxScore) + modsTotal
                }
            })

            const exercisesAvg =
                exerciseTotals.reduce((s, ex) => s + ex.total, 0) /
                exerciseTotals.length

            return (
                <div id={exercisesAnchor} className="admin-section">
                <h3>Exercises <a href={classTopHref}>▲ Back to Top</a></h3>

                <table border="1" cellPadding="6" className="grade-viewer-box">
                    <thead>
                    <tr>
                        <th>Exercise</th>
                        <th>Base</th>
                        <th>Modifiers</th>
                        <th>Total</th>
                    </tr>
                    </thead>

                    <tbody>
                    {exerciseTotals.map(ex => (
                        <Fragment key={ex.id}>
                        <tr key={ex.id}>
                        <td>{ex.name}</td>
                        <td>{ex.score ?? ex.maxScore}</td>

                        {/* MODIFIER LIST */}
                        <td>
                            {ex.modifiers.length === 0 ? (
                            <em>—</em>
                            ) : (
                            <ul className="admin-nested-list">
                                {ex.modifiers.map(m => (
                                <li key={m.id}>
                                    {m.name}: {m.points > 0 ? '+' : ''}
                                    {m.points}
                                </li>
                                ))}
                            </ul>
                            )}
                        </td>

                        <td>
                            <strong>{ex.total}</strong>
                        </td>
                        </tr>
                        {ex.comment && (
                        <tr key={`${ex.id}-comment`}>
                            <td colSpan={4}>
                                {ex.comment}
                            </td>
                        </tr>
                        )}
                        </Fragment>
                    ))}

                    {/* AVERAGE ROW */}
                    <tr>
                        <td colSpan={3}>
                        <strong>Exercise Average</strong>
                        </td>
                        <td>
                        <strong>
                            {exercisesAvg.toFixed(2)}
                        </strong>
                        </td>
                    </tr>
                    </tbody>
                </table>
                </div>
            )
            })()}

            {/* ===============================
                PROJECT SUMMARY + CLASS GRADE
               =============================== */}
            <div id={projectsAnchor} className="admin-section">
            <h3>Projects <a href={classTopHref}>▲ Back to Top</a></h3>
            <table border="1" cellPadding="6" className="grade-viewer-box">
                <thead>
                    <tr>
                        <th>Project</th>
                        <th>Final Score</th>
                        <th>Letter</th>
                    </tr>
                </thead>
                <tbody>
                    {class_projects.map(p => (
                        <tr key={p.id}>
                            <td>
                                <a href={`#${projectsAnchor}-project-${p.id}`}>
                                    {p.name}
                                </a>
                            </td>
                            <td>{p.final_score.toFixed(2)}</td>
                            <td>{p.letter_grade}</td>
                        </tr>
                    ))}
                    {/* ----- CLASS TOTAL ROW ----- */}
                    <tr>
                    <td><strong>Project Average</strong></td>
                    <td>
                        <strong>{cls.gradesInProgress && !class_projects.length ? '—' : projects_avg.toFixed(2)}</strong>
                    </td>
                    <td>
                        <strong>{cls.gradesInProgress && !class_projects.length ? '—' : score_to_letter(projects_avg)}</strong>
                    </td>
                    </tr>

                </tbody>
            </table>
            </div>
            {/* ===============================
                FULL PROJECT BREAKDOWNS
               =============================== */}
            {cls.projects
                .filter(project => project.graded)
                .map(project =>
                {
                    const gc = class_projects.find(p => p.id === project.id)

                    return (
                        <div
                            key={project.id}
                            id={`${projectsAnchor}-project-${project.id}`}
                            className="project-breakdown"
                        >
                            <h3>
                                Project → {project.name}{' '}
                                <a href={`#${projectsAnchor}`}>▲ Projects</a>
                            </h3>

                            {/* ----- RUBRIC TABLE ----- */}
                            <table border="1" cellPadding="6" className="grade-viewer-box">
                                <thead>
                                    <tr>
                                        <th>Rubric Item</th>
                                        <th>Score</th>
                                        <th>Weighted</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {project.grades
                                        .filter(g => g.rubricItemId !== null)
                                        .map(g => (
                                            <tr key={g.id}>
                                                <td>{g.rubricItem?.name}</td>
                                                <td>{g.score}</td>
                                                <td>
                                                    {(g.score * g.rubricItem?.weight).toFixed(2)}
                                                </td>
                                            </tr>
                                        ))}
                                </tbody>
                            </table>

                            {/* ----- MODIFIERS ----- */}
                            {project.modifiers.length > 0 && (
                                <table className="grade-viewer-box">
                                    <thead>
                                        <tr>
                                            <th>Name</th>
                                            <th>Points</th>
                                            <th>Reason</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {project.modifiers.map(m => (
                                            <tr key={m.id}>
                                                <td>{m.name}</td>
                                                <td>{m.points}</td>
                                                <td>{m.reason}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {/* ----- COMPUTED GRADE TABLE ----- */}
                            <table className="grade-viewer-box">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Score</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>Total of scores</td>
                                        <td>{gc.total_score.toFixed(2)}</td>
                                    </tr>
                                    <tr>
                                        <td>Total of modifiers</td>
                                        <td>{gc.modifier_total.toFixed(2)}</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Final grade</strong></td>
                                        <td>
                                            <strong>
                                                {gc.final_score.toFixed(2)} ({gc.letter_grade})
                                            </strong>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>

                            {/* ----- COMMENTARY BOX ----- */}
                            {project.comments?.length > 0 && (
                                <p className="admin-note grade-viewer-box">
                                    <strong id = "comment">Comment</strong>{' '}
                                    {project.comments.join(' ')}
                                </p>
                            )}

                            <a href={`#${projectsAnchor}`}>▲ Projects</a>{' '}
                            <a href={classTopHref}>▲ Back to Top</a>
                        </div>
                    )
                })}
        </div>
    )
}
