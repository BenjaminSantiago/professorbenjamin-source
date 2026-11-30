import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { collectSnapshot, isPublicPath, syncPublicRepository, validateSnapshot } from '../scripts/publicize.mjs'

function git(root, ...args) {
    return execFileSync('git', ['-c', 'core.autocrlf=false', '-C', root, ...args], {
        encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    }).trim()
}

function write(root, name, value) {
    const file = path.join(root, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, value)
}

function commit(root, message) {
    git(root, 'add', '--all')
    git(root, 'commit', '-m', message)
}

function fixture(t) {
    const temporaryRoot = fs.realpathSync(os.tmpdir())
    const root = fs.mkdtempSync(path.join(temporaryRoot, 'publicize-test-'))
    t.after(() => {
        const resolved = fs.realpathSync(root)
        assert.equal(path.dirname(resolved), temporaryRoot)
        assert.ok(path.basename(resolved).startsWith('publicize-test-'))
        fs.rmSync(resolved, { recursive: true, force: true })
    })
    const source = path.join(root, 'source')
    const remote = path.join(root, 'public.git')
    fs.mkdirSync(source)
    git(source, 'init', '--initial-branch=master')
    git(source, 'config', 'user.name', 'Publication Test')
    git(source, 'config', 'user.email', 'publication@example.test')
    git(root, 'init', '--bare', '--initial-branch=main', remote)
    write(source, '.gitignore', '/output/\n.env\n')
    write(source, 'package.json', '{"private":true}\n')
    write(source, 'src/app/page.js', 'export default function Page() { return null }\n')
    write(source, 'content/course/week-1.md', '# Week 1\n')
    write(source, 'public/html/demo/index.html', '<p>Teaching demo</p>\n')
    write(source, 'public/fonts/Areal.woff2', Buffer.from([0, 1, 2]))
    write(source, 'content/course/photo.png', Buffer.from([0, 1, 2]))
    write(source, 'docs/private-note.md', 'Private working notes\n')
    write(source, 'README.md', 'Private installation instructions\n')
    commit(source, 'Private starting point')
    return { source, remote }
}

test('publication includes course text and source while excluding media and private paths', () => {
    for(const name of ['content/course/week.md', 'src/app/page.js', 'scripts/tool.py', 'tests/example.test.mjs', 'prisma/schema.prisma', 'prisma/migrations/001/migration.sql', 'public/html/demo/index.html', 'private/dungeons/shared/audio.js', '.env.example']) {
        assert.equal(isPublicPath(name), true, name)
    }
    for(const name of ['.env', '.env.local', '.git/config', '../src/page.js', 'src/../../secret.js', 'src/.env.json', 'src/.agents/note.json', 'AGENTS.md', 'content/CLAUDE.md', 'content/SECURITY.md', 'public/html/Diner_Codex_Handoff.md', 'docs/private.md', 'prisma/dev.db', 'src/generated/prisma/index.js', 'public/fonts/Areal.woff2', 'public/img/photo.jpg', 'content/course/slide.pdf', 'content/course/clip.mp4', 'public/html/demo/image.svg', 'private/dungeons/settings/config.json', 'private/dungeons/shared/audio/sound.js', 'private/dungeons/assets/README.md']) {
        assert.equal(isPublicPath(name), false, name)
    }
})

test('checks refuse secrets, embedded media, binary data, and excluded output paths without showing values', () => {
    const token = 'gh' + 'p_' + 'a'.repeat(36)
    const configured = ['fixture', 'secret', 'long', 'value'].join('-')
    const blocked = [
        [token, /GitHub credential/],
        ['-----BEGIN ' + 'PRIVATE KEY-----', /private key/],
        ['https://' + 'someone:password@example.test', /credential in a URL/],
        ['data:image/png;' + 'base64,AAAA', /embedded media/],
        [configured, /configured secret/],
        [Buffer.from([0, 1]), /binary content/],
        [Buffer.from([0xff]), /non-UTF-8/],
    ]
    for(const [value, reason] of blocked) {
        assert.throws(() => validateSnapshot(new Map([['src/example.js', Buffer.from(value)]]), [configured]), error => {
            assert.match(error.message, reason)
            assert.ok(!error.message.includes(token))
            assert.ok(!error.message.includes(configured))
            return true
        })
    }
    assert.throws(() => validateSnapshot(new Map([['.git/config', Buffer.from('unsafe')]])), /excluded path/)
})

