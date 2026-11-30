'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import DungeonCompletions from '@/components/admin/DungeonCompletions'
import DungeonRuns from '@/components/admin/DungeonRuns'
import DungeonSemesterMap from '@/components/admin/DungeonSemesterMap'
import DungeonPortals from '@/components/admin/DungeonPortals'
import TeacherAdminPage from '@/components/admin/TeacherAdminPage'
import { dungeon__PREVIEWhref } from '@/lib/dungeonPresentation'

const EMPTY_CAMPAIGN = { offeringId: '', name: '', slug: '' }
const EMPTY_CHAMBER = {
    title: '', slug: '', articleSlug: '', prompt: '', sortOrder: 0,
    published: false, responseRequired: true, requireWholeRoster: true,
    configuration: '{}',
}
const EMPTY_ENTITY = {
    kind: 'ENEMY', name: '', slug: '', stats: '{\n  "hp": 10\n}', assetPath: '', published: false,
}

function offering__LABEL(offering)
{
    return `${offering.semester.season.trim()} ${offering.semester.year} — ${offering.class.course_num} — ${offering.class.name}`
}

function campaign__LABEL(campaign)
{
    return `${offering__LABEL(campaign.offering)} — ${campaign.name}`
}

function campaign__PAGEhref(campaign)
{
    const chamber = campaign?.chambers?.find(item => String(item.articleSlug || '').trim())
    if(!chamber) return null

    const class_code = String(campaign.offering?.class?.course_num || '').trim()
    const season = String(campaign.offering?.semester?.season || '').trim().toUpperCase()
    const year = Number(campaign.offering?.semester?.year)
    if(!class_code || !season || !Number.isInteger(year)) return null

    return `/class/${encodeURIComponent(class_code)}/${encodeURIComponent(`${season}${year}`)}/${encodeURIComponent(chamber.articleSlug.trim())}`
}

function semesterMap__NODES(campaigns, offering_id)
{
    const source = campaigns
        .filter(item => item.offeringId === offering_id)
        .flatMap(item => item.chambers.map(chamber => ({
            id             : chamber.id,
            title          : chamber.title,
            published      : chamber.published,
            campaignName   : item.name,
            campaignSlug   : item.slug,
            mapX           : Number(chamber.mapX),
            mapY           : Number(chamber.mapY),
            prerequisiteIds: (chamber.prerequisites || []).map(dependency => dependency.prerequisiteId),
        })))

    const occupied = new Set()
    return source.map((node, index) =>
    {
        const fallback = {
            mapX: 64 + ((index % 6) * 240),
            mapY: 64 + ((Math.floor(index / 6) % 8) * 140),
        }
        const valid = Number.isInteger(node.mapX) && Number.isInteger(node.mapY)
        const position = valid ? `${node.mapX}:${node.mapY}` : ''
        const coordinates = valid && !occupied.has(position)
            ? { mapX: node.mapX, mapY: node.mapY }
            : fallback
        occupied.add(`${coordinates.mapX}:${coordinates.mapY}`)
        return { ...node, ...coordinates }
    })
}

