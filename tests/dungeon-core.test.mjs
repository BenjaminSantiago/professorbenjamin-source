import test from 'node:test'
import assert from 'node:assert/strict'
import {
    dungeon__ASSETrequest,
    dungeon__CAMPAIGNassetPath,
    dungeon__MAPupdate,
    dungeon__OMITembeds,
    dungeon__PAGEbindingDeclared,
    dungeon__PUBLISHEDview,
    dungeon__PAGEslugs,
    dungeon__SCOPEmarkdown,
    dungeon__SLUG,
    dungeon__UNLOCKstate,
} from '../src/lib/dungeonCore.js'

function campaign__WITH(responses = [])
{
    return {
        offering: { enrollments: [{ studentId: 11 }, { studentId: 22 }] },
        chambers: [
            {
                id: 1, slug: 'first', title: 'First', sortOrder: 0,
                articleSlug: 'first-page', prompt: 'Respond', responseRequired: true,
                requireWholeRoster: true, published: true, responses,
            },
            {
                id: 2, slug: 'second', title: 'Second', sortOrder: 1,
                articleSlug: 'second-page', prompt: 'Continue', responseRequired: true,
                requireWholeRoster: false, published: false, responses: [],
            },
            {
                id: 3, slug: 'third', title: 'Third', sortOrder: 2,
                articleSlug: 'third-page', prompt: null, responseRequired: false,
                requireWholeRoster: false, published: true, responses: [],
            },
        ],
    }
}

function campaign__SEQUENTIAL(responses = [])
{
    const campaign = campaign__WITH(responses)
    campaign.chambers[1].prerequisites = [{
        prerequisiteId: 1,
        prerequisite  : { id: 1, title: 'First', responses },
    }]
    campaign.chambers[2].prerequisites = [{
        prerequisiteId: 2,
        prerequisite  : { id: 2, title: 'Second', responses: campaign.chambers[1].responses },
    }]
    return campaign
}

test('a successful encounter completion unlocks the next sequential chamber', () =>
{
    const partial = dungeon__UNLOCKstate(campaign__SEQUENTIAL([{ studentId: 11, body: 'Mine' }]), 11)
    assert.equal(partial[0].unlocked, true)
    assert.equal(partial[0].rosterComplete, false)
    assert.equal(partial[1].unlocked, false)

    const complete = dungeon__UNLOCKstate(campaign__SEQUENTIAL([
        { studentId: 11, body: 'Mine', completedAt: new Date('2026-08-30T12:00:00.000Z') },
        { studentId: 22, body: 'Theirs' },
    ]), 11)
    assert.equal(complete[0].rosterComplete, true)
    assert.equal(complete[1].unlocked, true)
    assert.equal(complete[2].unlocked, false)
})

test('encounter completion is independent from writing and advances the sequence', () =>
{
    const state = dungeon__UNLOCKstate(campaign__SEQUENTIAL([
        { studentId: 11, body: '', completedAt: new Date('2026-08-29T18:00:00.000Z') },
    ]), 11)

    assert.equal(state[0].completed, true)
    assert.equal(state[0].completedAt.toISOString(), '2026-08-29T18:00:00.000Z')
    assert.equal(state[0].completedCount, 1)
    assert.equal(state[0].submitted, false)
    assert.equal(state[0].submittedCount, 0)
    assert.equal(state[1].unlocked, true)
})

test('completion totals count current students who finished, independently of writing', () =>
{
    const state = dungeon__UNLOCKstate(campaign__WITH([
        { studentId: 11, body: '', completedAt: new Date('2026-09-14T12:00:00.000Z') },
        { studentId: 22, body: 'Written but not completed', completedAt: null },
        { studentId: 99, body: '', completedAt: new Date('2026-09-14T11:00:00.000Z') },
    ]))

    assert.equal(state[0].completedCount, 1)
    assert.equal(state[0].rosterCount, 2)
    assert.equal(state[0].completed, false)
    assert.equal(state[2].completedCount, 0)
})

