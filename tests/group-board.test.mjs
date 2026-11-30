import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs/promises'
import matter from 'gray-matter'
import { Input__ERROR } from '../src/lib/apiValidationCore.mjs'
import { groupBoard__AVAILABLE, groupBoard__REVISION, groupBoard__SEED, groupBoard__VALIDATE } from '../src/lib/groupBoardCore.mjs'

function example__BOARD()
{
    return {
        students: [{ id: 'student-ada', name: 'Ada' }, { id: 'student-grace', name: 'Grace' }],
        projects: [
            { id: 'poster', name: 'Poster', active: true, status: '', deliveryDate: '', weight: 2 },
            { id: 'catalog', name: 'Catalog', active: true, status: '', deliveryDate: '', weight: 1.5 },
        ],
        assignments: [{ studentId: 'student-ada', projectId: 'poster', role: 'Designer', weight: 1 }],
    }
}

test('only visible, explicitly opted-in pages expose a board', () =>
{
    assert.equal(groupBoard__AVAILABLE({ visible: 'yes', groupBoard: 'yes' }), true)
    assert.equal(groupBoard__AVAILABLE({ visible: true, groupBoard: true }), true)
    assert.equal(groupBoard__AVAILABLE({ visible: 'no', groupBoard: 'yes' }), false)
    assert.equal(groupBoard__AVAILABLE({ visible: 'yes' }), false)
})

test('seed ignores HTML comments and preserves public membership without inventing roles', () =>
{
    const board = groupBoard__SEED(`
| Group Name | Group Members | Projects |
|---|---|---|
| One | Ada, Grace | Choir |
| Two | Lin | |
<!--
| Three | Private Name | Hidden project |
-->
<!-- unclosed comment
| Four | Another Private Name | Secret project |
`, [{ slug: 'project__choir', title: 'Choir ephemera', titleSHORT: 'Choir' }, { slug: 'project__catalog', title: 'Catalog' }])
    assert.deepEqual(board.students.map(student => student.name), ['Ada', 'Grace', 'Lin'])
    assert.equal(board.projects.length, 2)
    assert.equal(board.projects[0].active, true)
    assert.equal(board.projects[1].active, false)
    assert.equal(board.assignments.length, 2)
    assert.ok(board.assignments.every(item => item.projectId === board.projects[0].id && item.role === '' && item.weight === 1))
    assert.doesNotMatch(JSON.stringify(board), /Private|Hidden|Secret/)
})

test('DES4100 seed uses all 15 visible names and only six explicit Swinging Panthers memberships', async () =>
{
    const directory = new URL('../content/DES4100/FALL2026/', import.meta.url)
    const source = await fs.readFile(new URL('groups.md', directory), 'utf8')
    const metadata = await Promise.all(['project__MFA_show', 'project__new_plays_now', 'project__swinging_panthers'].map(async slug =>
    {
        const { data } = matter(await fs.readFile(new URL(`${slug}.md`, directory), 'utf8'))
        return { ...data, slug }
    }))
    const board = groupBoard__SEED(matter(source).content, metadata)
    assert.equal(board.students.length, 15)
    assert.equal(board.projects.length, 3)
    assert.equal(board.assignments.length, 6)
    const project = board.projects.find(item => item.name === 'Swinging Panthers')
    assert.ok(project.active)
    assert.ok(board.assignments.every(item => item.projectId === project.id))
    assert.deepEqual(board.students.filter(student => board.assignments.some(item => item.studentId === student.id)).map(student => student.name), ['Ailani', 'Grace', 'Keyla', 'Johanna', 'Yami', 'Valeria'])
})

test('one student can serve multiple projects with separate role and responsibility weights', () =>
{
    const board = example__BOARD()
    board.assignments.push({ studentId: 'student-ada', projectId: 'catalog', role: 'Copy editor', weight: 2 })
    const normalized = groupBoard__VALIDATE(board, example__BOARD())
    assert.equal(normalized.assignments.length, 2)
    assert.equal(normalized.assignments.reduce((sum, item) => sum + item.weight * normalized.projects.find(project => project.id === item.projectId).weight, 0), 5)
    assert.equal(normalized.assignments[1].role, 'Copy editor')
})

test('teachers may create, rename and reorder projects while the roster remains fixed', () =>
{
    const current = example__BOARD()
    const board = example__BOARD()
    board.projects.reverse()
    board.projects[0].name = 'New catalog title'
    board.projects.push({ id: 'new-project', name: 'New project', active: false, weight: 0 })
    assert.equal(groupBoard__VALIDATE(board, current).projects[0].name, 'New catalog title')
    board.students[0].name = 'Changed'
    assert.throws(() => groupBoard__VALIDATE(board, current), /roster cannot be changed/)
    board.students = [{ id: 'student-secret', name: 'New student' }]
    assert.throws(() => groupBoard__VALIDATE(board, current), /roster cannot be changed/)
})

