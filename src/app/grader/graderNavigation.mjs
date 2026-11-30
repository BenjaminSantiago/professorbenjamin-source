export const GRADER_STORAGE_KEY = 'professorbenjamin:grader:v1'

export function adjacent__STUDENT(students, selectedId, direction)
{
    if(!students.length) return null
    const index = students.findIndex(student => String(student.id) === String(selectedId))
    if(index < 0) return students[0]
    return students[(index + direction + students.length) % students.length]
}

export function saved__ASSIGNMENT(saved, offeringId, projects, exercises)
{
    if(!saved || !['project', 'exercise'].includes(saved.type)) return null
    const items = saved.type === 'project' ? projects : exercises
    const item = items.find(item => item.id === Number(saved.id) && item.offeringId === Number(offeringId))
    return item ? { [saved.type]: item } : null
}

export function read__GRADERmemory(storage)
{
    try
    {
        const value = JSON.parse(storage.getItem(GRADER_STORAGE_KEY))
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
    }
    catch { return {} }
}

export function write__GRADERmemory(storage, memory)
{
    try { storage.setItem(GRADER_STORAGE_KEY, JSON.stringify(memory)) }
    catch { /* Selection still works when browser storage is unavailable. */ }
}
