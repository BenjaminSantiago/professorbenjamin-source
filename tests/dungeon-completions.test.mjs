import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { dungeon__PREVIEWhref } from '../src/lib/dungeonPresentation.js'

const require = createRequire(import.meta.url)
const { transformSync } = require('next/dist/compiled/babel/core')

function load__COMPONENT(relative_path, dependencies = {})
{
    const filename = new URL(relative_path, import.meta.url)
    const { code } = transformSync(fs.readFileSync(filename, 'utf8'), {
        filename: filename.pathname,
        configFile: false,
        babelrc: false,
        presets: [
            [require('next/dist/compiled/babel/preset-react'), { runtime: 'automatic' }],
            [require('next/dist/compiled/babel/preset-env'), { targets: { node: 'current' }, modules: 'commonjs' }],
        ],
    })
    const module = { exports: {} }
    new Function('module', 'exports', 'require', code)(module, module.exports, name => dependencies[name] || require(name))
    return module.exports.default
}

const DungeonCompletions = load__COMPONENT('../src/components/admin/DungeonCompletions.jsx')

function render__COMPLETIONS(campaign)
{
    return renderToStaticMarkup(React.createElement(DungeonCompletions, { campaign }))
}

const students = [
    { student: { id: 11, first_name: 'Ada', last_name: 'Lovelace' } },
    { student: { id: 12, first_name: 'Grace', last_name: 'Hopper' } },
]

test('Dungeon Lab renders before campaign data arrives', () =>
{
    const TeacherDungeon = load__COMPONENT('../src/app/teacher/dungeon/page.jsx', {
        '@/components/admin/DungeonCompletions': DungeonCompletions,
        '@/components/admin/DungeonRuns': load__COMPONENT('../src/components/admin/DungeonRuns.jsx'),
        '@/lib/dungeonPresentation': { dungeon__PREVIEWhref },
        '@/components/admin/DungeonSemesterMap': () => null,
        '@/components/admin/DungeonPortals': () => null,
        '@/components/admin/TeacherAdminPage': ({ title, children }) => React.createElement('main', null,
            React.createElement('h1', null, title), children),
    })
    const html = renderToStaticMarkup(React.createElement(TeacherDungeon))
    assert.match(html, /<h1>Dungeon Lab<\/h1>/)
    assert.match(html, /Create private campaign/)
})

test('completion table shows successful endings and counts only the current roster', () =>
{
    const html = render__COMPLETIONS({
        name: 'Beholder',
        offering: { enrollments: students },
        chambers: [
            { id: 2, title: 'Entrance', responses: [
                { studentId: 11, completedAt: '2026-09-14T12:00:00.000Z' },
                { studentId: 12, completedAt: null },
                { studentId: 99, completedAt: '2026-09-14T11:00:00.000Z' },
            ] },
            { id: 3, title: 'Next chamber', responses: [] },
        ],
    })
    assert.match(html, /1 \/ 2 completed/)
    assert.match(html, /0 \/ 2 completed/)
    assert.equal((html.match(/<strong>Completed<\/strong>/g) || []).length, 1)
    assert.equal((html.match(/Not yet completed/g) || []).length, 3)
    assert.match(html, /<time dateTime="2026-09-14T12:00:00.000Z">Sep 14, 2026, 8:00 AM EDT<\/time>/)
    assert.ok(html.indexOf('Grace Hopper') < html.indexOf('Ada Lovelace'))
    assert.doesNotMatch(html, /11:00:00/)
})

test('missing response arrays show the roster as not yet completed', () =>
{
    const html = render__COMPLETIONS({
        offering: { enrollments: [...students, students[0], null] },
        chambers: [{ id: 2, title: 'Entrance', responses: null }],
    })
    assert.match(html, /0 \/ 2 completed/)
    assert.equal((html.match(/Not yet completed/g) || []).length, 2)
})

test('completion table explains absent campaigns, rosters, and chambers', () =>
{
    assert.match(render__COMPLETIONS(null), /Choose a campaign/)
    assert.match(render__COMPLETIONS({}), /No students are enrolled/)
    assert.match(render__COMPLETIONS({ offering: { enrollments: students } }), /no chambers yet/)
})
