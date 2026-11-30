'use client'

import { useEffect, useRef } from 'react'
import Breadcrumbs from '@/components/Breadcrumbs'
import PagePdfButton from '@/components/PagePdfButton'

export default function Content__PAGEheader({ title, breadcrumbs, pdfHref })
{
    const header_ref = useRef(null)

    useEffect(() =>
    {
        const breadcrumb_bar = header_ref.current
        const frame = breadcrumb_bar?.closest('.content-page-frame')
        if(!breadcrumb_bar || !frame) return

        function update__BREADCRUMBheight()
        {
            frame.style.setProperty(
                '--content-page-breadcrumb-height',
                `${Math.ceil(breadcrumb_bar.getBoundingClientRect().height)}px`
            )
        }

        update__BREADCRUMBheight()
        const observer = new ResizeObserver(update__BREADCRUMBheight)
        observer.observe(breadcrumb_bar)
        window.addEventListener('resize', update__BREADCRUMBheight)

        return () =>
        {
            observer.disconnect()
            window.removeEventListener('resize', update__BREADCRUMBheight)
            frame.style.removeProperty('--content-page-breadcrumb-height')
        }
    }, [])

    return (
        <>
            <div ref = {header_ref} className = "content-page-breadcrumb-sticky">
                <Breadcrumbs items = {breadcrumbs} />
            </div>
            <div className = "content-page-title-row">
                <h1 className = "content-page-title">{title}</h1>
                {pdfHref && <PagePdfButton href = {pdfHref} />}
            </div>
        </>
    )
}
