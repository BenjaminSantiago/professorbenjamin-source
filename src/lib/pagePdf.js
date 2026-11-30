import PDFDocument from 'pdfkit'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'

const PAGE = { size: 'LETTER', margin: 54 }

function text__CONTENT(node)
{
    if(!node) return ''
    if(node.type === 'text' || node.type === 'inlineCode') return node.value || ''
    if(node.type === 'break') return '\n'
    if(node.type === 'image') return `${node.alt || 'Image'}${node.url ? ` (${node.url})` : ''}`
    if(node.type === 'link') return `${(node.children || []).map(text__CONTENT).join('')} (${node.url})`
    return (node.children || []).map(text__CONTENT).join('')
}

function is__DIRECTIVEtext(value)
{
    return /^\[(?:canvas|fold-canvas|theme-svg):/i.test(String(value || '').trim())
}

function ensure__SPACE(doc, height)
{
    const bottom = doc.page.height - doc.page.margins.bottom - 28
    if(doc.y + height > bottom) doc.addPage(PAGE)
}

function render__TABLE(doc, node, palette)
{
    const rows = node.children || []
    if(rows.length === 0) return
    const columns = Math.max(...rows.map(row => row.children?.length || 0), 1)
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right
    const cell_width = width / columns

    for(let row_index = 0; row_index < rows.length; row_index += 1)
    {
        const cells = rows[row_index].children || []
        const values = cells.map(cell => text__CONTENT(cell).trim())
        const heights = values.map(value => doc.heightOfString(value || ' ', { width: cell_width - 14 }))
        const row_height = Math.max(30, ...heights.map(height => height + 14))
        ensure__SPACE(doc, row_height)
        const y = doc.y

        cells.forEach((cell, index) =>
        {
            const x = doc.page.margins.left + (index * cell_width)
            doc.save()
                .rect(x, y, cell_width, row_height)
                .fillAndStroke(row_index === 0 ? palette.color1 : palette.background, palette.color2)
                .fillColor(row_index === 0 ? palette.background : palette.foreground)
                .font(row_index === 0 ? 'Helvetica-Bold' : 'Helvetica')
                .fontSize(9)
                .text(values[index] || ' ', x + 7, y + 7, { width: cell_width - 14, height: row_height - 14 })
                .restore()
        })
        doc.y = y + row_height
    }
    doc.moveDown(0.8)
}

function render__LIST(doc, node, palette, depth = 0)
{
    const start = Number(node.start) || 1
    ;(node.children || []).forEach((item, index) =>
    {
        const first = item.children?.[0]
        const marker = node.ordered ? `${start + index}.` : depth > 0 ? '↳' : '•'
        const text = first?.type === 'paragraph' ? text__CONTENT(first).trim() : text__CONTENT(item).trim()
        ensure__SPACE(doc, 24)
        const x = doc.page.margins.left + (depth * 18)
        const y = doc.y
        doc.fillColor(palette.foreground).font('Helvetica').fontSize(10.5)
            .text(marker, x, y, { width: 22, lineBreak: false })
            .text(text, x + 26, y, { width: doc.page.width - doc.page.margins.right - x - 26, paragraphGap: 5 })
        ;(item.children || []).filter(child => child.type === 'list').forEach(child => render__LIST(doc, child, palette, depth + 1))
    })
    doc.moveDown(0.6)
}

function render__NODE(doc, node, palette)
{
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right
    if(node.type === 'heading')
    {
        const sizes = { 1: 23, 2: 18, 3: 14, 4: 12, 5: 11, 6: 10 }
        const size = sizes[node.depth] || 10
        ensure__SPACE(doc, size * 2.2)
        doc.moveDown(node.depth === 1 ? 0.7 : 1)
        doc.fillColor(node.depth <= 2 ? palette.color1 : palette.foreground)
            .font('Helvetica-Bold').fontSize(size)
            .text(text__CONTENT(node), { width, paragraphGap: Math.max(7, size * 0.55) })
        return
    }
    if(node.type === 'paragraph')
    {
        const value = text__CONTENT(node).trim()
        if(!value || is__DIRECTIVEtext(value)) return
        doc.fillColor(palette.foreground).font('Helvetica').fontSize(10.5)
            .text(value, { width: Math.min(width, 470), lineGap: 2.5, paragraphGap: 11 })
        return
    }
    if(node.type === 'list') return render__LIST(doc, node, palette)
    if(node.type === 'table') return render__TABLE(doc, node, palette)
    if(node.type === 'code')
    {
        const padding = 12
        const height = doc.heightOfString(node.value || '', { width: width - (padding * 2) }) + (padding * 2)
        ensure__SPACE(doc, Math.min(height, 500))
        const y = doc.y
        doc.save().rect(doc.page.margins.left, y, width, height).fillAndStroke(palette.background, palette.color2).restore()
        doc.fillColor(palette.foreground).font('Courier').fontSize(8.5)
            .text(node.value || '', doc.page.margins.left + padding, y + padding, { width: width - (padding * 2) })
        doc.y = y + height + 12
        return
    }
    if(node.type === 'blockquote')
    {
        const value = text__CONTENT(node).trim()
        ensure__SPACE(doc, 42)
        const x = doc.page.margins.left
        const y = doc.y
        const block_height = Math.max(28, doc.heightOfString(value, { width: width - 24 }) + 14)
        doc.save().rect(x, y, 5, block_height).fill(palette.color2).restore()
        doc.fillColor(palette.foreground).font('Helvetica-Oblique').fontSize(10.5)
            .text(value, x + 16, y + 7, { width: width - 24, paragraphGap: 12 })
        doc.y = y + block_height + 10
        return
    }
    if(node.type === 'thematicBreak')
    {
        ensure__SPACE(doc, 24)
        doc.moveDown(0.5).strokeColor(palette.color2)
            .moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke()
            .moveDown(0.8)
    }
}

export async function render__PAGEpdf({ title, subtitle, markdown, palette })
{
    const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown)
    const doc = new PDFDocument({ autoFirstPage: false, bufferPages: true, info: { Title: title, Author: 'Professor Benjamin' } })
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    const completed = new Promise((resolve, reject) =>
    {
        doc.on('end', () => resolve(Buffer.concat(chunks)))
        doc.on('error', reject)
    })

    doc.on('pageAdded', () =>
    {
        doc.save().rect(0, 0, doc.page.width, doc.page.height).fill(palette.background).restore()
        doc.save().rect(0, 0, doc.page.width, 18).fill(palette.color2).restore()
        doc.fillColor(palette.foreground)
    })
    doc.addPage(PAGE)
    doc.fillColor(palette.color1).font('Helvetica-Bold').fontSize(26).text(title, { width: 500 })
    if(subtitle) doc.moveDown(0.35).fillColor(palette.foreground).font('Helvetica').fontSize(10).text(subtitle.toUpperCase())
    doc.moveDown(1)
    tree.children.forEach(node => render__NODE(doc, node, palette))

    const range = doc.bufferedPageRange()
    for(let index = 0; index < range.count; index += 1)
    {
        doc.switchToPage(index)
        const bottom_margin = doc.page.margins.bottom
        doc.page.margins.bottom = 0
        doc.fillColor(palette.foreground).font('Helvetica').fontSize(8)
            .text(`${index + 1} / ${range.count}`, 54, doc.page.height - 38, { width: doc.page.width - 108, align: 'right', lineBreak: false })
        doc.page.margins.bottom = bottom_margin
    }
    doc.end()
    return completed
}
