import nextEnv from '@next/env'
import fs from 'node:fs/promises'
import matter from 'gray-matter'

nextEnv.loadEnvConfig(process.cwd())

const [{ PrismaClient }, { create__SESSIONtoken, get__SESSIONcookieName }, { dungeon__PAGEslugs }] = await Promise.all([
    import('@prisma/client'),
    import('../src/lib/authSession.js'),
    import('../src/lib/dungeonCore.js'),
])

const prisma = new PrismaClient()
const origin = process.env.AUDIT_ORIGIN || 'http://127.0.0.1:3000'
const results = []

function record(label, actual, expected)
{
    const passed = Array.isArray(expected) ? expected.includes(actual) : actual === expected
    results.push({ label, actual, expected, passed })
}

async function status(path, cookie = '')
{
    const response = await fetch(`${origin}${path}`, {
        headers: cookie ? { cookie } : {},
        redirect: 'manual',
    })
    return response.status
}

async function sessionCookie(role, extra = {})
{
    const token = await create__SESSIONtoken({ role, subject: `local-${role}-audit`, ...extra })
    return `${get__SESSIONcookieName(role)}=${token}`
}

try
{
    record('anonymous protected asset', await status('/api/dungeon/assets/igoes-beholder/index.html'), 401)

    const admin_cookie = await sessionCookie('admin')
    record('teacher raw source preview', await status('/api/dungeon/assets/igoes-beholder/index.html', admin_cookie), 200)

    const preview_source = await fs.readFile('content/PREVIEW101/FALL2026/dungeon_preview.md', 'utf8')
    const preview_slugs = dungeon__PAGEslugs(matter(preview_source).data)
    record('preview frontmatter campaign slug', preview_slugs?.campaignSlug, 'igoes-beholder-preview')
    record('preview frontmatter chamber slug', preview_slugs?.chamberSlug, 'the-chamber-as-a-page')

    const preview_offerings = await prisma.classOffering.findMany({
        where: {
            class: { course_num: 'PREVIEW101' },
            semester: { year: 2026 },
        },
        include: { semester: true },
    })
    const preview_offering = preview_offerings.find(item => item.semester.season.trim().toUpperCase() === 'FALL')
    record('preview matching offering count', preview_offerings.filter(item => item.semester.season.trim().toUpperCase() === 'FALL').length, 1)
    record('preview class offering resolves', Boolean(preview_offering), true)
    record('preview class offering season', preview_offering?.semester.season.trim().toUpperCase(), 'FALL')
    const exact_page_chamber = preview_offering && await prisma.dungeonChamber.findFirst({
        where: {
            slug: preview_slugs.chamberSlug,
            campaign: {
                offeringId: preview_offering.id,
                slug: preview_slugs.campaignSlug,
            },
        },
        select: { id: true, campaignId: true },
    })
    record('exact page gate query resolves', Boolean(exact_page_chamber), true)

    const preview_campaign = await prisma.dungeonCampaign.findFirst({
        where: {
            slug: 'igoes-beholder-preview',
            offering: {
                class: { course_num: 'PREVIEW101' },
                semester: { year: 2026 },
            },
        },
        include: { chambers: { where: { slug: 'the-chamber-as-a-page' } } },
    })
    record('private preview campaign exists', Boolean(preview_campaign), true)
    record('preview slug binding resolves one chamber', preview_campaign?.chambers.length, 1)
    if(preview_campaign)
    {
        record('preview campaign defaults private', preview_campaign.published, false)
        record('preview chamber exists', preview_campaign.chambers.length, 1)
        record('preview chamber defaults private', preview_campaign.chambers[0]?.published, false)
        record(
            'teacher campaign-scoped preview bundle',
            await status(`/api/dungeon/assets/campaigns/${preview_campaign.id}/igoes-beholder/index.html`, admin_cookie),
            200
        )
        record('teacher preview progression state', await status(`/api/dungeon/state?campaignId=${preview_campaign.id}`, admin_cookie), 200)

        const outsider_cookie = await sessionCookie('student', { student_id: 2147483647 })
        record(
            'student private preview bundle',
            await status(`/api/dungeon/assets/campaigns/${preview_campaign.id}/igoes-beholder/index.html`, outsider_cookie),
            404
        )
        record('student private preview state', await status(`/api/dungeon/state?campaignId=${preview_campaign.id}`, outsider_cookie), 404)
    }

    const campaign = await prisma.dungeonCampaign.findFirst({
        where: { published: true, offering: { enrollments: { some: {} } } },
        include: { offering: { include: { enrollments: { take: 1 } } } },
        orderBy: { id: 'asc' },
    })

    if(campaign)
    {
        const enrollment = campaign.offering.enrollments[0]
        const student_cookie = await sessionCookie('student', { student_id: enrollment.studentId })
        record('student raw teacher source', await status('/api/dungeon/assets/igoes-beholder/index.html', student_cookie), 404)
        record(
            'enrolled student campaign bundle',
            await status(`/api/dungeon/assets/campaigns/${campaign.id}/igoes-beholder/index.html`, student_cookie),
            200
        )
        record('enrolled student campaign state', await status(`/api/dungeon/state?campaignId=${campaign.id}`, student_cookie), 200)

        const unrelated = await prisma.student.findFirst({
            where: { enrollments: { none: { offeringId: campaign.offeringId } } },
            select: { id: true },
        })
        if(unrelated)
        {
            const unrelated_cookie = await sessionCookie('student', { student_id: unrelated.id })
            record(
                'unrelated student campaign bundle',
                await status(`/api/dungeon/assets/campaigns/${campaign.id}/igoes-beholder/index.html`, unrelated_cookie),
                404
            )
        }
    }

    for(const item of results)
    {
        const expected = Array.isArray(item.expected) ? item.expected.join(' or ') : item.expected
        console.log(`${item.passed ? 'PASS' : 'FAIL'} ${item.label}: ${item.actual} (expected ${expected})`)
    }

    if(!campaign) console.log('SKIP student campaign probes: no published campaign with enrollment exists locally')
    if(results.some(item => !item.passed)) process.exitCode = 1
}
finally
{
    await prisma.$disconnect()
}
