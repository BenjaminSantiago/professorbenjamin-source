import { Input__ERROR } from './apiValidationCore.mjs'

export const DUNGEON_ENTITY_KINDS = ['ENEMY', 'SPELL', 'WEAPON', 'ITEM']
export const DUNGEON_TEST_STUDENT_PNUM = 'P420666'

export function dungeon__ASSETrequest(segments)
{
    if(!Array.isArray(segments) || segments.length === 0)
    {
        throw new Input__ERROR('Dungeon asset path is missing.')
    }
    if(segments.some(segment => !segment || segment === '.' || segment === '..' || segment.includes('\\')))
    {
        throw new Input__ERROR('Dungeon asset path is invalid.')
    }

    const campaign_id = (segments[0] === 'campaigns' || segments[0] === 'uploads')
        ? Number(segments[1])
        : null
    if(campaign_id !== null && (!Number.isSafeInteger(campaign_id) || campaign_id < 1))
    {
        throw new Input__ERROR('Dungeon campaign path is invalid.')
    }

    if(segments[0] === 'campaigns')
    {
        if(segments.length < 4) throw new Input__ERROR('Dungeon campaign asset path is incomplete.')
        return { campaignId: campaign_id, fileSegments: segments.slice(2), scope: 'campaign' }
    }
    if(segments[0] === 'uploads')
    {
        if(segments.length !== 3) throw new Input__ERROR('Dungeon upload path is invalid.')
        return { campaignId: campaign_id, fileSegments: segments, scope: 'upload' }
    }

    return { campaignId: null, fileSegments: segments, scope: 'teacher-source' }
}

export function dungeon__PUBLISHEDview(campaign)
{
    return {
        ...campaign,
        chambers: campaign.chambers.filter(chamber => chamber.published),
    }
}

export function dungeon__CAMPAIGNassetPath(value, campaign_id)
{
    if(value == null || value === '') return null
    const asset_path = typeof value === 'string' ? value.trim() : ''
    if(!asset_path || asset_path.length > 300 || asset_path.includes('?') || asset_path.includes('#'))
    {
        throw new Input__ERROR('Asset path must be a protected dungeon asset URL.')
    }

    let decoded
    try { decoded = decodeURIComponent(asset_path) }
    catch { throw new Input__ERROR('Asset path is invalid.') }
    if(decoded !== asset_path || decoded.includes('\\')) throw new Input__ERROR('Asset path is invalid.')

    const prefix = '/api/dungeon/assets/'
    if(!asset_path.startsWith(prefix)) throw new Input__ERROR('Asset path must use the protected dungeon asset route.')

    const request = dungeon__ASSETrequest(asset_path.slice(prefix.length).split('/'))
    if(request.campaignId !== campaign_id || !['campaign', 'upload'].includes(request.scope))
    {
        throw new Input__ERROR('Asset path must belong to this dungeon campaign.')
    }
    return asset_path
}

export function dungeon__PAGEslugs(data)
{
    const campaignSlug = String(data?.dungeonCampaignSlug ?? data?.dungeon_campaign_slug ?? '').trim().toLowerCase()
    const chamberSlug = String(data?.dungeonChamberSlug ?? data?.dungeon_chamber_slug ?? '').trim().toLowerCase()
    if(!campaignSlug && !chamberSlug) return null
    if(!campaignSlug || !chamberSlug) throw new Input__ERROR('Dungeon page binding requires both campaign and chamber slugs.')
    return {
        campaignSlug: dungeon__SLUG(campaignSlug, 'Dungeon campaign slug'),
        chamberSlug : dungeon__SLUG(chamberSlug, 'Dungeon chamber slug'),
    }
}

export function dungeon__PAGEbindingDeclared(data)
{
    const numeric_fields = [
        data?.dungeonCampaignId,
        data?.dungeon_campaign_id,
        data?.dungeonChamberId,
        data?.dungeon_chamber_id,
    ]
    if(numeric_fields.some(value => value !== undefined && value !== null && value !== '')) return true

    return Boolean(dungeon__PAGEslugs(data))
}

export function dungeon__SCOPEmarkdown(markdown, campaign_id)
{
    const id = Number(campaign_id)
    if(!Number.isSafeInteger(id) || id < 1) throw new Input__ERROR('Dungeon campaign is invalid.')

    return String(markdown).replace(
        /\/api\/dungeon\/assets\/(?!campaigns\/|uploads\/)([a-z0-9][a-z0-9/_-]*\.[a-z0-9]+)/gi,
        `/api/dungeon/assets/campaigns/${id}/$1`
    )
}

export function dungeon__OMITembeds(markdown)
{
    return String(markdown).replace(
        /^\[fold-canvas:\/api\/dungeon\/assets\/[^\]\r\n]+\]\s*$/gim,
        ''
    )
}

export function dungeon__SLUG(value, label = 'Slug')
{
    const slug = String(value || '').trim().toLowerCase()
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80)
    {
        throw new Input__ERROR(`${label} must use lowercase letters, numbers, and single hyphens.`)
    }
    return slug
}

export function dungeon__JSON(value, label = 'Configuration', maximum = 24 * 1024)
{
    if(value == null || value === '') return null

    let parsed = value
    if(typeof value === 'string')
    {
        if(value.length > maximum) throw new Input__ERROR(`${label} is too large.`)
        try { parsed = JSON.parse(value) }
        catch { throw new Input__ERROR(`${label} must be valid JSON.`) }
    }

    if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    {
        throw new Input__ERROR(`${label} must be a JSON object.`)
    }

    const normalized = JSON.stringify(parsed)
    if(normalized.length > maximum) throw new Input__ERROR(`${label} is too large.`)
    return normalized
}

