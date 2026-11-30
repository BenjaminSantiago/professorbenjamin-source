import nextEnv from '@next/env'

nextEnv.loadEnvConfig(process.cwd())

const { create__SESSIONtoken, get__SESSIONcookieName } = await import('../src/lib/authSession.js')
const origin = process.env.AUDIT_ORIGIN || 'http://127.0.0.1:3000'
const failures = []

const admin_token = await create__SESSIONtoken({ role: 'admin', subject: 'local-route-audit' })
const admin_cookie = `${get__SESSIONcookieName('admin')}=${admin_token}`

const routes = [
    {
        path: '/',
        label: 'homepage',
        matches: [[/href="\/class\/DES3090\/FALL2026"/, 'missing semester path in class link']],
    },
    { path: '/class/DES3090/FALL2026', label: 'class landing' },
    {
        path: '/class/DES3090/FALL2026/syllabus',
        label: 'individual class page',
        matches: [[/href="\/class\/DES3090\/FALL2026"/, 'missing semester path in class breadcrumb']],
    },
    { path: '/class/PREVIEW101/FALL2026', label: 'preview class landing' },
    {
        path: '/communal_fonts',
        label: 'communal font index',
        matches: [
            [/SPHINX OF BLACK QUARTZ JUDGE MY VOW/i, 'missing shared font pangram'],
            [/Demonstrator v06/, 'missing Demonstrator v06 specimen'],
            [/\/fonts\/communal\/demonstrator__v06\.woff2/, 'missing Demonstrator v06 download'],
            [/communal-font-preview-track/, 'missing continuous specimen marquee'],
        ],
    },
    { path: '/communal_fonts/rekt-stakt', label: 'communal font playground' },
    { path: '/riso', label: 'riso tool' },
    { path: '/teacher', label: 'teacher login' },
    { path: '/grade_viewer', label: 'student login' },
    { path: '/teacher/dungeon', label: 'teacher dungeon lab', cookie: admin_cookie },
    {
        path: '/class/PREVIEW101/FALL2026/dungeon_preview',
        label: 'private dungeon teacher preview',
        cookie: admin_cookie,
        matches: [
            [/Beholder of Igoe/, 'missing response/progression panel'],
            [/\/api\/dungeon\/assets\/campaigns\/\d+\/igoes-beholder\/index\.html/, 'missing campaign-scoped dungeon iframe'],
        ],
    },
]

function fail(label, message)
{
    failures.push(`${label}: ${message}`)
}

function textContent(source)
{
    return source.replace(/<[^>]+>/g, '').replace(/&(?:nbsp|#160);/g, ' ').trim()
}

function auditHtml(label, html)
{
    if(!/^<!doctype html>/i.test(html)) fail(label, 'missing HTML doctype')
    if(!/<html\b[^>]*\blang=["'][^"']+["']/i.test(html)) fail(label, 'missing document language')
    if(!/<meta\b[^>]*\bname=["']viewport["']/i.test(html)) fail(label, 'missing viewport metadata')
    if(!/<main\b/i.test(html)) fail(label, 'missing main landmark')
    if(!/<h1\b/i.test(html)) fail(label, 'missing level-one heading')
    if(/Internal Server Error|Application error|__next_error__/i.test(html)) fail(label, 'contains a framework error marker')

    const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(match => match[1])
    const duplicate_ids = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
    if(duplicate_ids.length) fail(label, `duplicate IDs: ${duplicate_ids.join(', ')}`)

    for(const match of html.matchAll(/<img\b([^>]*)>/gi))
    {
        if(!/\balt=["'][^"']*["']/i.test(match[1])) fail(label, 'image missing alt attribute')
    }
    for(const match of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi))
    {
        const attributes = match[1]
        const name = textContent(match[2])
        if(!name && !/\baria-label=["'][^"']+["']/i.test(attributes) && !/\baria-labelledby=["'][^"']+["']/i.test(attributes))
        {
            fail(label, 'button missing an accessible name')
        }
    }
}

for(const route of routes)
{
    const response = await fetch(`${origin}${route.path}`, {
        headers: route.cookie ? { cookie: route.cookie } : {},
        redirect: 'manual',
    })
    const body = await response.text()
    if(response.status !== 200)
    {
        fail(route.label, `HTTP ${response.status}`)
        continue
    }
    if(!(response.headers.get('content-type') || '').includes('text/html'))
    {
        fail(route.label, `unexpected content type ${response.headers.get('content-type') || 'missing'}`)
        continue
    }
    auditHtml(route.label, body)
    for(const [pattern, message] of route.matches || [])
    {
        if(!pattern.test(body))
        {
            const assets = [...body.matchAll(/\/api\/dungeon\/assets\/[^"'<>\\\s]+/g)].map(match => match[0])
            fail(route.label, `${message}; rendered dungeon assets: ${assets.join(', ') || 'none'}`)
        }
    }
    console.log(`PASS ${route.label}: HTTP 200, ${body.length} bytes`)
}

for(const [source, destination, expected_status] of [
    ['/class/DES3090?semester=FALL2026', '/class/DES3090/FALL2026', 308],
    ['/class/DES3090?semester=FALL2025', '/class/DES3090/FALL2025', 308],
    ['/class/DES3090?semester=fall2026', '/class/DES3090/FALL2026', 308],
    ['/class/DES3090', '/class/DES3090/FALL2026', 307],
    ['/class/DES3090/FALL2026/', '/class/DES3090/FALL2026', 308],
])
{
    const response = await fetch(`${origin}${source}`, { redirect: 'manual' })
    const location = response.headers.get('location')
    if(response.status !== expected_status || !location || new URL(location, origin).pathname !== destination)
    {
        fail('class semester redirect', `${source}: HTTP ${response.status}, location ${location}`)
    }
    else console.log(`PASS class semester redirect: ${source} → ${destination}`)
}

const missing_semester_response = await fetch(`${origin}/class/DES3090/FALL1900`, { redirect: 'manual' })
if(missing_semester_response.status !== 404) fail('unknown class semester', `HTTP ${missing_semester_response.status}, expected 404`)
else console.log('PASS unknown class semester: HTTP 404')

const hidden_response = await fetch(`${origin}/class/PREVIEW101/FALL2026/dungeon_preview`, { redirect: 'manual' })
const hidden_body = await hidden_response.text()
if(hidden_response.status !== 200 || !hidden_body.includes('Sign in to enter'))
{
    fail('private dungeon anonymous visibility', `HTTP ${hidden_response.status}; expected the public sign-in panel`)
}
else if(/<iframe\b|\/api\/dungeon\/assets\//i.test(hidden_body))
{
    fail('private dungeon anonymous visibility', 'protected encounter content was included before sign-in')
}
else console.log('PASS private dungeon anonymous visibility: sign-in panel without protected encounter content')

const homepage = await fetch(origin)
const required_headers = [
    'content-security-policy',
    'referrer-policy',
    'x-content-type-options',
    'x-frame-options',
]
for(const header of required_headers)
{
    if(!homepage.headers.get(header)) fail('homepage security headers', `missing ${header}`)
}
if(homepage.headers.get('x-powered-by')) fail('homepage security headers', 'framework identification header is present')

if(failures.length)
{
    failures.forEach(item => console.error(`FAIL ${item}`))
    process.exitCode = 1
}
else
{
    console.log(`PASS rendered route audit: ${routes.length} HTML routes and private visibility`)
}
