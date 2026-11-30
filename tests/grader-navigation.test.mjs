import test from 'node:test'
import assert from 'node:assert/strict'
import {
    adjacent__STUDENT, saved__ASSIGNMENT, read__GRADERmemory, write__GRADERmemory,
} from '../src/app/grader/graderNavigation.mjs'

test('student navigation wraps in both directions and handles empty or single rosters', () =>
{
    const students = [{ id: 8 }, { id: 15 }, { id: 23 }]
    assert.equal(adjacent__STUDENT(students, '23', 1).id, 8)
    assert.equal(adjacent__STUDENT(students, '8', -1).id, 23)
    assert.equal(adjacent__STUDENT(students, 15, 1).id, 23)
    assert.equal(adjacent__STUDENT(students, 15, -1).id, 8)
    assert.equal(adjacent__STUDENT([], 8, 1), null)
    assert.equal(adjacent__STUDENT([students[0]], 8, 1).id, 8)
    assert.equal(adjacent__STUDENT(students, 99, 1).id, 8)
})

test('remembered assignments are scoped by offering and type, and deleted selections are ignored', () =>
{
    const projects = [{ id: 4, offeringId: 7 }]
    const exercises = [{ id: 4, offeringId: 9 }]
    assert.deepEqual(saved__ASSIGNMENT({ type: 'project', id: 4 }, 7, projects, exercises), { project: projects[0] })
    assert.deepEqual(saved__ASSIGNMENT({ type: 'exercise', id: 4 }, 9, projects, exercises), { exercise: exercises[0] })
    assert.equal(saved__ASSIGNMENT({ type: 'project', id: 4 }, 9, projects, exercises), null)
    assert.equal(saved__ASSIGNMENT({ type: 'exercise', id: 4 }, 7, projects, exercises), null)
    assert.equal(saved__ASSIGNMENT({ type: 'project', id: 99 }, 7, projects, exercises), null)
    assert.equal(saved__ASSIGNMENT(null, 7, projects, exercises), null)
})

test('selection storage tolerates blocked storage and corrupted values', () =>
{
    const blocked = { getItem() { throw new Error('Blocked') }, setItem() { throw new Error('Blocked') } }
    assert.deepEqual(read__GRADERmemory(blocked), {})
    assert.doesNotThrow(() => write__GRADERmemory(blocked, {}))
    for(const value of ['garbage', 'null', '[]']) assert.deepEqual(read__GRADERmemory({ getItem: () => value }), {})
    const memory = { semester: 'Fall 2026', classId: '1', studentId: '2', assignments: { 7: { type: 'project', id: 4 } } }
    let saved
    const storage = { setItem(key, value) { saved = value }, getItem() { return saved } }
    write__GRADERmemory(storage, memory)
    assert.deepEqual(read__GRADERmemory(storage), memory)
})
