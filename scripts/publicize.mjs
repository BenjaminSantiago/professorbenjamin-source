import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const PUBLIC_REPOSITORY = 'BenjaminSantiago/professorbenjamin-source'
export const PUBLIC_REMOTE = `https://github.com/${PUBLIC_REPOSITORY}.git`
const PRIVATE_REPOSITORY = 'BenjaminSantiago/professorbenjamin'
const MARKER = '.public-source.json'
const MARKER_CONTENT = JSON.stringify({ format: 1, generatedBy: 'npm run publicize' }, null, 2) + '\n'
const ROOT_FILES = new Set([
    '.env.example', '.gitignore', 'package.json', 'package-lock.json',
    'next.config.js', 'jsconfig.json', 'eslint.config.mjs', 'tailwind.config.js',
    'postcss.config.js', 'postcss.config.mjs',
])
const CODE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.css', '.scss', '.html', '.htm', '.py', '.sh', '.json'])
const AGENT_FILE = /^(?:agents(?:\.override)?|claude|gemini|security)\.md$|codex.*handoff.*\.md$/i
const MAX_BUFFER = 64 * 1024 * 1024
const NETWORK_CONFIG = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential']

export const PUBLIC_README = `# professorbenjamin.biz — source and course content

This repository is published for reading and reference. It contains the source code and course Markdown behind [professorbenjamin.biz](https://professorbenjamin.biz/).

**This repository is not intended to be cloned, installed, or deployed.** It is an intentionally incomplete public copy, rather than a runnable distribution of the website.

## Why this is a separate repository

For security and privacy, development and deployment happen in a separate private repository. This copy excludes credentials, student database records, runtime databases, backups, private notes, and the private repository's Git history. Media and font files are also omitted.

Course pages, assignments, syllabi, schedules, and teaching notes are included. Their links and the application source still refer to assets used by the live site; those assets are not bundled here. Features and tests that depend on omitted files will not work as a complete local installation.

## Browse the project

- \`src/app/\`: pages and API routes, including teacher and student interfaces.
- \`src/components/\` and \`src/styles/\`: interface components and styling.
- \`src/lib/\`: authentication, grading, attendance, content processing, and other application logic.
- \`content/\`: course and general-site Markdown.
- \`prisma/\`: database schema and migrations, without database records.
- \`private/dungeons/\`: learning-game source; this directory name describes how the live site serves the games.
- \`public/html/\`: teaching demos and the project-board interface, without media.
- \`tests/\` and \`scripts/\`: test source and development utilities.

## Updates

This repository receives one-way updates from the private working repository through \`npm run publicize\`. Public updates have their own Git history. Development takes place in the private repository; this copy is maintained for browsing the code and course content.
`

function git(directory, args, { binary = false, input, network = false, allowFailure = false } = {})
{
    try {
        return execFileSync('git', [...(network ? NETWORK_CONFIG : []), '-C', directory, ...args], {
            encoding: binary ? null : 'utf8', input, maxBuffer: MAX_BUFFER,
            stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
            env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        })
    } catch(error) {
        if(allowFailure) return null
        const detail = String(error.stderr || error.message).trim()
        throw new Error(`Git ${args[0]} failed: ${detail}`)
    }
}

export function isPublicPath(name)
{
    if(!name || name.includes('\\') || /[\r\n\0:]/.test(name)) return false
    const parts = name.split('/')
    if(parts.some(part => !part || part === '.' || part === '..' || ['.git', '.agents', '.codex', '.claude', '.cursor', '.github'].includes(part.toLowerCase()) || part.toLowerCase().startsWith('.env'))) {
        return name === '.env.example'
    }
    if(AGENT_FILE.test(parts.at(-1))) return false
    if(ROOT_FILES.has(name)) return true
    const extension = path.posix.extname(name).toLowerCase()
    if(name.startsWith('content/')) return extension === '.md'
    if(name === 'prisma/schema.prisma') return true
    if(name.startsWith('prisma/migrations/')) return ['.sql', '.toml'].includes(extension)
    if(name === 'scripts/post-receive.professorbenjamin') return true
    if(name.startsWith('src/generated/')) return false
    if(['src/', 'scripts/', 'tests/'].some(prefix => name.startsWith(prefix))) return CODE_EXTENSIONS.has(extension)
    if(name.startsWith('private/dungeons/')) {
        if(parts.includes('assets') || name.startsWith('private/dungeons/settings/') || name.startsWith('private/dungeons/shared/audio/')) return false
        return CODE_EXTENSIONS.has(extension) || extension === '.md'
    }
    if(name.startsWith('public/html/')) return CODE_EXTENSIONS.has(extension) || extension === '.md'
    return name === 'public/preference-bootstrap.js'
}