export default function TeacherDungeon__PAGE()
{
    const [offerings, setOfferings] = useState([])
    const [campaigns, setCampaigns] = useState([])
    const [campaignId, setCampaignId] = useState('')
    const [campaignForm, setCampaignForm] = useState(EMPTY_CAMPAIGN)
    const [chamberForm, setChamberForm] = useState(EMPTY_CHAMBER)
    const [entityForm, setEntityForm] = useState(EMPTY_ENTITY)
    const [mapEdit, setMapEdit] = useState(null)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    const campaign = useMemo(
        () => campaigns.find(item => item.id === Number(campaignId)) || null,
        [campaigns, campaignId]
    )
    const campaignPageHref = useMemo(() => campaign__PAGEhref(campaign), [campaign])
    const campaignPreviewHref = dungeon__PREVIEWhref(campaign)
    const semester_map_source = useMemo(
        () => semesterMap__NODES(campaigns, campaign?.offeringId),
        [campaigns, campaign?.offeringId]
    )
    const mapNodes = mapEdit && mapEdit.offeringId === campaign?.offeringId
        ? mapEdit.nodes
        : semester_map_source

    const load__DATA = useCallback(async preferred_id =>
    {
        const [offerings_response, campaigns_response] = await Promise.all([
            fetch('/api/offerings'),
            fetch('/api/dungeon/campaigns'),
        ])
        const next_offerings = await offerings_response.json()
        const next_campaigns = await campaigns_response.json()
        if(!offerings_response.ok || !campaigns_response.ok) throw new Error('Unable to load dungeon controls.')

        setOfferings(next_offerings)
        setCampaigns(next_campaigns)
        setMapEdit(null)
        setCampaignId(current => String(preferred_id || current || next_campaigns[0]?.id || ''))
        setCampaignForm(form => form.offeringId || !next_offerings[0]
            ? form
            : { ...form, offeringId: String(next_offerings[0].id) })
    }, [])

    useEffect(() =>
    {
        const timer = window.setTimeout(() =>
        {
            load__DATA().catch(next_error => setError(next_error.message))
        }, 0)
        return () => window.clearTimeout(timer)
    }, [load__DATA])

    async function json__MUTATION(url, options)
    {
        setBusy(true)
        setError('')
        setNotice('')
        try
        {
            const response = await fetch(url, {
                ...options,
                headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
            })
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error || 'Unable to save dungeon settings.')
            return data
        }finally
        {
            setBusy(false)
        }
    }

    async function create__CAMPAIGN(event)
    {
        event.preventDefault()
        try
        {
            const created = await json__MUTATION('/api/dungeon/campaigns', {
                method: 'POST', body: JSON.stringify(campaignForm),
            })
            setCampaignForm(form => ({ ...EMPTY_CAMPAIGN, offeringId: form.offeringId }))
            await load__DATA(created.id)
            setNotice('Dungeon campaign created privately. Publish it only when it is ready.')
        }catch(next_error) { setError(next_error.message) }
    }

    async function toggle__CAMPAIGN(field)
    {
        if(!campaign) return
        try
        {
            await json__MUTATION(`/api/dungeon/campaigns/${campaign.id}`, {
                method: 'PATCH', body: JSON.stringify({ [field]: !campaign[field] }),
            })
            await load__DATA(campaign.id)
            setNotice('Campaign switch updated.')
        }catch(next_error) { setError(next_error.message) }
    }

    async function create__CHAMBER(event)
    {
        event.preventDefault()
        if(!campaign) return
        try
        {
            await json__MUTATION('/api/dungeon/chambers', {
                method: 'POST',
                body: JSON.stringify({ ...chamberForm, campaignId: campaign.id }),
            })
            setChamberForm(EMPTY_CHAMBER)
            await load__DATA(campaign.id)
            setNotice('Chamber added. It remains private until its Published switch is selected.')
        }catch(next_error) { setError(next_error.message) }
    }

    async function toggle__CHAMBER(chamber)
    {
        try
        {
            await json__MUTATION(`/api/dungeon/chambers/${chamber.id}`, {
                method: 'PATCH', body: JSON.stringify({ published: !chamber.published }),
            })
            await load__DATA(campaign.id)
            setNotice(`Chamber is now ${chamber.published ? 'private' : 'published'}.`)
        }catch(next_error) { setError(next_error.message) }
    }

    async function save__MAP()
    {
        if(!campaign) return
        try
        {
            await json__MUTATION('/api/dungeon/map', {
                method: 'PATCH',
                body: JSON.stringify({
                    offeringId: campaign.offeringId,
                    nodes: mapNodes.map(node => ({
                        id             : node.id,
                        mapX           : node.mapX,
                        mapY           : node.mapY,
                        prerequisiteIds: node.prerequisiteIds,
                    })),
                }),
            })
            await load__DATA(campaign.id)
            setNotice('Semester dungeon map and prerequisite paths saved.')
        }catch(next_error) { setError(next_error.message) }
    }

    async function upload__IMAGE(file)
    {
        if(!file) return
        setBusy(true)
        setError('')
        try
        {
            const body = new FormData()
            body.append('campaignId', String(campaign.id))
            body.append('file', file)
            const response = await fetch('/api/dungeon/uploads', { method: 'POST', body })
            const data = await response.json().catch(() => ({}))
            if(!response.ok) throw new Error(data.error || 'Unable to upload image.')
            setEntityForm(form => ({ ...form, assetPath: data.path }))
            setNotice('Image uploaded privately. Save the entity to attach it.')
        }catch(next_error) { setError(next_error.message) }
        finally { setBusy(false) }
    }

    async function create__ENTITY(event)
    {
        event.preventDefault()
        if(!campaign) return
        try
        {
            await json__MUTATION('/api/dungeon/entities', {
                method: 'POST',
                body: JSON.stringify({ ...entityForm, campaignId: campaign.id }),
            })
            setEntityForm(EMPTY_ENTITY)
            await load__DATA(campaign.id)
            setNotice('Game entity added to the teacher debug library.')
        }catch(next_error) { setError(next_error.message) }
    }

    async function toggle__ENTITY(entity)
    {
        try
        {
            await json__MUTATION(`/api/dungeon/entities/${entity.id}`, {
                method: 'PATCH', body: JSON.stringify({ published: !entity.published }),
            })
            await load__DATA(campaign.id)
            setNotice(`Entity is now ${entity.published ? 'private' : 'available in game'}.`)
        }catch(next_error) { setError(next_error.message) }
    }

    return (
        <TeacherAdminPage
            title = "Dungeon Lab"
            notice = {notice}
            error = {error}
        >
            <p><Link href="/teacher/dungeon/sound-lab">Open Sound Lab</Link></p>
            <section className = "admin-card">
                <h2>Campaign</h2>
                <form className = "admin-form" onSubmit = {create__CAMPAIGN}>
                    <label>Class offering<select required value = {campaignForm.offeringId} onChange = {event => setCampaignForm({ ...campaignForm, offeringId: event.target.value })}><option value = "">Choose offering</option>{offerings.map(item => <option key = {item.id} value = {item.id}>{offering__LABEL(item)}</option>)}</select></label>
                    <label>Name<input required value = {campaignForm.name} onChange = {event => setCampaignForm({ ...campaignForm, name: event.target.value })} placeholder = "Community Dungeon" /></label>
                    <label>Slug<input required pattern = "[a-z0-9]+(?:-[a-z0-9]+)*" value = {campaignForm.slug} onChange = {event => setCampaignForm({ ...campaignForm, slug: event.target.value })} placeholder = "community-dungeon" /></label>
                    <button disabled = {busy}>Create private campaign</button>
                </form>
                {campaigns.length > 0 && <div className = "admin-context-bar dungeon-context-bar">
                    <label>Editing campaign<select value = {campaignId} onChange = {event => setCampaignId(event.target.value)}>{campaigns.map(item => <option key = {item.id} value = {item.id}>{campaign__LABEL(item)}</option>)}</select></label>
                    <div className = "dungeon-admin-actions">
                        {campaignPreviewHref && <a href = {dungeon__PREVIEWhref(campaign, { scoped: true })} target = "_blank" rel = "noreferrer">Preview game</a>}
                        {campaignPageHref && <Link href = {campaignPageHref}>Open class dungeon</Link>}
                    </div>
                </div>}
                {campaign && (
                    <div className = "dungeon-switch-grid" aria-label = "Campaign switches">
                        {[
                            ['published', 'Student visibility'],
                            ['freePlayEnabled', campaignPreviewHref === '/api/dungeon/assets/roguelike/index.html' ? 'Activate tracked roguelike' : 'Roguelike free play'],
                            ['classSessionActive', 'Class session active'],
                            ['breakMode', 'Break mode'],
                        ].map(([field, label]) => (
                            <button key = {field} type = "button" aria-pressed = {campaign[field]} onClick = {() => toggle__CAMPAIGN(field)} disabled = {busy}>
                                <span>{label}</span><strong>{campaign[field] ? 'ON' : 'OFF'}</strong>
                            </button>
                        ))}
                    </div>
                )}
            </section>

            {campaign && <DungeonCompletions campaign = {campaign} />}
            {campaign && <DungeonPortals campaign={campaign} campaigns={campaigns} onSaved={() => load__DATA(campaign.id)} />}
            {campaignPreviewHref === '/api/dungeon/assets/roguelike/index.html' && <DungeonRuns key = {campaign.id} campaignId = {campaign.id} activated = {campaign.freePlayEnabled} />}

            {campaign && <section className = "admin-card dungeon-map-card">
                <h2>Semester dungeon map</h2>
                <DungeonSemesterMap
                    nodes = {mapNodes}
                    onChange = {nodes => setMapEdit({ offeringId: campaign.offeringId, nodes })}
                    onSave = {save__MAP}
                    busy = {busy}
                    offeringLabel = {offering__LABEL(campaign.offering)}
                />
            </section>}

            {campaign && <div className = "admin-card-grid dungeon-admin-grid">
                <section className = "admin-card">
                    <h2>Chambers</h2>
                    <form className = "admin-form admin-form-wide" onSubmit = {create__CHAMBER}>
                        <label>Title<input required value = {chamberForm.title} onChange = {event => setChamberForm({ ...chamberForm, title: event.target.value })} /></label>
                        <label>Slug<input required pattern = "[a-z0-9]+(?:-[a-z0-9]+)*" value = {chamberForm.slug} onChange = {event => setChamberForm({ ...chamberForm, slug: event.target.value })} /></label>
                        <label>Article page slug<input value = {chamberForm.articleSlug} onChange = {event => setChamberForm({ ...chamberForm, articleSlug: event.target.value })} /></label>
                        <label>Order<input type = "number" min = "0" step = "1" value = {chamberForm.sortOrder} onChange = {event => setChamberForm({ ...chamberForm, sortOrder: Number(event.target.value) })} /></label>
                        <label className = "admin-form-span">Response prompt<textarea value = {chamberForm.prompt} onChange = {event => setChamberForm({ ...chamberForm, prompt: event.target.value })} /></label>
                        <label className = "admin-form-span">Configuration JSON<textarea spellCheck = "false" value = {chamberForm.configuration} onChange = {event => setChamberForm({ ...chamberForm, configuration: event.target.value })} /></label>
                        {[
                            ['published', 'Published'],
                            ['responseRequired', 'Response required'],
                            ['requireWholeRoster', 'Wait for whole roster'],
                        ].map(([field, label]) => <label key = {field} className = "admin-checkbox-label"><input type = "checkbox" checked = {chamberForm[field]} onChange = {event => setChamberForm({ ...chamberForm, [field]: event.target.checked })} />{label}</label>)}
                        <button disabled = {busy}>Add chamber</button>
                    </form>
                    <div className = "admin-table-wrap"><table><thead><tr><th>Order</th><th>Chamber</th><th>Gate</th><th>Status</th></tr></thead><tbody>{campaign.chambers.map(item => <tr key = {item.id}><td>{item.sortOrder}</td><td>{item.title}<br /><small>{item.slug}</small></td><td>{item.responseRequired ? item.requireWholeRoster ? 'Whole roster' : 'Individual' : 'None'}</td><td className = "dungeon-toggle-cell"><button type = "button" aria-pressed = {item.published} disabled = {busy} onClick = {() => toggle__CHAMBER(item)}>{item.published ? 'Published' : 'Private'}</button></td></tr>)}</tbody></table></div>
                </section>

                <section className = "admin-card">
                    <h2>Debug entity library</h2>
                    <form className = "admin-form admin-form-wide" onSubmit = {create__ENTITY}>
                        <label>Kind<select value = {entityForm.kind} onChange = {event => setEntityForm({ ...entityForm, kind: event.target.value })}>{['ENEMY', 'SPELL', 'WEAPON', 'ITEM'].map(kind => <option key = {kind}>{kind}</option>)}</select></label>
                        <label>Name<input required value = {entityForm.name} onChange = {event => setEntityForm({ ...entityForm, name: event.target.value })} /></label>
                        <label>Slug<input required pattern = "[a-z0-9]+(?:-[a-z0-9]+)*" value = {entityForm.slug} onChange = {event => setEntityForm({ ...entityForm, slug: event.target.value })} /></label>
                        <label className = "admin-file-field">Private graphic<input type = "file" accept = "image/png,image/jpeg,image/gif,image/webp" onChange = {event => upload__IMAGE(event.target.files?.[0])} /></label>
                        <label className = "admin-form-span">Stats JSON<textarea spellCheck = "false" value = {entityForm.stats} onChange = {event => setEntityForm({ ...entityForm, stats: event.target.value })} /></label>
                        <label>Asset path<input value = {entityForm.assetPath} onChange = {event => setEntityForm({ ...entityForm, assetPath: event.target.value })} /></label>
                        <label className = "admin-checkbox-label"><input type = "checkbox" checked = {entityForm.published} onChange = {event => setEntityForm({ ...entityForm, published: event.target.checked })} />Available in game</label>
                        <button disabled = {busy}>Add entity</button>
                    </form>
                    <div className = "admin-table-wrap"><table><thead><tr><th>Kind</th><th>Name</th><th>Graphic</th><th>Status</th></tr></thead><tbody>{campaign.entities.map(item => <tr key = {item.id}><td>{item.kind}</td><td>{item.name}</td><td>{item.assetPath || '—'}</td><td className = "dungeon-toggle-cell"><button type = "button" aria-pressed = {item.published} disabled = {busy} onClick = {() => toggle__ENTITY(item)}>{item.published ? 'Available' : 'Private'}</button></td></tr>)}</tbody></table></div>
                </section>
            </div>}
        </TeacherAdminPage>
    )
}
