import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { assignment__ISgraded } from '@/lib/grading.mjs'
import {
  require__ADMINsession,
  require__STUDENTsession,
} from '@/lib/authServer'

export async function GET(request) {
  const studentSession = await require__STUDENTsession()
  const adminSession = studentSession ? null : await require__ADMINsession()

  if (!studentSession && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const requestedStudentId = Number(searchParams.get('studentId'))
  const studentId = studentSession
    ? Number(studentSession.student_id)
    : requestedStudentId

  if (!Number.isInteger(studentId) || studentId <= 0) {
    return NextResponse.json({ error: 'Missing student identity' }, { status: 400 })
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      enrollments: {
        include: {
          classModifiers: true,
          offering: {
            include: {
              class: true,
              semester: true,
              weights: true,

              projects: {
                include: {
                  studentProjects: {
                    where: { studentId }
                  },
                  rubricItems: true,
                  grades: {
                    where: { studentId },
                    include: { rubricItem: true }
                  },
                  modifiers: {
                    where: { studentId }
                  }
                }
              },

              exercises: {
                include: {
                  grades: {
                    where: { studentId }
                  },
                  studentExercises: {
                    where: { studentId }
                  },
                  modifiers: {
                    where: { studentId }
                  }
                }
              },

              participationGrades: {
                    where: { studentId }
              },
              attendanceMeetings: {
                where: { kind: 'CLASS' },
                include: {
                  records: { where: { studentId } }
                }
              }
            }
          }
        }
      }
    }
  })

  if (!student) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const classes = student.enrollments.map(en => {
    const offering = en.offering
    const attendanceStatuses = offering.attendanceMeetings
      .flatMap(meeting => meeting.records.map(record => record.status))
    const absentUnexcused = attendanceStatuses.filter(status => status === 'ABSENT_UNEXCUSED').length
    const lateUnexcused = attendanceStatuses.filter(status => status === 'LATE_UNEXCUSED').length
    const effectiveUnexcusedAbsences = absentUnexcused + Math.floor(lateUnexcused / 3)

    return {
      id: offering.class.id,
      name: offering.class.name,
      course_num: offering.class.course_num,
      semester: offering.semester,

      gradingType: offering.gradingType,
      gradingCapsEnabled: offering.gradingCapsEnabled,
      gradesInProgress: offering.gradesInProgress,
      gradesInProgressMessage: offering.gradesInProgressMessage,
      weights: offering.weights,
      participation: offering.participationGrades[0] ?? null,
      attendanceSummary: {
        absentUnexcused,
        lateUnexcused,
        effectiveUnexcusedAbsences,
        participationCap:
          effectiveUnexcusedAbsences >= 3 ? 0 :
          effectiveUnexcusedAbsences === 2 ? 79 :
          effectiveUnexcusedAbsences === 1 ? 89 : 100,
      },
      classModifiers: en.classModifiers,

      exercises: offering.exercises.map(ex => ({
        id: ex.id,
        name: ex.name,
        maxScore: ex.maxScore,
        score: ex.grades[0]?.score ?? ex.maxScore,
        comment: ex.grades[0]?.comment ?? null,
        completed: ex.studentExercises[0]?.completed ?? false,
        graded: assignment__ISgraded({ grades: ex.grades, modifiers: ex.modifiers }),
        modifiers: ex.modifiers
      })),

      projects: offering.projects.map(p => ({
        id: p.id,
        name: p.name,
        completed: p.studentProjects[0]?.completed ?? false,
        graded: assignment__ISgraded({
          explicitlyGraded: p.studentProjects[0]?.graded,
          grades: p.grades,
          modifiers: p.modifiers,
        }),
        grades: p.grades,
        modifiers: p.modifiers,
        comments: p.grades
          .filter(g => g.comment)
          .map(g => g.comment)
      }))
    }
  })

  return NextResponse.json({
    id: student.id,
    first_name: student.first_name,
    last_name: student.last_name,
    classes
  })
}
