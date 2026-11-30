'use client'

import { usePathname } from 'next/navigation'
import NoticeMarquee from './NoticeMarquee'

export default function Site__NOTICE({ html, signedIn = false })
{
    const pathname = usePathname()
    const visible = !!html && (!signedIn || pathname === '/grade_viewer')

    if(!visible) return null

    return (
        <NoticeMarquee
            className="site-notice"
            label="Site announcement"
            heightProperty="--site-notice-height"
        >
            <div className="notice-marquee-html" dangerouslySetInnerHTML={{ __html: html }} />
        </NoticeMarquee>
    )
}