test('duplicate memberships and unknown or inactive assignment targets are rejected', () =>
{
    const duplicated = example__BOARD()
    duplicated.assignments.push({ ...duplicated.assignments[0] })
    assert.throws(() => groupBoard__VALIDATE(duplicated), /once in each project/)
    const unknown_student = example__BOARD()
    unknown_student.assignments[0].studentId = 'someone-else'
    assert.throws(() => groupBoard__VALIDATE(unknown_student), /unknown student/)
    const unknown_project = example__BOARD()
    unknown_project.assignments[0].projectId = 'unknown-project'
    assert.throws(() => groupBoard__VALIDATE(unknown_project), /active projects/)
    const inactive = example__BOARD()
    inactive.projects[0].active = false
    assert.throws(() => groupBoard__VALIDATE(inactive), /active projects/)
})

test('identifiers, array limits, text limits and duplicate entity IDs are bounded', () =>
{
    for(const invalid_id of ['../secret', 'bad/id', '', 'a'.repeat(65)])
    {
        const board = example__BOARD()
        board.projects[0].id = invalid_id
        assert.throws(() => groupBoard__VALIDATE(board), Input__ERROR)
    }
    const too_many = example__BOARD()
    too_many.students = Array.from({ length: 201 }, (_, index) => ({ id: `s-${index}`, name: 'Student' }))
    assert.throws(() => groupBoard__VALIDATE(too_many), /200 students/)
    const duplicate = example__BOARD()
    duplicate.projects[1].id = duplicate.projects[0].id
    assert.throws(() => groupBoard__VALIDATE(duplicate), /Duplicate project/)
    const role = example__BOARD()
    role.assignments[0].role = 'x'.repeat(101)
    assert.throws(() => groupBoard__VALIDATE(role), /Role/)
})

test('weights and delivery dates reject impossible values while allowing zero and no date', () =>
{
    for(const invalid of [-1, 10.5, '2', NaN, Infinity, 0.25])
    {
        const board = example__BOARD()
        board.projects[0].weight = invalid
        assert.throws(() => groupBoard__VALIDATE(board), /Project weight/)
    }
    for(const invalid of [-1, 11, '2', NaN, Infinity])
    {
        const board = example__BOARD()
        board.assignments[0].weight = invalid
        assert.throws(() => groupBoard__VALIDATE(board), /responsibility weight/)
    }
    const board = example__BOARD()
    board.projects[0].weight = 0
    board.assignments[0].weight = 0
    board.projects[0].deliveryDate = '2028-02-29'
    assert.equal(groupBoard__VALIDATE(board).projects[0].deliveryDate, '2028-02-29')
    for(const date of ['2026-02-29', '2026-13-01', 'tomorrow', '2026-1-01'])
    {
        board.projects[0].deliveryDate = date
        assert.throws(() => groupBoard__VALIDATE(board), /Delivery date/)
    }
})

test('validation rebuilds the public response without private or arbitrary fields', () =>
{
    const board = example__BOARD()
    board.secret = 'secret'
    board.students[0].email = 'private@example.test'
    board.students[0].PNum = 'PRIVATE-ID'
    board.projects[0].grade = 99
    board.assignments[0].privateComment = 'secret'
    const serialized = JSON.stringify(groupBoard__VALIDATE(board))
    assert.doesNotMatch(serialized, /private|secret|PNum|grade/)
})

test('student groups survive saving and loading without changing roles or workload', () =>
{
    const board = example__BOARD()
    board.assignments[0].groupId = 'group-1'
    board.assignments.push({ studentId: 'student-grace', projectId: 'poster', role: 'Editor', weight: 0.5, groupId: 'group-1' })
    const saved = groupBoard__VALIDATE(board, example__BOARD())
    assert.deepEqual(groupBoard__VALIDATE(JSON.parse(JSON.stringify(saved))), board)
    assert.deepEqual(saved.assignments.map(item => item.groupId), ['group-1', 'group-1'])
})

test('group identifiers are validated and each group needs two students in the same project', () =>
{
    for(const groupId of ['../secret', '', 'a'.repeat(65), null, 4])
    {
        const board = example__BOARD()
        board.assignments[0].groupId = groupId
        assert.throws(() => groupBoard__VALIDATE(board), /Invalid board identifier/)
    }
    const board = example__BOARD()
    board.assignments[0].groupId = 'group-1'
    assert.throws(() => groupBoard__VALIDATE(board), /at least two students/)
    board.assignments.push({ studentId: 'student-grace', projectId: 'catalog', groupId: 'group-1' })
    assert.throws(() => groupBoard__VALIDATE(board), /same project/)
})

test('optimistic revision must be a nonnegative safe integer supplied as a number', () =>
{
    assert.equal(groupBoard__REVISION(0), 0)
    assert.equal(groupBoard__REVISION(17), 17)
    for(const value of [-1, 0.5, '0', null, undefined, Number.MAX_SAFE_INTEGER])
    {
        assert.throws(() => groupBoard__REVISION(value), /revision/)
    }
})