test('test student is excluded from completion totals while retaining personal completion and progression', () =>
{
    const campaign = campaign__SEQUENTIAL([
        { studentId: 11, body: '', completedAt: new Date('2026-09-14T12:00:00.000Z') },
        { studentId: 66, body: '', completedAt: new Date('2026-09-14T13:00:00.000Z') },
    ])
    campaign.offering.enrollments = [
        { studentId: 11, student: { PNum: 'P000011' } },
        { studentId: 22, student: { PNum: 'P000022' } },
        { studentId: 66, student: { PNum: 'P420666' } },
    ]
    campaign.chambers[1].published = true

    const test_state = dungeon__UNLOCKstate(dungeon__PUBLISHEDview(campaign), 66)
    assert.equal(test_state[0].completedCount, 1)
    assert.equal(test_state[0].rosterCount, 2)
    assert.equal(test_state[0].completed, true)
    assert.equal(test_state[0].completedAt.toISOString(), '2026-09-14T13:00:00.000Z')
    assert.equal(test_state[1].unlocked, true)

    const real_state = dungeon__UNLOCKstate(dungeon__PUBLISHEDview(campaign), 22)
    assert.equal(real_state[0].completedCount, 1)
    assert.equal(real_state[0].rosterCount, 2)
    assert.equal(real_state[0].completed, false)
    assert.equal(real_state[1].unlocked, false)

    campaign.offering.enrollments = campaign.offering.enrollments.filter(item => item.studentId === 66)
    const test_only = dungeon__UNLOCKstate(dungeon__PUBLISHEDview(campaign), 66)
    assert.equal(test_only[0].completedCount, 0)
    assert.equal(test_only[0].rosterCount, 0)
    assert.equal(test_only[0].completed, true)
    assert.equal(test_only[1].unlocked, true)
})

test('dungeon slugs accept stable URL segments and reject traversal-like values', () =>
{
    assert.equal(dungeon__SLUG('  First-Chamber  '), 'first-chamber')
    assert.throws(() => dungeon__SLUG('../first'), /lowercase letters/)
    assert.throws(() => dungeon__SLUG('two--hyphens'), /lowercase letters/)
})

test('student progression can be reduced to published chambers only', () =>
{
    const visible = dungeon__PUBLISHEDview(campaign__WITH([
        { studentId: 11, body: 'Mine', completedAt: new Date('2026-08-30T12:00:00.000Z') },
        { studentId: 22, body: 'Theirs' },
    ]))
    visible.chambers[1].prerequisites = [{
        prerequisiteId: 1,
        prerequisite: { id: 1, title: 'First', responses: visible.chambers[0].responses },
    }]
    assert.deepEqual(visible.chambers.map(chamber => chamber.id), [1, 3])
    assert.equal(dungeon__UNLOCKstate(visible, 11)[1].unlocked, true)
})

test('explicit semester-map prerequisites require each successful dungeon ending', () =>
{
    const campaign = campaign__WITH()
    campaign.chambers[2].prerequisites = [1, 2].map(prerequisiteId => ({
        prerequisiteId,
        prerequisite: {
            id       : prerequisiteId,
            title    : prerequisiteId === 1 ? 'First' : 'Second',
            responses: [{
                studentId : 11,
                completedAt: prerequisiteId === 1 ? new Date('2026-08-30T12:00:00.000Z') : null,
            }],
        },
    }))

    const blocked = dungeon__UNLOCKstate(campaign, 11)[2]
    assert.equal(blocked.unlocked, false)
    assert.deepEqual(blocked.blockedBy.map(item => item.id), [2])

    campaign.chambers[2].prerequisites[1].prerequisite.responses[0].completedAt = new Date('2026-08-30T13:00:00.000Z')
    const unlocked = dungeon__UNLOCKstate(campaign, 11)[2]
    assert.equal(unlocked.unlocked, true)
    assert.deepEqual(unlocked.blockedBy, [])
})

