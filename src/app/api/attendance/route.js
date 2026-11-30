import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { admin__APIguard } from '@/lib/authServer'
import { attendance__REGENERATIONplan } from '@/lib/attendanceSchedule.mjs'
import {
    date__VALUE,
    enum__VALUE,
    Input__ERROR,
    input__RESPONSE,
    integer__COUNT,
    integer__ID,
    optional__STRING,
    read__JSON,
} from '@/lib/apiValidation'

const ATTENDANCE_CODES = new Set([
    'UNRECORDED',
    'PRESENT',
    'ABSENT_EXCUSED',
    'ABSENT_UNEXCUSED',
    'LATE_EXCUSED',
    'LATE_UNEXCUSED',
    'BOUNCED_EXCUSED',
    'BOUNCED_UNEXCUSED',
])

const EXCEPTION_KINDS = new Set(['CLASS', 'CANCELLED', 'HOLIDAY'])

function date__KEY(date)
{
    return date.toISOString().slice(0, 10)
}

async function load__ATTENDANCE(offering_id)
{
    return prisma.classOffering.findUnique({
        where: { id: offering_id },
        include: {
            class   : true,
            semester: true,
            enrollments: {
                where: { student: { isTestStudent: false } },
                include: {
                    student: true,
                    _count: { select: { classModifiers: true } },
                },
            },
            attendanceMeetings: {
                orderBy: { date: 'asc' },
                include: { records: { where: { student: { isTestStudent: false } } } },
            },
        },
    })
}

export async function GET(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    const { searchParams } = new URL(request.url)
    const offering_id = Number(searchParams.get('offeringId'))

    if(!Number.isInteger(offering_id) || offering_id <= 0)
    {
        return NextResponse.json({ error: 'Invalid offering' }, { status: 400 })
    }

    const attendance = await load__ATTENDANCE(offering_id)

    if(!attendance)
    {
        return NextResponse.json({ error: 'Offering not found' }, { status: 404 })
    }

    attendance.enrollments.sort((left, right) =>
        left.student.last_name.localeCompare(right.student.last_name) ||
        left.student.first_name.localeCompare(right.student.first_name)
    )

    return NextResponse.json(attendance)
}

async function setup__MEETINGS(body)
{
    const offering_id = integer__ID(body.offeringId, 'Class offering')
    const start_date = date__VALUE(body.startDate, 'Start date')
    const end_date = date__VALUE(body.endDate, 'End date')
    if(!Array.isArray(body.meetingDays)) throw new Input__ERROR('Meeting days must be a list.')
    const meeting_days = Array.from(new Set(
        body.meetingDays.map(day => integer__COUNT(day, 'Meeting day', { maximum: 6 }))
    )).sort()

    if(start_date > end_date) throw new Input__ERROR('Start date must be on or before end date.')
    if(meeting_days.length === 0) throw new Input__ERROR('At least one meeting day is required.')

    const meeting_dates = []
    const cursor = new Date(start_date)

    while(cursor <= end_date)
    {
        if(meeting_days.includes(cursor.getUTCDay()))
        {
            meeting_dates.push(new Date(cursor))
        }

        cursor.setUTCDate(cursor.getUTCDate() + 1)
    }

    let meetings_added = 0
    let meetings_removed = 0
    let meetings_preserved = 0

    await prisma.$transaction(async transaction =>
    {
        const existing_meetings = await transaction.attendanceMeeting.findMany({
            where : { offeringId: offering_id },
            include: { records: { select: { id: true } } },
        })
        const regeneration = attendance__REGENERATIONplan(existing_meetings, meeting_dates)

        meetings_added = regeneration.added_dates.length
        meetings_removed = regeneration.removable_ids.length
        meetings_preserved = regeneration.preserved_ids.length

        await transaction.classOffering.update({
            where: { id: offering_id },
            data: {
                attendanceStartDate  : start_date,
                attendanceEndDate    : end_date,
                attendanceMeetingDays: JSON.stringify(meeting_days),
            },
        })

        if(body.regenerate === true && regeneration.removable_ids.length > 0)
        {
            await transaction.attendanceMeeting.deleteMany({
                where: { id: { in: regeneration.removable_ids } },
            })
        }

        for(const meeting_date of meeting_dates)
        {
            await transaction.attendanceMeeting.upsert({
                where: {
                    offeringId_date: {
                        offeringId: offering_id,
                        date      : meeting_date,
                    },
                },
                update: {},
                create: {
                    offeringId: offering_id,
                    date      : meeting_date,
                },
            })
        }
    })

    return NextResponse.json({
        ok               : true,
        meetingsAdded    : meetings_added,
        meetingsRemoved  : body.regenerate === true ? meetings_removed : 0,
        meetingsPreserved: body.regenerate === true ? meetings_preserved : 0,
        dates            : meeting_dates.map(date__KEY),
    })
}

async function save__EXCEPTION(body)
{
    const offering_id = integer__ID(body.offeringId, 'Class offering')
    const date = date__VALUE(body.date, 'Exception date')
    const kind = enum__VALUE(String(body.kind || '').toUpperCase(), 'Exception kind', [...EXCEPTION_KINDS])
    const note = optional__STRING(body.note, 'Note', 2000)

    const meeting = await prisma.attendanceMeeting.upsert({
        where: {
            offeringId_date: { offeringId: offering_id, date },
        },
        update: { kind, note },
        create: { offeringId: offering_id, date, kind, note },
    })

    return NextResponse.json(meeting)
}

async function save__RECORD(body)
{
    const meeting_id = integer__ID(body.meetingId, 'Attendance meeting')
    const student_id = integer__ID(body.studentId, 'Student')
    const status = enum__VALUE(String(body.status || '').toUpperCase(), 'Attendance status', [...ATTENDANCE_CODES])

    const meeting = await prisma.attendanceMeeting.findUnique({
        where: { id: meeting_id },
        select: { offeringId: true, kind: true },
    })

    if(!meeting || meeting.kind !== 'CLASS')
    {
        throw new Input__ERROR('Attendance can only be recorded for a class meeting.')
    }

    const enrollment = await prisma.join__STUDENTandOFFERING.findUnique({
        where: {
            studentId_offeringId: {
                studentId : student_id,
                offeringId: meeting.offeringId,
            },
        },
        select: { id: true, student: { select: { isTestStudent: true } } },
    })

    if(!enrollment)
    {
        throw new Input__ERROR('Student is not enrolled.')
    }

    if(enrollment.student.isTestStudent)
    {
        throw new Input__ERROR('Test students are excluded from attendance.')
    }

    const record = await prisma.attendanceRecord.upsert({
        where: {
            meetingId_studentId: {
                meetingId: meeting_id,
                studentId: student_id,
            },
        },
        update: { status },
        create: {
            meetingId: meeting_id,
            studentId: student_id,
            status,
        },
    })

    return NextResponse.json(record)
}

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try
    {
        const body = await read__JSON(request)
        const action = enum__VALUE(body.action, 'Attendance action', ['setup', 'exception', 'record'])
        await assert__OFFERINGeditable(prisma, action === 'record' ? { meetingId: body.meetingId } : { offeringId: body.offeringId })

        if(action === 'setup') return await setup__MEETINGS(body)
        if(action === 'exception') return await save__EXCEPTION(body)
        return await save__RECORD(body)
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Failed to save attendance.')
    }
}
