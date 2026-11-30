export function dungeon__PREVIEWhref(campaign, { scoped = false } = {})
{
    for(const chamber of campaign?.chambers || [])
    {
        let configuration
        try { configuration = JSON.parse(chamber.configurationJson || '{}') }
        catch { continue }
        const map = configuration?.map
        if(typeof map === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(map))
        {
            return scoped && campaign.id && chamber.id ? `/api/dungeon/assets/campaigns/${campaign.id}/${map}/index.html?chamberId=${chamber.id}` : `/api/dungeon/assets/${map}/index.html`
        }
    }
    return null
}
