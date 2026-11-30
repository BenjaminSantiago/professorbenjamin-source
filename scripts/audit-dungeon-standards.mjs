import nextEnv from '@next/env'
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dungeon__SHAREDasset } from '../src/lib/dungeonSharedAssets.mjs'

nextEnv.loadEnvConfig(process.cwd())
const [{ PrismaClient }, { create__SESSIONtoken, get__SESSIONcookieName }] = await Promise.all([
    import('@prisma/client'), import('../src/lib/authSession.js'),
])
const prisma = new PrismaClient()
const origin = process.env.AUDIT_ORIGIN || 'http://127.0.0.1:3000'
const bundles = ['igoes-beholder', 'doorless-dungeon', 'black-goo-universe', 'roguelike']
const shared = [
    'runtime.js', 'interface.js', 'audio.js', 'style.css', 'fonts/igoe-dialogue.woff', 'mespeak/mespeak.js', 'mespeak/mespeak-core.js',
    'mespeak/voices/en/en-us.json',
    ...[0, 1, 2, 3].map(index => `portal/portal__0${index}.png`),
    ...['idle__00', 'idle__01', 'talk__01', 'talk__02'].map(frame => `parts/IGOE__${frame}.png`),
]
let checked = 0
function check(condition, label) {
    checked++
    if (!condition) throw new Error(label)
}
async function cookie(role, extra = {}) {
    return `${get__SESSIONcookieName(role)}=${await create__SESSIONtoken({ role, subject: 'local-standards-audit', ...extra })}`
}
async function request(url, session = '') {
    return fetch(origin + url, { headers: session ? { cookie: session } : {}, redirect: 'manual' })
}
function digest(bytes) { return createHash('sha256').update(bytes).digest('hex') }
async function verifyBundle(base, bundle, session) {
    const page = await request(`${base}/${bundle}/index.html`, session)
    check(page.status === 200, `${bundle}: index unavailable (${page.status})`)
    const html = await page.text()
    check(['runtime.js', 'interface.js', 'audio.js', 'style.css'].every(file => html.includes(`shared/${file}`)), `${bundle}: missing shared runtime or styles`)
    for (const file of shared) {
        const response = await request(`${base}/${bundle}/shared/${file}`, session)
        check(response.status === 200, `${bundle}: ${file} unavailable (${response.status})`)
        const original = dungeon__SHAREDasset([bundle, 'shared', ...file.split('/')])
        const expected = await fs.readFile(['private', 'dungeons', ...original].join('/'))
        check(digest(Buffer.from(await response.arrayBuffer())) === digest(expected), `${bundle}: ${file} differs from shared source`)
        const type = response.headers.get('content-type') || ''
        const expectedType = file.endsWith('.js') ? 'javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.png') ? 'image/png' : file.endsWith('.woff') ? 'font/woff' : 'application/json'
        check(type.includes(expectedType), `${bundle}: ${file} has wrong content type`)
    }
}

try {
    const admin = await cookie('admin')
    const outsider = await cookie('student', { student_id: 2147483647 })
    for (const bundle of bundles) {
        const base = '/api/dungeon/assets'
        await verifyBundle(base, bundle, admin)
        check((await request(`${base}/${bundle}/shared/runtime.js`)).status === 401, `${bundle}: anonymous shared access`)
        check((await request(`${base}/${bundle}/shared/runtime.js`, outsider)).status === 404, `${bundle}: student raw source access`)
        check((await request(`${base}/${bundle}/shared/src/app.js`, admin)).status === 404, `${bundle}: unknown shared alias exposed`)
        console.log(`PASS ${bundle}: shared assets match source bytes, MIME types and access rules`)
    }
    check((await request('/teacher/dungeon/sound-lab', admin)).status === 200, 'Teacher Sound Lab page missing')
    check((await request('/api/dungeon/assets/sound-lab/index.html', admin)).status === 200, 'Teacher Sound Lab assets missing')
    check((await request('/api/dungeon/assets/sound-lab/index.html', outsider)).status === 404, 'Sound Lab exposed to student')
    check((await request('/api/dungeon/audio')).status === 401, 'Anonymous audio settings access')
    check((await request('/api/dungeon/audio', admin)).status === 200, 'Teacher audio settings unavailable')
    check((await request('/api/dungeon/audio', outsider)).status === 200, 'Authenticated player audio settings unavailable')
    const deniedAudioWrite = await fetch(origin + '/api/dungeon/audio', { method: 'POST', headers: { cookie: outsider, 'Content-Type': 'application/json' }, body: '{}' })
    check(deniedAudioWrite.status === 401, 'Student audio edit allowed')
    const deniedAudioUpload = await fetch(origin + '/api/dungeon/audio', { method: 'PUT', headers: { cookie: outsider }, body: new FormData() })
    check(deniedAudioUpload.status === 401, 'Student audio upload allowed')
    console.log('PASS admin Sound Lab, player audio settings and denied student writes')
    const portalChambers = await prisma.dungeonChamber.findMany({ where: { configurationJson: { contains: 'igoes-beholder' } }, select: { id: true, campaignId: true } })
    check((await request('/api/dungeon/portal')).status === 401, 'Anonymous portal access')
    for(const chamber of portalChambers) {
        const response = await request(`/api/dungeon/portal?campaignId=${chamber.campaignId}&chamberId=${chamber.id}&follow=1`, admin)
        check(response.status === 200 && response.headers.get('content-type')?.includes('application/json'), 'Teacher portal unavailable')
        const portal = await response.json()
        check(Boolean(portal.text) && portal.source?.chamberId === chamber.id, 'Wrong portal configuration')
        if(portal.destination) check((await request(portal.destination.url, admin)).status === 200, 'Configured portal destination unavailable')
    }
    console.log(`PASS ${portalChambers.length} teacher portal configurations and destination assets`)
    const campaigns = await prisma.dungeonCampaign.findMany({
        where: { published: true, offering: { enrollments: { some: {} } } },
        include: { chambers: { where: { published: true } }, offering: { include: { enrollments: { take: 1 } } } },
    })
    let scoped = 0
    for (const campaign of campaigns) {
        const allowed = new Set(campaign.chambers.map(chamber => {
            try { return JSON.parse(chamber.configurationJson || '{}').map || 'igoes-beholder' } catch { return 'igoes-beholder' }
        }))
        const student = await cookie('student', { student_id: campaign.offering.enrollments[0].studentId })
        const base = `/api/dungeon/assets/campaigns/${campaign.id}`
        for (const bundle of bundles) {
            if (allowed.has(bundle)) {
                await verifyBundle(base, bundle, student)
                check((await request(`${base}/${bundle}/shared/runtime.js`, outsider)).status === 404, `${bundle}: outsider campaign access`)
                scoped++
            } else {
                check((await request(`${base}/${bundle}/shared/runtime.js`, student)).status === 404, `${bundle}: unrelated bundle access`)
            }
        }
    }
    console.log(scoped ? `PASS ${scoped} enrolled-student campaign bundles, including shared aliases` : 'SKIP enrolled-student checks: no published campaign with enrollment')
    console.log(`PASS ${checked} read-only HTTP checks`)
} finally {
    await prisma.$disconnect()
}
