export function dungeon__BUNDLEallowed(folder, chambers)
{
    if(typeof folder !== 'string' || folder.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(folder))
    {
        return false
    }
    if(!Array.isArray(chambers)) return false

    return chambers.some(chamber =>
    {
        if(chamber?.published !== true || typeof chamber.configurationJson !== 'string') return false

        let configuration
        try { configuration = JSON.parse(chamber.configurationJson) }
        catch { return false }

        return Boolean(
            configuration &&
            typeof configuration === 'object' &&
            !Array.isArray(configuration) &&
            configuration.map === folder
        )
    })
}
