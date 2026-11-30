import { Input__ERROR } from './apiValidationCore.mjs'

const BOARD_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/
const LIMITS = { students: 200, projects: 100, assignments: 2000 }

function yes__FLAG(value)
{
    return value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'yes')
}

export function groupBoard__AVAILABLE(metadata)
{
    return yes__FLAG(metadata?.visible) && yes__FLAG(metadata?.groupBoard)
}

function board__STRING(value, label, maximum, optional = false)
{
    if(typeof value !== 'string') throw new Input__ERROR(`${label} must be text.`)
    const normalized = value.trim()
    if((!optional && !normalized) || normalized.length > maximum)
    {
        throw new Input__ERROR(`${label} must contain ${optional ? '0' : '1'}–${maximum} characters.`)
    }
    return normalized
}

function board__ID(value)
{
    if(typeof value !== 'string' || !BOARD_ID.test(value)) throw new Input__ERROR('Invalid board identifier.')
    return value
}

function board__ARRAY(value, key)
{
    if(!Array.isArray(value) || value.length > LIMITS[key])
    {
        throw new Input__ERROR(`The board supports up to ${LIMITS[key]} ${key}.`)
    }
    return value
}

function board__OBJECT(value)
{
    if(!value || typeof value !== 'object' || Array.isArray(value))
    {
        throw new Input__ERROR('Invalid board data.')
    }
    return value
}

function board__WEIGHT(value, label, half_steps = false)
{
    if(typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10 || (half_steps && !Number.isInteger(value * 2)))
    {
        throw new Input__ERROR(`${label} must be between 0 and 10${half_steps ? ' in increments of 0.5' : ''}.`)
    }
    return value
}

