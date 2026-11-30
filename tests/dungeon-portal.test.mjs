import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as portal from '../src/lib/dungeonPortal.mjs'
import * as validation from '../src/lib/apiValidationCore.mjs'
import { dungeon__UNLOCKstate } from '../src/lib/dungeonCore.js'
import { dungeon__PREVIEWhref } from '../src/lib/dungeonPresentation.js'

function harness() {
    let session = null
    const queries = [], writes = []
    const campaign = { id: 1, offeringId: 8, name: 'First encounter', slug: 'first', published: true, offering: { enrollments: [{ studentId: 5 }] } }
    const chambers = [
        { id: 10, campaignId: 1, campaign, configurationJson: JSON.stringify({ map: 'igoes-beholder', custom: 'preserved' }), published: true, responses: [], prerequisites: [] },
        { id: 20, campaignId: 2, campaign: { ...campaign, id: 2, name: 'Doorless' }, configurationJson: JSON.stringify({ map: 'doorless-dungeon' }), published: true, responses: [], prerequisites: [] },
        { id: 30, campaignId: 3, campaign: { ...campaign, id: 3, offeringId: 9 }, configurationJson: JSON.stringify({ map: 'doorless-dungeon' }), published: true, responses: [], prerequisites: [] },
    ]
    const prisma = { dungeonChamber: {
        async findMany({ where }) {
            queries.push(where)
            return chambers.filter(chamber =>
                (!where.id || where.id === chamber.id) && (!where.campaignId || where.campaignId === chamber.campaignId) &&
                (!where.published || chamber.published) && (!where.campaign?.published || chamber.campaign.published) &&
                (!where.campaign?.offeringId || where.campaign.offeringId === chamber.campaign.offeringId) &&
                (!where.campaign?.offering?.enrollments?.some || chamber.campaign.offering.enrollments.some(item => item.studentId === where.campaign.offering.enrollments.some.studentId)))
        },
        async findUnique({ where }) { return chambers.find(item => item.id === where.id) || null },
        async update({ where, data }) { writes.push({ where, data }); return Object.assign(chambers.find(item => item.id === where.id), data) },
    } }
    function load(file, name) {
        const context = vm.createContext({ ...portal, ...validation, URL, NextResponse: Response, prisma, dungeon__UNLOCKstate,
            get__SERVERsession: async () => session,
            admin__APIguard: async () => session?.role === 'admin' ? null : Response.json({ error: 'Unauthorized' }, { status: 401 }),
            input__RESPONSE: error => Response.json({ error: error.message }, { status: error.status || 500 }),
        })
        vm.runInContext(fs.readFileSync(file, 'utf8').replace(/^import .+\r?\n/gm, '').replace(/^export /gm, '') + `\nglobalThis.handler = ${name}`, context)
        return context.handler
    }
    const get = load('src/app/api/dungeon/portal/route.js', 'GET')
    const patch = load('src/app/api/dungeon/chambers/[id]/route.js', 'PATCH')
    return { chambers, queries, writes, login: value => { session = value },
        get: (query = 'campaignId=1&chamberId=10') => get(new Request(`http://test/api/dungeon/portal?${query}`)),
        save: body => patch(new Request('http://test/api/dungeon/chambers/10', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: '10' }) }),
    }
}

test('portal defaults preserve the original message and scope teacher previews to their actual chamber', () => {
    const h = harness()
    assert.deepEqual(portal.dungeonPortal(h.chambers[0]), { text: portal.DEFAULT_PORTAL_TEXT, destinationChamberId: 'default' })
    assert.equal(dungeon__PREVIEWhref({ id: 1, chambers: h.chambers }, { scoped: true }), '/api/dungeon/assets/campaigns/1/igoes-beholder/index.html?chamberId=10')
    for(const value of [null, {}, { text: '', destinationChamberId: null }, { text: 'Go', destinationChamberId: 0 }, { text: 'Go', destinationChamberId: '/external' }]) assert.throws(() => portal.validateDungeonPortal(value))
})

test('portal lookup and travel require authentication, enrollment, publication and completed prerequisites', async () => {
    const h = harness()
    assert.equal((await h.get()).status, 401)
    h.login({ role: 'student', student_id: 99 })
    assert.equal((await h.get()).status, 404)
    h.login({ role: 'student', student_id: 5 })
    assert.equal((await h.get('bundle=igoes-beholder')).status, 404)
    let result = await (await h.get()).json()
    assert.equal(result.destination.url, '/api/dungeon/assets/campaigns/2/doorless-dungeon/index.html?chamberId=20')
    assert.equal((await h.get('campaignId=1&chamberId=10&follow=1')).status, 403)
    h.chambers[0].responses.push({ studentId: 5, completedAt: '2026-10-04', body: '' })
    assert.equal((await h.get('campaignId=1&chamberId=10&follow=1')).status, 200)
    h.chambers[1].published = false
    result = await (await h.get()).json()
    assert.equal(result.destination, null, 'does not substitute an available chamber from another class')
    h.chambers[1].published = true
    h.chambers[1].prerequisites = [{ prerequisite: { id: 9, title: 'Required', responses: [] } }]
    result = await (await h.get()).json()
    assert.equal(result.destination, null)
    assert.match(result.unavailable, /locked/)
    h.chambers[0].prerequisites = h.chambers[1].prerequisites
    assert.equal((await h.get()).status, 403)
    h.login({ role: 'admin' })
    assert.equal((await (await h.get()).json()).destination.state.viewer.role, 'admin')
})

test('teachers can change portal copy and destination without losing the chamber configuration', async () => {
    const h = harness()
    h.login({ role: 'student', student_id: 5 })
    assert.equal((await h.save({ portal: { text: 'Onward', destinationChamberId: 20 } })).status, 401)
    assert.equal(h.writes.length, 0)
    h.login({ role: 'admin' })
    for(const destinationChamberId of [10, 30, 999]) assert.equal((await h.save({ portal: { text: 'Onward', destinationChamberId } })).status, 400)
    assert.equal((await h.save({ portal: { text: ' Enter the next chamber! ', destinationChamberId: 20 } })).status, 200)
    const config = JSON.parse(h.chambers[0].configurationJson)
    assert.equal(config.map, 'igoes-beholder')
    assert.equal(config.custom, 'preserved')
    assert.equal((await (await h.get()).json()).text, 'Enter the next chamber!')
    await h.save({ portal: { text: 'See you in class.', destinationChamberId: null } })
    assert.equal((await (await h.get()).json()).destination, null)
})