test('semester dungeon maps accept multi-part requirements and reject cycles or stale maps', () =>
{
    const nodes = dungeon__MAPupdate([
        { id: 1, mapX: 10, mapY: 20, prerequisiteIds: [] },
        { id: 2, mapX: 250, mapY: 20, prerequisiteIds: [1] },
        { id: 3, mapX: 490, mapY: 20, prerequisiteIds: [1, 2] },
        { id: 4, mapX: 730, mapY: 20, prerequisiteIds: [1, 2, 3] },
    ], [1, 2, 3, 4])
    assert.deepEqual(nodes[3].prerequisiteIds, [1, 2, 3])

    assert.throws(() => dungeon__MAPupdate([
        { id: 1, mapX: 10, mapY: 20, prerequisiteIds: [2] },
        { id: 2, mapX: 250, mapY: 20, prerequisiteIds: [1] },
    ], [1, 2]), /cannot form a cycle/)
    assert.throws(() => dungeon__MAPupdate([
        { id: 1, mapX: 10, mapY: 20, prerequisiteIds: [] },
    ], [1, 2]), /changed while you were editing/)
})

test('dungeon asset paths distinguish teacher source, campaign bundles, and scoped uploads', () =>
{
    assert.deepEqual(dungeon__ASSETrequest(['igoes-beholder', 'index.html']), {
        campaignId: null,
        fileSegments: ['igoes-beholder', 'index.html'],
        scope: 'teacher-source',
    })
    assert.deepEqual(dungeon__ASSETrequest(['campaigns', '12', 'igoes-beholder', 'index.html']), {
        campaignId: 12,
        fileSegments: ['igoes-beholder', 'index.html'],
        scope: 'campaign',
    })
    assert.deepEqual(dungeon__ASSETrequest(['uploads', '12', 'image.png']), {
        campaignId: 12,
        fileSegments: ['uploads', '12', 'image.png'],
        scope: 'upload',
    })
    assert.throws(() => dungeon__ASSETrequest(['uploads', 'nope', 'image.png']), /campaign path/)
    assert.throws(() => dungeon__ASSETrequest(['campaigns', '12', '..', 'index.html']), /asset path/)
})

test('entity graphics must use the same campaign-scoped protected route', () =>
{
    assert.equal(
        dungeon__CAMPAIGNassetPath('/api/dungeon/assets/uploads/12/image.png', 12),
        '/api/dungeon/assets/uploads/12/image.png'
    )
    assert.equal(
        dungeon__CAMPAIGNassetPath('/api/dungeon/assets/campaigns/12/igoes-beholder/assets/parts/eye.png', 12),
        '/api/dungeon/assets/campaigns/12/igoes-beholder/assets/parts/eye.png'
    )
    assert.throws(
        () => dungeon__CAMPAIGNassetPath('/api/dungeon/assets/uploads/13/image.png', 12),
        /belong to this dungeon campaign/
    )
    assert.throws(() => dungeon__CAMPAIGNassetPath('https://example.com/image.png', 12), /protected dungeon asset route/)
})

test('dungeon page bindings use stable slugs and scope raw bundles to the resolved campaign', () =>
{
    assert.deepEqual(dungeon__PAGEslugs({
        dungeonCampaignSlug: ' Igoes-Beholder-Preview ',
        dungeonChamberSlug: 'The-Chamber-As-A-Page',
    }), {
        campaignSlug: 'igoes-beholder-preview',
        chamberSlug: 'the-chamber-as-a-page',
    })
    assert.throws(() => dungeon__PAGEslugs({ dungeonCampaignSlug: 'campaign-only' }), /requires both/)
    assert.equal(dungeon__PAGEbindingDeclared({}), false)
    assert.equal(dungeon__PAGEbindingDeclared({ dungeonCampaignId: 2 }), true)
    assert.equal(dungeon__PAGEbindingDeclared({
        dungeonCampaignSlug: 'igoes-beholder',
        dungeonChamberSlug: 'entrance',
    }), true)

    const markdown = '[fold-canvas:/api/dungeon/assets/igoes-beholder/index.html|Dungeon|VIEW]'
    assert.equal(
        dungeon__SCOPEmarkdown(markdown, 17),
        '[fold-canvas:/api/dungeon/assets/campaigns/17/igoes-beholder/index.html|Dungeon|VIEW]'
    )
    assert.equal(
        dungeon__SCOPEmarkdown('/api/dungeon/assets/uploads/17/image.png', 17),
        '/api/dungeon/assets/uploads/17/image.png'
    )
    assert.equal(dungeon__OMITembeds(`Before\n\n${markdown}\n\nAfter`), 'Before\n\n\nAfter')
})
