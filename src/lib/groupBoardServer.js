import 'server-only'
import fs from 'node:fs/promises'
import matter from 'gray-matter'
import { prisma } from '@/lib/prisma'
import { get__CONTENTpath } from '@/lib/contentPath'
import { Input__ERROR } from './apiValidationCore.mjs'
import { groupBoard__AVAILABLE, groupBoard__REVISION, groupBoard__SEED, groupBoard__VALIDATE } from './groupBoardCore.mjs'

const UNAVAILABLE_MESSAGE = 'The project board cannot be saved or loaded right now. Please try again shortly.'
const CONFLICT_MESSAGE = 'This board changed in another window. Reload it before saving your changes.'

function yes__FLAG(value)
{
    return value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'yes')
}

async function read__SOURCE(file_path)
{
    try
    {
        return await fs.readFile(file_path, 'utf8')
    }
    catch(error)
    {
        if(error.code === 'ENOENT' || error.code === 'ENOTDIR') return null
        throw error
    }
}

// The opt-in check also protects the standalone iframe route.
export async function load__GROUPboardDefinition(classCode, semester)
{
    const source_path = get__CONTENTpath(classCode, semester, 'groups.md')
    if(!source_path) throw new Input__ERROR('Project board not found.', 404)
    const source = await read__SOURCE(source_path)
    if(source === null) throw new Input__ERROR('Project board not found.', 404)
    const { data, content } = matter(source)
    if(!groupBoard__AVAILABLE(data)) throw new Input__ERROR('Project board not found.', 404)

    const directory = get__CONTENTpath(classCode, semester)
    const entries = await fs.readdir(directory, { withFileTypes: true })
    const filenames = entries.filter(entry => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'groups.md').map(entry => entry.name).sort()
    const metadata = []
    for(const filename of filenames)
    {
        const file_path = get__CONTENTpath(classCode, semester, filename)
        if(!file_path) continue
        const project_source = await read__SOURCE(file_path)
        if(project_source === null) continue
        const project_data = matter(project_source).data
        const type = String(project_data.type || '').trim().toLowerCase()
        if(!yes__FLAG(project_data.visible) || !['project', 'projects'].includes(type)) continue
        metadata.push({ slug: filename.slice(0, -3), title: project_data.title, titleSHORT: project_data.titleSHORT })
    }
    return groupBoard__SEED(content, metadata)
}

function board__DATABASE()
{
    if(!prisma.groupBoard) throw new Input__ERROR(UNAVAILABLE_MESSAGE, 503)
    return prisma.groupBoard
}

function database__ERROR(error)
{
    if(error instanceof Input__ERROR) return error
    console.error('Group board storage is unavailable:', error?.code || error?.name || 'Unknown error')
    return new Input__ERROR(UNAVAILABLE_MESSAGE, 503)
}

async function read__STOREDboard(classCode, semester, seed)
{
    try
    {
        const record = await board__DATABASE().findUnique({ where: { classCode_semester: { classCode, semester } } })
        if(!record) return { board: seed, revision: 0 }
        try
        {
            return {
                board: groupBoard__VALIDATE(JSON.parse(record.stateJson)),
                revision: groupBoard__REVISION(record.revision),
            }
        }
        catch
        {
            throw new Input__ERROR('The saved project board could not be read. Please contact the teacher.', 503)
        }
    }
    catch(error)
    {
        throw database__ERROR(error)
    }
}

export async function load__GROUPboard(classCode, semester)
{
    const seed = await load__GROUPboardDefinition(classCode, semester)
    return read__STOREDboard(classCode, semester, seed)
}

export async function save__GROUPboard(classCode, semester, payload)
{
    const revision = groupBoard__REVISION(payload?.revision)
    const current = await load__GROUPboard(classCode, semester)
    if(current.revision !== revision) throw new Input__ERROR(CONFLICT_MESSAGE, 409)
    const board = groupBoard__VALIDATE(payload.board, current.board)
    const stateJson = JSON.stringify(board)

    try
    {
        if(revision === 0)
        {
            // The unique key resolves simultaneous first-save races without replacing a winner.
            await board__DATABASE().create({ data: { classCode, semester, stateJson, revision: 1 } })
        }
        else
        {
            // One conditional SQL update is atomic: a stale writer can never overwrite a newer save.
            const updated = await board__DATABASE().updateMany({
                where: { classCode, semester, revision },
                data: { stateJson, revision: { increment: 1 } },
            })
            if(updated.count !== 1) throw new Input__ERROR(CONFLICT_MESSAGE, 409)
        }
        return { board, revision: revision + 1 }
    }
    catch(error)
    {
        if(error?.code === 'P2002') throw new Input__ERROR(CONFLICT_MESSAGE, 409)
        throw database__ERROR(error)
    }
}
