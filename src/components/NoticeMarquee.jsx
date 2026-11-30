'use client'

import { useEffect, useRef, useState } from 'react'
import { marquee__LAYOUT } from '@/lib/marqueeLayout.mjs'

export default function NoticeMarquee({ children, className, label, heightProperty })
{
    const noticeRef = useRef(null)
    const measureRef = useRef(null)
    const [layout, setLayout] = useState({ repeats: 2, duration: 20, ready: false })

    useEffect(() =>
    {
        const notice = noticeRef.current
        const measure = measureRef.current
        let active = true

        function updateLayout()
        {
            if(!active) return
            const bounds = notice.getBoundingClientRect()
            const next = marquee__LAYOUT(bounds.width, measure.getBoundingClientRect().width)
            document.documentElement.style.setProperty(heightProperty, `${Math.ceil(bounds.height)}px`)
            setLayout(current =>
                current.ready && current.repeats === next.repeats && Math.abs(current.duration - next.duration) < 0.01
                    ? current
                    : { ...next, ready: true }
            )
        }

        updateLayout()
        const observer = new ResizeObserver(updateLayout)
        observer.observe(notice)
        observer.observe(measure)
        document.fonts?.ready.then(updateLayout)

        return () =>
        {
            active = false
            observer.disconnect()
            document.documentElement.style.removeProperty(heightProperty)
        }
    }, [heightProperty])

    const copies = Array.from({ length: layout.repeats }, (_, index) => (
        <div className="notice-marquee-message" key={index}>{children}</div>
    ))

    return (
        <aside
            className={`notice-marquee ${className}${layout.ready ? ' notice-marquee-ready' : ''}`}
            ref={noticeRef}
            role="status"
            aria-label={label}
        >
            <div className="sr-only">{children}</div>
            <div className="notice-marquee-message notice-marquee-measure" ref={measureRef} aria-hidden="true">{children}</div>
            <div className="notice-marquee-track" aria-hidden="true" style={{ '--marquee-duration': `${layout.duration}s` }}>
                <div className="notice-marquee-group">{copies}</div>
                <div className="notice-marquee-group">{copies}</div>
            </div>
        </aside>
    )
}
