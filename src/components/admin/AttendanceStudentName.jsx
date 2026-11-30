'use client'

import { useEffect, useRef, useState } from 'react'

export default function AttendanceStudentName({ student })
{
    const container_ref = useRef(null)
    const measure_ref = useRef(null)
    const [first_only, set__FIRSTonly] = useState(false)
    const full_name = `${student.first_name} ${student.last_name}`

    useEffect(() =>
    {
        const observer = new ResizeObserver(() =>
        {
            set__FIRSTonly(measure_ref.current.getBoundingClientRect().width > container_ref.current.clientWidth)
        })
        observer.observe(container_ref.current)
        observer.observe(measure_ref.current)
        return () => observer.disconnect()
    }, [full_name])

    return <span ref = {container_ref} className = "attendance-student-name" title = {full_name}>
        <span ref = {measure_ref} className = "attendance-name-measure" aria-hidden = "true">{full_name}</span>
        <span aria-hidden = "true">{first_only ? student.first_name : full_name}</span>
        <span className = "sr-only">{full_name}</span>
    </span>
}
