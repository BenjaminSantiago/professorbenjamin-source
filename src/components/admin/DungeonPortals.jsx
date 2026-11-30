'use client'

import { useState } from 'react'
import { dungeonConfiguration, dungeonPortal } from '@/lib/dungeonPortal.mjs'

function PortalEditor({ chamber, destinations, onSaved })
{
    const [settings, setSettings] = useState(() => dungeonPortal(chamber))
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState('')
    async function save(event) {
        event.preventDefault()
        setBusy(true)
        setNotice('')
        try {
            const response = await fetch(`/api/dungeon/chambers/${chamber.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ portal: settings }) })
            const result = await response.json()
            if(!response.ok) throw new Error(result.error || 'Unable to save portal.')
            setNotice('Portal saved. Reopen the dungeon to use these settings.')
            await onSaved()
        } catch(error) { setNotice(error.message) }
        finally { setBusy(false) }
    }
    return <form className="admin-form admin-form-wide" onSubmit={save}>
        <h3 className="admin-form-span">{chamber.title}</h3>
        <label className="admin-form-span">Text before entering the next chamber<textarea required maxLength={1000} value={settings.text} onChange={event => setSettings({ ...settings, text: event.target.value })} /></label>
        <label className="admin-form-span">Portal destination<select value={settings.destinationChamberId ?? 'end'} onChange={event => setSettings({ ...settings, destinationChamberId: event.target.value === 'end' ? null : event.target.value === 'default' ? 'default' : Number(event.target.value) })}>
            <option value="default">Doorless Dungeon in this class (default)</option>
            <option value="end">Return to the class page</option>
            {destinations.filter(item => item.id !== chamber.id).map(item => <option key={item.id} value={item.id}>{item.campaignName} — {item.title}{item.published ? '' : ' (private)'}</option>)}
        </select></label>
        <button disabled={busy}>{busy ? 'Saving…' : 'Save portal'}</button>
        {notice && <p role="status">{notice}</p>}
    </form>
}

export default function DungeonPortals({ campaign, campaigns, onSaved })
{
    const sources = campaign.chambers.filter(chamber => dungeonConfiguration(chamber).map === 'igoes-beholder')
    if(!sources.length) return null
    const destinations = campaigns.filter(item => item.offeringId === campaign.offeringId).flatMap(item => item.chambers.filter(chamber => dungeonConfiguration(chamber).map).map(chamber => ({ ...chamber, campaignName: item.name, published: item.published && chamber.published })))
    return <section className="admin-card">
        <h2>Portal journey</h2>
        {sources.map(chamber => <PortalEditor key={chamber.id} chamber={chamber} destinations={destinations} onSaved={onSaved} />)}
    </section>
}
