import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { is__SAFEcontentSegment, resolve__CONTENTpath } from '../src/lib/contentPathCore.mjs'

test('content segments allow current class, semester, and slug names', () =>
{
    for(const segment of ['DES3090', 'FALL2026', 'exercise_code_hw_01', '_class.md'])
    {
        assert.equal(is__SAFEcontentSegment(segment), true)
    }
})

test('content paths reject traversal and path separators', () =>
{
    const root = path.resolve('content')

    for(const segment of ['..', '../secret', '..\\secret', '/absolute', 'bad/name', 'bad\\name', '', '.hidden'])
    {
        assert.equal(resolve__CONTENTpath(root, segment), null)
    }
})

test('resolved content remains beneath the content root', () =>
{
    const root = path.resolve('content')
    const result = resolve__CONTENTpath(root, 'DES3090', 'FALL2026', 'syllabus.md')

    assert.equal(result, path.join(root, 'DES3090', 'FALL2026', 'syllabus.md'))
})
