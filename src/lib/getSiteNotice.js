import fs from 'fs/promises'
import path from 'path'
import matter from 'gray-matter'
import { markdownToHtml } from '@/lib/markdownToHtml'

function is__ACTIVEflag(value)
{
    if(value === true) return true
    return String(value || '').trim().toLowerCase() === 'yes'
}

function parse__OPTIONALdate(value, end_of_day = false)
{
    if(!value) return null
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
        ? `${value}T${end_of_day ? '23:59:59.999' : '00:00:00.000'}`
        : value
    const date = new Date(normalized)
    return Number.isNaN(date.getTime()) ? null : date
}

export async function get__SITEnotice()
{
    const file_path = path.join(process.cwd(), 'content', 'general', '_site_notice.md')
    const raw = await fs.readFile(file_path, 'utf-8').catch(() => null)

    if(!raw) return null

    const { data, content } = matter(raw)

    if(!is__ACTIVEflag(data.active)) return null

    const now = new Date()
    const starts = parse__OPTIONALdate(data.starts)
    const ends = parse__OPTIONALdate(data.ends, true)

    if(starts && now < starts) return null
    if(ends && now > ends) return null

    return {
        html: await markdownToHtml(content.trim()),
    }
}
import 'server-only'
