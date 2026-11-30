'use client'

export default function PagePdfButton({ href })
{
    function download__PDF()
    {
        const styles = getComputedStyle(document.documentElement)
        const url = new URL(href, window.location.origin)
        const values = {
            bg: styles.getPropertyValue('--bg').trim(),
            fg: styles.getPropertyValue('--fg').trim(),
            c1: styles.getPropertyValue('--color__01').trim(),
            c2: styles.getPropertyValue('--color__02').trim(),
            c3: styles.getPropertyValue('--color__03').trim(),
        }
        Object.entries(values).forEach(([key, value]) => url.searchParams.set(key, value))
        window.location.assign(url.toString())
    }

    return <button type = "button" className = "page-pdf-button" onClick = {download__PDF}>Download PDF</button>
}
