import nextEnv from '@next/env'
import fs from 'node:fs/promises'
import path from 'node:path'
nextEnv.loadEnvConfig(process.cwd())
if(!process.env.DATABASE_URL?.startsWith('file:')) throw new Error('Local SQLite required.')
const { PrismaClient } = await import('@prisma/client')
const { create__SESSIONtoken, get__SESSIONcookieName } = await import('../src/lib/authSession.js')
const prisma = new PrismaClient()
const origin = 'http://127.0.0.1:3000'
const adminCookie = `${get__SESSIONcookieName('admin')}=${await create__SESSIONtoken({ role: 'admin', subject: 'local-dungeon-preview-audit' })}`
const results = []
let fixtureStudent = null, fixtureCampaign = null
function check(label, condition) { results.push({ label, passed: Boolean(condition) }); if(!condition) process.exitCode = 1 }
async function request(path, cookie = '', body) {
    const response = await fetch(origin + path, { method: body ? 'POST' : 'GET', headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'Content-Type': 'application/json', Origin: origin } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'manual' })
    const text = await response.text()
    let data
    try { data = JSON.parse(text) } catch { data = null }
    return { status: response.status, data, text }
}
try {
    const campaigns = (await prisma.dungeonCampaign.findMany({
        where: { slug: { in: ['doorless-dungeon', 'black-goo-universe', 'roguelike'] } },
        include: { offering: { include: { class: true, semester: true } }, chambers: { include: { prerequisites: true } } },
    })).filter(campaign => campaign.offering.semester.year === 2026
        && campaign.offering.semester.season.trim().toUpperCase() === 'FALL'
        && campaign.offering.class.course_num === (campaign.slug === 'doorless-dungeon' ? 'DES3090' : 'PREVIEW101'))
    check('Doorless class campaign and two preview campaigns registered', campaigns.length === 3)
    for(const campaign of campaigns) {
        if(campaign.offering.class.course_num === 'PREVIEW101') check(`${campaign.slug}: no prerequisites`, campaign.chambers.every(chamber => chamber.prerequisites.length === 0))
        const article = campaign.chambers[0].articleSlug
        const pagePath = `/class/${campaign.offering.class.course_num}/FALL2026/${article}`
        const page = await request(pagePath, adminCookie)
        check(`${campaign.slug}: teacher page bound to own campaign`, page.status === 200 && page.text.includes(`/api/dungeon/assets/campaigns/${campaign.id}/${campaign.slug}/index.html`))
        const anonymous = await request(pagePath)
        check(`${campaign.slug}: public page has sign-in gate`, anonymous.status === 200 && !anonymous.text.includes('<iframe'))
        const files = await fs.readdir(path.join('private', 'dungeons', campaign.slug), { recursive: true })
        const assets = files.filter(file => /\.(html|css|js|json|png|woff)$/i.test(file))
        const assetResults = await Promise.all(assets.map(async file => {
            const url = `/api/dungeon/assets/campaigns/${campaign.id}/${campaign.slug}/${file.replaceAll('\\', '/')}`
            return (await request(url, adminCookie)).status === 200
        }))
        check(`${campaign.slug}: all ${assets.length} bundle assets serve`, assetResults.every(Boolean))
    }
    const preview = await request('/class/PREVIEW101/FALL2026')
    check('preview class retains its two dungeon links', preview.status === 200 && !preview.text.includes('dungeon02__doorless_dungeon') && preview.text.includes('Black Gooey Universe') && preview.text.includes('Dungeon Runs'))
    const designClass = await request('/class/DES3090/FALL2026')
    check('DES3090 lists Doorless', designClass.status === 200 && designClass.text.includes('dungeon02__doorless_dungeon'))
    const doorless = campaigns.find(campaign => campaign.slug === 'doorless-dungeon')
    if(!doorless) throw new Error('Seed Doorless for DES3090 Fall 2026 before running this audit.')
    const stamp = Date.now()
    fixtureStudent = await prisma.student.create({ data: { PNum: `P_AUDIT_${stamp}`, first_name: 'Local', last_name: 'Run Audit', email: `audit-${stamp}@example.invalid` } })
    const offeringId = doorless.offeringId
    await prisma.join__STUDENTandOFFERING.create({ data: { studentId: fixtureStudent.id, offeringId } })
    fixtureCampaign = await prisma.dungeonCampaign.create({ data: { offeringId, slug: `audit-${stamp}`, name: 'Temporary local run audit', published: true, freePlayEnabled: false } })
    const cookie = `${get__SESSIONcookieName('student')}=${await create__SESSIONtoken({ role: 'student', subject: 'local-run-audit', student_id: fixtureStudent.id })}`
    const assetRoot = `/api/dungeon/assets/campaigns/${doorless.id}`
    check('enrolled student can load assigned bundle', (await request(`${assetRoot}/doorless-dungeon/index.html`, cookie)).status === 200)
    check('student cannot use campaign to load a different bundle', (await request(`${assetRoot}/black-goo-universe/index.html`, cookie)).status === 404)
    check('anonymous cannot load protected bundle', [401, 404].includes((await request(`${assetRoot}/doorless-dungeon/index.html`)).status))
    const startBody = { campaignId: fixtureCampaign.id, action: 'start' }
    check('inactive campaign rejects student start', (await request('/api/dungeon/play', cookie, startBody)).status === 403)
    const adminStart = await request('/api/dungeon/play', adminCookie, startBody)
    check('teacher preview works while off and is untracked', adminStart.status === 200 && adminStart.data.preview && adminStart.data.tracked === false && adminStart.data.run === null)
    check('teacher preview writes no run', await prisma.dungeonRun.count({ where: { campaignId: fixtureCampaign.id } }) === 0)
    await prisma.dungeonCampaign.update({ where: { id: fixtureCampaign.id }, data: { freePlayEnabled: true } })
    const started = await request('/api/dungeon/play', cookie, startBody)
    check('activated campaign starts tracked run', started.status === 201 && started.data.tracked && Number.isInteger(started.data.seed))
    const duplicate = await request('/api/dungeon/play', cookie, startBody)
    check('duplicate start preserves run and seed', duplicate.data?.run?.id === started.data?.run?.id && duplicate.data?.seed === started.data?.seed)
    await prisma.dungeonCampaign.update({ where: { id: fixtureCampaign.id }, data: { freePlayEnabled: false } })
    const finished = await request('/api/dungeon/play', cookie, { action: 'finish', campaignId: fixtureCampaign.id, runId: started.data?.run?.id, score: 123, outcome: 'escaped', stats: { turns: 50, kills: 3, relics: 3 }, extraCreditPoints: 999 })
    check('started run submits after pause with no auto-credit', finished.status === 200 && finished.data.run.score === 123 && finished.data.run.extraCreditPoints === 0 && Boolean(finished.data.run.endedAt))
    const review = await request(`/api/dungeon/runs?campaignId=${fixtureCampaign.id}`, adminCookie)
    check('teacher can inspect run details', review.status === 200 && review.data[0].stats.relics === 3 && review.data[0].review === 'pending')
    check('students cannot read teacher run log', [401, 403].includes((await request(`/api/dungeon/runs?campaignId=${fixtureCampaign.id}`, cookie)).status))
    const repeat = await request('/api/dungeon/play', cookie, { action: 'finish', campaignId: fixtureCampaign.id, runId: started.data.run.id, score: 999 })
    check('finished run cannot be overwritten', [404, 409].includes(repeat.status))
} finally {
    if(fixtureCampaign) await prisma.dungeonCampaign.delete({ where: { id: fixtureCampaign.id } })
    if(fixtureStudent) {
        await prisma.join__STUDENTandOFFERING.deleteMany({ where: { studentId: fixtureStudent.id } })
        await prisma.student.delete({ where: { id: fixtureStudent.id } })
    }
    await prisma.$disconnect()
    console.log(JSON.stringify(results, null, 2))
}