function board__DATE(value)
{
    if(value === '') return ''
    if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    {
        throw new Input__ERROR('Delivery date must use YYYY-MM-DD or be empty.')
    }
    const date = new Date(`${value}T12:00:00.000Z`)
    if(Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    {
        throw new Input__ERROR('Delivery date is invalid.')
    }
    return value
}

function unique__IDS(items, label)
{
    const ids = new Set(items.map(item => item.id))
    if(ids.size !== items.length) throw new Input__ERROR(`Duplicate ${label} identifiers are not allowed.`)
    return ids
}

export function groupBoard__REVISION(value)
{
    if(!Number.isSafeInteger(value) || value < 0 || value >= Number.MAX_SAFE_INTEGER)
    {
        throw new Input__ERROR('Board revision is invalid. Reload the board and try again.')
    }
    return value
}

// Reconstruct the response so extraneous fields can never expose private data.
export function groupBoard__VALIDATE(value, current_board = null)
{
    board__OBJECT(value)
    let students = board__ARRAY(value.students, 'students').map(item =>
    {
        board__OBJECT(item)
        return { id: board__ID(item.id), name: board__STRING(item.name, 'Student name', 120) }
    })
    const student_ids = unique__IDS(students, 'student')

    if(current_board)
    {
        const current_names = new Map(current_board.students.map(student => [student.id, student.name]))
        if(students.length !== current_names.size || students.some(student => current_names.get(student.id) !== student.name))
        {
            throw new Input__ERROR('Student names and the roster cannot be changed on this board.')
        }
        students = current_board.students.map(({ id, name }) => ({ id, name }))
    }

    const projects = board__ARRAY(value.projects, 'projects').map(item =>
    {
        board__OBJECT(item)
        if(typeof item.active !== 'boolean') throw new Input__ERROR('Project activity must be true or false.')
        return {
            id: board__ID(item.id),
            name: board__STRING(item.name, 'Project name', 120),
            active: item.active,
            status: board__STRING(item.status ?? '', 'Project status', 120, true),
            deliveryDate: board__DATE(item.deliveryDate ?? ''),
            weight: board__WEIGHT(item.weight ?? 1, 'Project weight', true),
        }
    })
    unique__IDS(projects, 'project')
    const active_project_ids = new Set(projects.filter(project => project.active).map(project => project.id))
    const membership_ids = new Set()
    const group_counts = new Map()
    const assignments = board__ARRAY(value.assignments, 'assignments').map(item =>
    {
        board__OBJECT(item)
        const studentId = board__ID(item.studentId)
        const projectId = board__ID(item.projectId)
        if(!student_ids.has(studentId)) throw new Input__ERROR('An assignment refers to an unknown student.')
        if(!active_project_ids.has(projectId)) throw new Input__ERROR('Assignments must belong to active projects on this board.')
        const membership_id = `${studentId}/${projectId}`
        if(membership_ids.has(membership_id)) throw new Input__ERROR('A student can only appear once in each project.')
        membership_ids.add(membership_id)
        const groupId = item.groupId === undefined ? null : board__ID(item.groupId)
        if(groupId)
        {
            const key = `${projectId}/${groupId}`
            group_counts.set(key, (group_counts.get(key) || 0) + 1)
        }
        return {
            studentId,
            projectId,
            role: board__STRING(item.role ?? '', 'Role', 100, true),
            weight: board__WEIGHT(item.weight ?? 1, 'Student responsibility weight'),
            ...(groupId ? { groupId } : {}),
        }
    })

    if([...group_counts.values()].some(count => count < 2))
    {
        throw new Input__ERROR('A student group must contain at least two students in the same project.')
    }

    return { students, projects, assignments }
}

function label__TEXT(value)
{
    return String(value || '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]*>/g, '')
        .replace(/[*_`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
}

function label__KEY(value)
{
    return label__TEXT(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function make__ID(prefix, value, used)
{
    const slug = label__TEXT(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'item'
    const base = `${prefix}-${slug}`
    let candidate = base
    let count = 2
    while(used.has(candidate)) candidate = `${base}-${count++}`
    used.add(candidate)
    return candidate
}

function table__CELLS(line)
{
    return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
}

function list__LABELS(value)
{
    return String(value || '').replace(/<br\s*\/?\s*>/gi, ',').split(/[,;]|\s*&+\s*|\s+\+\s+/).map(label__TEXT).filter(label => label && !/^[?\s-]+$/.test(label))
}

// Metadata comes only from public project articles, never from the gradebook.
export function groupBoard__SEED(markdown, project_metadata = [])
{
    const students = []
    const projects = []
    const assignments = []
    const used_student_ids = new Set()
    const used_project_ids = new Set()
    const students_by_name = new Map()
    const projects_by_name = new Map()
    const assigned = new Set()

    for(const item of project_metadata)
    {
        const name = label__TEXT(item.titleSHORT || item.title || item.slug).slice(0, 120)
        if(!name) continue
        const project = {
            id: make__ID('project', item.slug || name, used_project_ids),
            name,
            active: false,
            status: '',
            deliveryDate: '',
            weight: 1,
        }
        projects.push(project)
        for(const alias of [name, item.title, item.titleSHORT])
        {
            const key = label__KEY(alias)
            if(key) projects_by_name.set(key, project)
        }
    }

    let members_column = -1
    let projects_column = -1
    const visible_markdown = String(markdown || '').replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    for(const line of visible_markdown.split(/\r?\n/))
    {
        if(!line.trim().startsWith('|'))
        {
            members_column = -1
            projects_column = -1
            continue
        }
        const cells = table__CELLS(line)
        const header_members = cells.findIndex(cell => /^(?:group\s+members|members|students|student\s+names)$/i.test(label__TEXT(cell)))
        if(header_members >= 0)
        {
            members_column = header_members
            projects_column = cells.findIndex(cell => /^projects?$/i.test(label__TEXT(cell)))
            continue
        }
        if(members_column < 0 || cells.every(cell => /^:?-+:?$/.test(cell.replace(/\s/g, '')))) continue
        const row_students = list__LABELS(cells[members_column]).map(name =>
        {
            const key = label__KEY(name) || name.toLowerCase()
            if(!students_by_name.has(key))
            {
                const student = { id: make__ID('student', name, used_student_ids), name }
                students_by_name.set(key, student)
                students.push(student)
            }
            return students_by_name.get(key)
        })
        if(projects_column < 0) continue
        for(const name of list__LABELS(cells[projects_column]))
        {
            const key = label__KEY(name) || name.toLowerCase()
            if(!projects_by_name.has(key))
            {
                const project = { id: make__ID('project', name, used_project_ids), name, active: true, status: '', deliveryDate: '', weight: 1 }
                projects_by_name.set(key, project)
                projects.push(project)
            }
            const project = projects_by_name.get(key)
            project.active = row_students.length > 0 || project.active
            for(const student of row_students)
            {
                const pair = `${student.id}/${project.id}`
                if(assigned.has(pair)) continue
                assigned.add(pair)
                assignments.push({ studentId: student.id, projectId: project.id, role: '', weight: 1 })
            }
        }
    }
    return groupBoard__VALIDATE({ students, projects, assignments })
}