test('snapshot uses committed bytes and stops on pending publishable changes', t => {
    const { source } = fixture(t)
    write(source, '.env', 'AUTH_SECRET=local-fixture-secret-only\n')
    write(source, 'docs/untracked-private.md', 'Not published')
    write(source, 'content/course/untracked.jpg', Buffer.from([0, 1]))
    const files = collectSnapshot(source)
    assert.equal(files.get('content/course/week-1.md').toString(), '# Week 1\n')
    assert.ok(!files.has('docs/private-note.md'))
    assert.ok(!files.has('public/fonts/Areal.woff2'))
    assert.match(files.get('README.md').toString(), /not intended to be cloned/)
    assert.ok(!files.get('README.md').toString().includes('Private installation instructions'))
    write(source, 'src/new.js', 'export const example = 1\n')
    assert.throws(() => collectSnapshot(source), /Commit source changes/)
    fs.unlinkSync(path.join(source, 'src/new.js'))
    write(source, 'content/course/week-1.md', '# Changed locally\n')
    assert.throws(() => collectSnapshot(source), /Commit source changes/)
    commit(source, 'Update course')
    assert.equal(collectSnapshot(source).get('content/course/week-1.md').toString(), '# Changed locally\n')
})

test('publishing starts independent history and synchronizes additions, edits, deletions, and no-op updates', t => {
    const { source, remote } = fixture(t)
    const privateCommit = git(source, 'rev-parse', 'HEAD')
    const options = { sourceRoot: source, remoteUrl: remote, log() {} }
    const first = syncPublicRepository({ ...options, files: collectSnapshot(source) })
    assert.equal(first.changed, true)
    assert.equal(git(remote, 'rev-list', '--count', '--all'), '1')
    assert.ok(!git(remote, 'rev-list', '--all').split('\n').includes(privateCommit))
    const paths = git(remote, 'ls-tree', '-r', '--name-only', 'main').split('\n')
    assert.ok(paths.includes('content/course/week-1.md'))
    assert.ok(paths.includes('public/html/demo/index.html'))
    assert.ok(!paths.includes('docs/private-note.md'))
    assert.ok(!paths.includes('public/fonts/Areal.woff2'))
    const firstPublicCommit = git(remote, 'rev-parse', 'main')
    assert.equal(syncPublicRepository({ ...options, files: collectSnapshot(source) }).changed, false)
    assert.equal(git(remote, 'rev-parse', 'main'), firstPublicCommit)
    fs.unlinkSync(path.join(source, 'content/course/week-1.md'))
    write(source, 'content/course/week-2.md', '# Week 2\n')
    write(source, 'src/app/page.js', 'export default function Page() { return 2 }\n')
    commit(source, 'Next course update')
    assert.equal(syncPublicRepository({ ...options, files: collectSnapshot(source) }).changed, true)
    assert.equal(git(remote, 'rev-list', '--count', '--all'), '2')
    assert.equal(git(remote, 'show', 'main:content/course/week-2.md'), '# Week 2')
    assert.ok(!git(remote, 'ls-tree', '-r', '--name-only', 'main').split('\n').includes('content/course/week-1.md'))
    assert.match(git(remote, 'show', 'main:src/app/page.js'), /return 2/)
    write(first.destination, 'src/app/page.js', 'Local edits in generated copy\n')
    assert.throws(() => syncPublicRepository({ ...options, files: collectSnapshot(source) }), /local edits/)
    assert.equal(git(remote, 'rev-list', '--count', '--all'), '2')
})

test('a configured secret committed to source blocks the next public update', t => {
    const { source, remote } = fixture(t)
    const options = { sourceRoot: source, remoteUrl: remote, log() {} }
    syncPublicRepository({ ...options, files: collectSnapshot(source) })
    const published = git(remote, 'rev-parse', 'main')
    const secret = ['local', 'secret', 'fixture', '12345'].join('-')
    write(source, '.env', `AUTH_SECRET=${secret}\n`)
    write(source, 'src/accidental.js', `export const value = '${secret}'\n`)
    commit(source, 'Simulate an accidental secret')
    assert.throws(() => collectSnapshot(source), /configured secret/)
    assert.equal(git(remote, 'rev-parse', 'main'), published)
})
