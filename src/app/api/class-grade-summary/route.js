import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import { NextResponse } from 'next/server'
import {
  assignment__ISgraded,
  class__GRADEsummary,
  exercise__SCORE,
  project__SCORE,
} from '@/lib/grading.mjs'

export const dynamic = 'force-dynamic'

function projectScore(project, studentId)
{
  const grades = project.grades.filter(g => g.studentId === studentId)
  const modifiers = project.modifiers.filter(m => m.studentId === studentId)
  const studentProject = project.studentProjects.find(sp => sp.studentId === studentId)
  const graded = assignment__ISgraded({
    explicitlyGraded: studentProject?.graded,
    grades,
    modifiers,
  })

  if (!graded) return null

  return project__SCORE(grades, modifiers)
}

function projectIsGraded(project, studentId)
{
  const grades = project.grades.filter(g => g.studentId === studentId)
  const modifiers = project.modifiers.filter(m => m.studentId === studentId)
  const studentProject = project.studentProjects.find(sp => sp.studentId === studentId)

  return assignment__ISgraded({
    explicitlyGraded: studentProject?.graded,
    grades,
    modifiers,
  })
}

function exerciseScore(exercise, studentId)
{
  const grade = exercise.grades.find(g => g.studentId === studentId)
  const modifiers = exercise.modifiers.filter(m => m.studentId === studentId)
  return exercise__SCORE(grade, exercise.maxScore, modifiers)
}

function exerciseIsGraded(exercise, studentId)
{
  const grade = exercise.grades.find(g => g.studentId === studentId)
  const modifiers = exercise.modifiers.filter(m => m.studentId === studentId)

  return assignment__ISgraded({ grades: grade ? [grade] : [], modifiers })
}

function completedAssignments(offering, studentId)
{
  return [
    ...offering.projects.map(project => ({
      completed: project.studentProjects.find(sp => sp.studentId === studentId)?.completed ?? false,
      graded: projectIsGraded(project, studentId),
    })),
    ...offering.exercises.map(exercise => ({
      completed: exercise.studentExercises.find(se => se.studentId === studentId)?.completed ?? false,
      graded: exerciseIsGraded(exercise, studentId),
    })),
  ]

}

export async function GET()
{
  const unauthorized = await admin__APIguard()
  if(unauthorized) return unauthorized
  const offerings = await prisma.classOffering.findMany({
    include: {
      class: true,
      semester: true,
      weights: true,
      enrollments: {
        where: { student: { isTestStudent: false } },
        include: {
          student: true,
          classModifiers: true,
        },
      },
      participationGrades: true,
      attendanceMeetings: {
        where: { kind: 'CLASS' },
        include: { records: true },
      },
      projects: {
        include: {
          grades: { include: { rubricItem: true } },
          modifiers: true,
          studentProjects: true,
        },
      },
      exercises: {
        include: {
          grades: true,
          modifiers: true,
          studentExercises: true,
        },
      },
    },
  })

  const summaries = offerings.map(offering => {
    const students = offering.enrollments.map(enrollment => {
      const studentId = enrollment.studentId
      const hasUngradedAssignments =
        offering.projects.some(project => !projectIsGraded(project, studentId)) ||
        offering.exercises.some(exercise => !exerciseIsGraded(exercise, studentId))
      const projectScores = offering.projects
        .map(project => projectScore(project, studentId))
        .filter(score => score !== null)
      const exerciseScores = offering.exercises
        .filter(exercise => !offering.gradesInProgress || exerciseIsGraded(exercise, studentId))
        .map(exercise => exerciseScore(exercise, studentId))
      const attendanceStatuses = offering.attendanceMeetings
        .flatMap(meeting => meeting.records)
        .filter(record => record.studentId === studentId)
        .map(record => record.status)
      const participationScore = offering.participationGrades.find(pg => pg.studentId === studentId)?.score ?? 0
      const summary = class__GRADEsummary({
        gradingType        : offering.gradingType,
        gradingCapsEnabled : offering.gradingCapsEnabled,
        gradesInProgress   : offering.gradesInProgress,
        weights            : offering.weights,
        projectScores,
        exerciseScores,
        participationScore,
        attendanceStatuses,
        classModifiers     : enrollment.classModifiers,
        completedAssignments: completedAssignments(offering, studentId),
      })

      return {
        id: enrollment.student.id,
        first_name: enrollment.student.first_name,
        last_name: enrollment.student.last_name,
        grade: hasUngradedAssignments && !offering.gradesInProgress ? null : summary.grade,
        letter: hasUngradedAssignments && !offering.gradesInProgress ? null : summary.letter,
      }
    })

    return {
      id: offering.id,
      classId: offering.classId,
      semesterId: offering.semesterId,
      completed: offering.completed,
      class: offering.class,
      semester: offering.semester,
      students,
    }
  })

  return NextResponse.json(summaries)
}
