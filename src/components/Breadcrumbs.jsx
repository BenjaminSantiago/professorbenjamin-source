import React from 'react'
import Link from 'next/link'

export default function Breadcrumbs({ items = [], sticky = false })
{
    return (
        <div id = "breadcrumbs" className = {`breadcrumb-strip breadcrumb-wrap${sticky ? ' breadcrumb-sticky' : ''}`}>
            <nav aria-label = "Breadcrumb" className = "breadcrumb-nav">
                {items.map((item, index) => (
                    <React.Fragment key = {`${item.label}-${index}`}>
                        {index > 0 && <span aria-hidden = "true">→</span>}
                        {item.href
                            ? <Link href = {item.href}>{item.label}</Link>
                            : <span aria-current = {index === items.length - 1 ? 'page' : undefined}>{item.label}</span>
                        }
                    </React.Fragment>
                ))}
            </nav>
        </div>
    )
}