export function dungeon__MAPupdate(nodes, allowed_ids)
{
    if(!Array.isArray(nodes) || nodes.length > 250)
    {
        throw new Input__ERROR('Dungeon map nodes must be an array of 250 items or fewer.')
    }

    const allowed = new Set(Array.from(allowed_ids || [], Number))
    if(nodes.length !== allowed.size)
    {
        throw new Input__ERROR('The dungeon map changed while you were editing it. Reload and try again.', 409)
    }

    const seen = new Set()
    const normalized = nodes.map((node, index) =>
    {
        const id = Number(node?.id)
        const map_x = Number(node?.mapX)
        const map_y = Number(node?.mapY)
        if(!Number.isSafeInteger(id) || !allowed.has(id) || seen.has(id))
        {
            throw new Input__ERROR(`Dungeon map node ${index + 1} is invalid.`)
        }
        if(!Number.isInteger(map_x) || map_x < 0 || map_x > 2000)
        {
            throw new Input__ERROR('Dungeon map X positions must be whole numbers between 0 and 2000.')
        }
        if(!Number.isInteger(map_y) || map_y < 0 || map_y > 1200)
        {
            throw new Input__ERROR('Dungeon map Y positions must be whole numbers between 0 and 1200.')
        }

        const raw_prerequisites = node?.prerequisiteIds ?? []
        if(!Array.isArray(raw_prerequisites) || raw_prerequisites.length > 249)
        {
            throw new Input__ERROR('Dungeon prerequisites must be an array.')
        }
        const prerequisite_ids = Array.from(new Set(raw_prerequisites.map(Number)))
        if(
            prerequisite_ids.length !== raw_prerequisites.length ||
            prerequisite_ids.some(prerequisite_id =>
                !Number.isSafeInteger(prerequisite_id) ||
                !allowed.has(prerequisite_id) ||
                prerequisite_id === id
            )
        )
        {
            throw new Input__ERROR('Dungeon prerequisites must be unique chambers from the same semester map.')
        }

        seen.add(id)
        return { id, mapX: map_x, mapY: map_y, prerequisiteIds: prerequisite_ids }
    })

    if(seen.size !== allowed.size || [...allowed].some(id => !seen.has(id)))
    {
        throw new Input__ERROR('The dungeon map changed while you were editing it. Reload and try again.', 409)
    }

    const graph = new Map(normalized.map(node => [node.id, node.prerequisiteIds]))
    const visiting = new Set()
    const visited = new Set()
    function visit(id)
    {
        if(visiting.has(id)) throw new Input__ERROR('Dungeon dependencies cannot form a cycle.')
        if(visited.has(id)) return
        visiting.add(id)
        for(const prerequisite_id of graph.get(id) || []) visit(prerequisite_id)
        visiting.delete(id)
        visited.add(id)
    }
    for(const id of graph.keys()) visit(id)

    return normalized
}

export function dungeon__UNLOCKstate(campaign, student_id)
{
    const roster_ids = new Set(campaign.offering.enrollments
        .filter(item => item.student?.PNum !== DUNGEON_TEST_STUDENT_PNUM)
        .map(item => item.studentId))

    return campaign.chambers.map(chamber =>
    {
        const submitted_responses = chamber.responses.filter(item => String(item.body || '').trim())
        const response_ids = new Set(submitted_responses.map(item => item.studentId))
        const completed_ids = new Set(chamber.responses
            .filter(item => item.completedAt && roster_ids.has(item.studentId))
            .map(item => item.studentId))
        const own_response = student_id
            ? chamber.responses.find(item => item.studentId === student_id) || null
            : null
        const own_submitted = Boolean(String(own_response?.body || '').trim())
        const roster_complete = roster_ids.size > 0 && [...roster_ids].every(id => response_ids.has(id))
        const prerequisites = (chamber.prerequisites || []).map(dependency =>
        {
            const prerequisite = dependency.prerequisite || null
            const completed = Boolean(prerequisite?.responses?.some(response =>
                response.studentId === student_id && response.completedAt
            ))
            return {
                id       : dependency.prerequisiteId ?? prerequisite?.id,
                title    : prerequisite?.title || 'Required dungeon',
                completed,
            }
        })
        const dependencies_complete = prerequisites.every(item => item.completed)

        return {
            id                : chamber.id,
            slug              : chamber.slug,
            title             : chamber.title,
            articleSlug       : chamber.articleSlug,
            prompt            : chamber.prompt,
            sortOrder         : chamber.sortOrder,
            mapX              : chamber.mapX,
            mapY              : chamber.mapY,
            unlocked          : dependencies_complete,
            prerequisites,
            blockedBy         : prerequisites.filter(item => !item.completed),
            responseRequired  : chamber.responseRequired,
            requireWholeRoster: chamber.requireWholeRoster,
            completed         : Boolean(own_response?.completedAt),
            completedAt       : own_response?.completedAt || null,
            completedCount    : completed_ids.size,
            submitted         : own_submitted,
            response          : own_response?.body || '',
            submittedCount    : response_ids.size,
            rosterCount       : roster_ids.size,
            rosterComplete    : roster_complete,
        }
    })
}
