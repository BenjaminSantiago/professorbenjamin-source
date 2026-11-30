import fs from 'fs/promises'
import matter from 'gray-matter'
import { notFound } from 'next/navigation'
import { get__CONTENTpath } from '@/lib/contentPath'
import { require__ADMINsession } from '@/lib/authServer'
import { render__PAGEpdf } from '@/lib/pagePdf'

export const dynamic = 'force-dynamic'

function yes__FLAG(value)
{
    return value === true || String(value || '').trim().toLowerCase() === 'yes'
}

function color__VALUE(value, fallback)
{
    return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback
}

export async function GET(request, { params })
{
    const { classCode, semester, slug } = await params
    const file_path = get__CONTENTpath(classCode, semester, `${slug}.md`)
    if(!file_path) notFound()
    const source = await fs.readFile(file_path, 'utf8').catch(() => null)
    if(!source) notFound()
    const { data, content } = matter(source)
    if(!yes__FLAG(data.downloadPDF ?? data.downloadPdf ?? data.pdfDownload)) notFound()
    if(!yes__FLAG(data.visible) && !(await require__ADMINsession())) notFound()

    const query = new URL(request.url).searchParams
    const palette = {
        background: color__VALUE(query.get('bg'), '#ffffff'),
        foreground: color__VALUE(query.get('fg'), '#000000'),
        color1    : color__VALUE(query.get('c1'), '#05149e'),
        color2    : color__VALUE(query.get('c2'), '#e3008c'),
        color3    : color__VALUE(query.get('c3'), '#df8f00'),
    }
    const title = String(data.title || slug).slice(0, 200)
    const semester_label = String(semester).replace(/^([A-Z]+)(\d{4})$/i, '$1 $2')
    const pdf = await render__PAGEpdf({ title, subtitle: `${semester_label} / ${classCode}`, markdown: content, palette })
    const filename = `${classCode}-${semester}-${slug}`.replace(/[^a-z0-9-]+/gi, '-').toLowerCase()

    return new Response(pdf, { headers: {
        'Cache-Control'         : 'private, no-store',
        'Content-Disposition'   : `attachment; filename="${filename}.pdf"`,
        'Content-Length'        : String(pdf.length),
        'Content-Type'          : 'application/pdf',
        'X-Content-Type-Options': 'nosniff',
    } })
}