function readBlobs(root, entries)
{
    if(!entries.length) return new Map()
    const bytes = git(root, ['cat-file', '--batch'], { binary: true, input: entries.map(entry => entry.oid).join('\n') + '\n' })
    const files = new Map()
    let offset = 0
    for(const entry of entries) {
        const end = bytes.indexOf(10, offset)
        const [oid, kind, sizeText] = bytes.subarray(offset, end).toString('utf8').split(' ')
        const size = Number(sizeText)
        if(end < 0 || oid !== entry.oid || kind !== 'blob' || !Number.isSafeInteger(size)) throw new Error('Invalid Git blob response.')
        const data = bytes.subarray(end + 1, end + 1 + size)
        if(data.length !== size || bytes[end + 1 + size] !== 10) throw new Error('Incomplete Git blob response.')
        files.set(entry.name, Buffer.from(data))
        offset = end + size + 2
    }
    return files
}

function configuredSecrets(root)
{
    const secrets = []
    for(const name of ['.env', '.env.local', '.env.production', '.env.production.local', '.env.development', '.env.development.local']) {
        const file = path.join(root, name)
        if(!fs.existsSync(file)) continue
        for(const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
            const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
            if(!match || !/(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY|ADMIN_KEY|API_KEY)/.test(match[1])) continue
            const value = match[2].replace(/^(['"])(.*)\1$/, '$2').replaceAll('\\$', '$')
            if(value.length >= 12) secrets.push(value)
        }
    }
    return secrets
}

export function validateSnapshot(files, secrets = [])
{
    const patterns = [
        ['GitHub credential', /(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,})/],
        ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
        ['AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
        ['credential in a URL', /https?:\/\/[^\s/@:"']+:[^\s/@"']+@/],
        ['embedded media', /data:(?:image|audio|video|font|application\/(?:font|x-font))[^\s"']*;base64,/i],
    ]
    for(const [name, bytes] of files) {
        if(!isPublicPath(name) && name !== 'README.md' && name !== MARKER) throw new Error(`Refusing excluded path: ${name}`)
        if(bytes.includes(0)) throw new Error(`Refusing binary content in ${name}.`)
        let text
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
        catch { throw new Error(`Refusing non-UTF-8 content in ${name}.`) }
        for(const [label, pattern] of patterns) {
            if(pattern.test(text)) throw new Error(`Publication stopped: ${label} detected in ${name}. Values are not displayed.`)
        }
        if(secrets.some(value => text.includes(value))) throw new Error(`Publication stopped: configured secret detected in ${name}. Values are not displayed.`)
    }
}

export function collectSnapshot(root)
{
    const changed = git(root, ['diff', '--name-only', '-z', 'HEAD']).split('\0')
    const untracked = git(root, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0')
    const pending = [...new Set([...changed, ...untracked].filter(isPublicPath))]
    if(pending.length) throw new Error(`Commit source changes before publishing:\n${pending.map(name => `  ${name}`).join('\n')}`)

    const entries = []
    for(const record of git(root, ['ls-tree', '-r', '-z', 'HEAD']).split('\0').filter(Boolean)) {
        const tab = record.indexOf('\t')
        const [mode, kind, oid] = record.slice(0, tab).split(' ')
        const name = record.slice(tab + 1)
        if(!isPublicPath(name)) continue
        if(kind !== 'blob' || !['100644', '100755'].includes(mode)) throw new Error(`Refusing link or non-file source: ${name}`)
        entries.push({ name, oid })
    }
    const files = readBlobs(root, entries)
    if(!files.has('package.json') || !files.has('src/app/page.js')) throw new Error('Expected application source was not found.')
    files.set('README.md', Buffer.from(PUBLIC_README))
    files.set(MARKER, Buffer.from(MARKER_CONTENT))
    const ignore = files.get('.gitignore')?.toString('utf8') || ''
    files.set('.gitignore', Buffer.from(ignore + '\n# Assets omitted from the public reading copy.\n/public/fonts/\n/public/img/\n/public/pdf/\n/public/video/\n/private/dungeons/**/assets/\n/private/dungeons/shared/audio/\n'))
    validateSnapshot(files, configuredSecrets(root))
    return files
}

function safePath(root, name)
{
    const result = path.resolve(root, name)
    const relative = path.relative(root, result)
    if(!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Path is outside the managed public directory.')
    let current = root
    for(const part of relative.split(path.sep)) {
        current = path.join(current, part)
        let info
        try { info = fs.lstatSync(current) }
        catch(error) { if(error.code !== 'ENOENT') throw error }
        if(info?.isSymbolicLink()) throw new Error(`Refusing symbolic link in public directory: ${name}`)
    }
    return result
}

function hasCommit(directory)
{
    return git(directory, ['rev-parse', '--verify', 'HEAD'], { allowFailure: true }) !== null
}

export function syncPublicRepository({ sourceRoot, files, remoteUrl = PUBLIC_REMOTE, log = console.log })
{
    sourceRoot = fs.realpathSync.native(sourceRoot)
    validateSnapshot(files, configuredSecrets(sourceRoot))
    const destination = safePath(sourceRoot, 'output/publicize/repository')
    if(!fs.existsSync(path.join(destination, '.git'))) {
        if(fs.existsSync(destination) && fs.readdirSync(destination).length) throw new Error('The public export directory is not empty. Refusing to overwrite it.')
        fs.mkdirSync(destination, { recursive: true })
        git(destination, ['init', '--initial-branch=main'])
        git(destination, ['config', 'core.autocrlf', 'false'])
        git(destination, ['remote', 'add', 'origin', remoteUrl])
        for(const setting of ['user.name', 'user.email']) {
            const value = git(sourceRoot, ['config', '--get', setting], { allowFailure: true })?.trim()
            if(value) git(destination, ['config', setting, value])
        }
    }
    safePath(destination, '.git')
    if(!fs.lstatSync(path.join(destination, '.git')).isDirectory()) throw new Error('The export needs its own independent Git repository.')
    if(fs.existsSync(path.join(destination, '.git/objects/info/alternates'))) throw new Error('The export must not share another repository\'s object database.')
    if(path.relative(destination, fs.realpathSync.native(git(destination, ['rev-parse', '--show-toplevel']).trim())) !== '') throw new Error('Unexpected public repository location.')
    if(git(destination, ['remote', 'get-url', 'origin']).trim() !== remoteUrl) throw new Error('The public remote does not match the expected repository.')
    if(git(destination, ['status', '--porcelain', '--untracked-files=all', '--ignored']).trim()) throw new Error('The generated public copy has local edits. Keep development in the working repository.')
    if(git(destination, ['symbolic-ref', '--short', 'HEAD']).trim() !== 'main') throw new Error('Expected the public main branch.')

    log('Checking the public repository...')
    const refs = git(destination, ['ls-remote', 'origin', 'refs/heads/main'], { network: true }).trim()
    if(refs) {
        git(destination, ['fetch', '--no-tags', 'origin', 'main'], { network: true })
        if(git(destination, ['show', `FETCH_HEAD:${MARKER}`], { allowFailure: true }) !== MARKER_CONTENT) throw new Error('The remote is not a managed public source copy.')
        if(hasCommit(destination)) git(destination, ['merge', '--ff-only', '--no-edit', 'FETCH_HEAD'])
        else git(destination, ['checkout', '-B', 'main', 'FETCH_HEAD'])
    }
    if(hasCommit(destination) && git(destination, ['show', `HEAD:${MARKER}`], { allowFailure: true }) !== MARKER_CONTENT) throw new Error('The local export contains an unrelated Git history.')

    for(const name of git(destination, ['ls-files', '-z']).split('\0').filter(Boolean)) {
        if(!files.has(name)) fs.unlinkSync(safePath(destination, name))
    }
    for(const [name, bytes] of files) {
        const target = safePath(destination, name)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.writeFileSync(target, bytes)
    }
    git(destination, ['add', '--all', '--force', '--', '.'])
    const stagedEntries = git(destination, ['ls-files', '--stage', '-z']).split('\0').filter(Boolean).map(record => {
        const tab = record.indexOf('\t')
        const [mode, oid, stage] = record.slice(0, tab).split(' ')
        if(!['100644', '100755'].includes(mode) || stage !== '0') throw new Error('Unexpected file in the public index.')
        return { name: record.slice(tab + 1), oid }
    })
    const staged = readBlobs(destination, stagedEntries)
    if(staged.size !== files.size || [...files].some(([name, bytes]) => !staged.get(name)?.equals(bytes))) throw new Error('The staged public files do not match the checked export.')
    validateSnapshot(staged, configuredSecrets(sourceRoot))
    const changes = git(destination, ['diff', '--cached', '--name-only']).trim()
    if(changes) {
        git(destination, ['commit', '-m', hasCommit(destination) ? 'Update source and course content' : 'Publish source and course content'])
        log(`Committed ${changes.split('\n').length} public file changes.`)
    } else {
        log('The public source copy is already current.')
    }
    git(destination, ['-c', 'push.followTags=false', 'push', '--no-follow-tags', 'origin', 'HEAD:refs/heads/main'], { network: true })
    return { destination, changed: Boolean(changes), files: files.size }
}

function main()
{
    const args = process.argv.slice(2)
    if(args.some(arg => arg !== '--check') || args.length > 1) throw new Error('Usage: npm run publicize [-- --check]')
    const root = fs.realpathSync.native(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))
    const origin = git(root, ['remote', 'get-url', 'origin']).trim().replace(/\.git$/, '')
    if(![`https://github.com/${PRIVATE_REPOSITORY}`, `git@github.com:${PRIVATE_REPOSITORY}`].includes(origin)) throw new Error('Run this command from the private professorbenjamin working repository.')
    const files = collectSnapshot(root)
    const courses = [...files.keys()].filter(name => name.startsWith('content/')).length
    console.log(`Checked ${files.size} source files, including ${courses} course Markdown files. Media and private history are excluded.`)
    if(args.includes('--check')) {
        console.log('Check complete. Nothing was published.')
        return
    }
    syncPublicRepository({ sourceRoot: root, files })
    console.log(`Published: https://github.com/${PUBLIC_REPOSITORY}`)
}

if(process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try { main() }
    catch(error) { console.error(error.message); process.exitCode = 1 }
}
