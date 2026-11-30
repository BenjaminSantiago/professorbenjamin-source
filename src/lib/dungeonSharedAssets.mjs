// Resolve these aliases only AFTER checking access to the requested campaign
// and dungeon bundle. Shared assets never authorize a different dungeon.
const SHARED_FILES = new Map([
    ['runtime.js', ['shared', 'runtime.js']],
    ['interface.js', ['shared', 'interface.js']],
    ['audio.js', ['shared', 'audio.js']],
    ['style.css', ['shared', 'style.css']],
    ['fonts/igoe-dialogue.woff', ['igoes-beholder', 'assets', 'fonts', 'igoe-dialogue.woff']],
    ['mespeak/mespeak.js', ['igoes-beholder', 'assets', 'mespeak', 'mespeak.js']],
    ['mespeak/mespeak-core.js', ['igoes-beholder', 'assets', 'mespeak', 'mespeak-core.js']],
    ['mespeak/voices/en/en-us.json', ['igoes-beholder', 'assets', 'mespeak', 'voices', 'en', 'en-us.json']],
    ...['IGOE__idle__00.png', 'IGOE__idle__01.png', 'IGOE__talk__01.png', 'IGOE__talk__02.png'].map(file =>
        [`parts/${file}`, ['igoes-beholder', 'assets', 'parts', file]]),
    ...[0, 1, 2, 3].map(index => {
        const file = `portal__0${index}.png`
        return [`portal/${file}`, ['igoes-beholder', 'assets', 'portal', file]]
    }),
])

export function dungeon__SHAREDasset(fileSegments)
{
    if(!Array.isArray(fileSegments) || fileSegments.length < 3 || fileSegments[1] !== 'shared') return null
    if(fileSegments.some(segment => typeof segment !== 'string' || !segment || /[\\/]/.test(segment) || segment === '.' || segment === '..')) return null
    const match = SHARED_FILES.get(fileSegments.slice(2).join('/'))
    return match ? [...match] : null
}
