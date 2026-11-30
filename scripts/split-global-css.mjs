import fs from 'node:fs/promises'
import path from 'node:path'

const project_root = process.cwd()
const globals_path = path.join(project_root, 'src', 'app', 'globals.css')
const styles_path = path.join(project_root, 'src', 'styles')
const source = (await fs.readFile(globals_path, 'utf8')).replaceAll('\r\n', '\n')

if(source.includes('@import "../styles/admin.css"'))
{
    console.log('globals.css is already split')
    process.exit(0)
}

function marker__INDEX(marker)
{
    const index = source.indexOf(marker)
    if(index < 0) throw new Error(`Missing CSS split marker: ${marker}`)
    return index
}

const admin_start = marker__INDEX('td, th\n{')
const riso_first_start = marker__INDEX('/* reesty riso page stuff */')
const application_start = marker__INDEX('/* Shared application layouts and controls */')
const riso_second_start = marker__INDEX('.riso-mixbtn-active')
const content_tail_start = marker__INDEX('/* FIX markdown iframe rendering */')

const imports = [
    '@import "../styles/admin.css";',
    '@import "../styles/application.css";',
    '@import "../styles/riso.css";',
].join('\n')
const import_anchor = '@import "tailwindcss/utilities.css" layer(utilities);'
const base = `${source.slice(0, admin_start).trimEnd()}\n\n${source.slice(content_tail_start).trimStart()}`
    .replace(import_anchor, `${import_anchor}\n${imports}`)
const admin = source.slice(admin_start, riso_first_start).trim()
const application = source.slice(application_start, riso_second_start).trim()
const riso = [
    source.slice(riso_first_start, application_start).trim(),
    source.slice(riso_second_start, content_tail_start).trim(),
].join('\n\n')

await fs.mkdir(styles_path, { recursive: true })
await Promise.all([
    fs.writeFile(globals_path, `${base.trim()}\n`),
    fs.writeFile(path.join(styles_path, 'admin.css'), `${admin}\n`),
    fs.writeFile(path.join(styles_path, 'application.css'), `${application}\n`),
    fs.writeFile(path.join(styles_path, 'riso.css'), `${riso}\n`),
])

console.log('Split globals.css into base, admin, application, and Riso stylesheets.')
