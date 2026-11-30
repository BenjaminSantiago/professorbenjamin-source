'use client'

import { useEffect, useState } from 'react'

export default function BackToTop__ROW()
{
    const [visible, set__VISIBLE] = useState(false)

    useEffect(() =>
    {
        function toggle__VISIBILITY()
        {
            set__VISIBLE(window.scrollY > 400)
        }

        window.addEventListener('scroll', toggle__VISIBILITY, { passive: true })
        toggle__VISIBILITY()

        return () => window.removeEventListener('scroll', toggle__VISIBILITY)
    }, [])

    if(!visible) return null

    return (
        <div className = "content-toc-back-row">
            <button
                type = "button"
                onClick = {() => window.scrollTo({
                    top     : 0,
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                })}
                aria-label = "Back to top"
            >
                &uarr; Top
            </button>
        </div>
    )
}
