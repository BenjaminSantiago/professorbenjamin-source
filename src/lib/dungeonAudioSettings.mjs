export const DUNGEON_AUDIO_EVENTS = ['footstep', 'npc', 'drop', 'explosion', 'pickup', 'party', 'opening', 'fuse', 'building', 'doorAttack', 'doorAttackNear', 'doorAttackFar', 'vampireAppearance', 'ambient', 'vampire']
export const DUNGEON_AUDIO_LIMIT = 20 * 1024 * 1024
export const DUNGEON_AUDIO_DEFAULT_CLIPS = Object.fromEntries(Object.entries({
    vampireAppearance: 'vampire-mason-reveal.mp3',
    opening: 'wall-room-open.mp3',
    party: 'party-member-join.mp3',
    pickup: 'item-pickup.mp3',
}).map(([event, file]) => [event, { file, name: file, mime: 'audio/mpeg' }]))

export function validateDungeonAudioPreset(input) {
    if(!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Choose a sound preset.')
    const limits = { duration: [0.04, 3], attack: [0, 3], decay: [0.005, 3], curve: [0.2, 5], gain: [0, 0.6], frequency: [40, 12000] }
    const preset = {}
    for(const [key, [minimum, maximum]] of Object.entries(limits)) {
        if(typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < minimum || input[key] > maximum) throw new Error(`Invalid ${key}.`)
        preset[key] = input[key]
    }
    if(!['lowpass', 'bandpass', 'highpass'].includes(input.filterType)) throw new Error('Invalid sound filter.')
    if(preset.attack >= preset.duration || preset.decay > preset.duration - preset.attack) throw new Error('Attack and decay must fit the sound duration.')
    return { ...preset, filterType: input.filterType, enabled: input.enabled !== false }
}

export function dungeonAudioFileType(bytes) {
    if(bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE') return { extension: 'wav', mime: 'audio/wav' }
    if(bytes.length >= 4 && bytes.toString('ascii', 0, 4) === 'OggS') return { extension: 'ogg', mime: 'audio/ogg' }
    if(bytes.length >= 3 && (bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) return { extension: 'mp3', mime: 'audio/mpeg' }
    if(bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp') return { extension: 'm4a', mime: 'audio/mp4' }
    return null
}

export function dungeonAudioRange(header, length) {
    if(!header) return null
    const match = /^bytes=(\d*)-(\d*)$/.exec(header)
    if(!match || (!match[1] && !match[2])) return false
    const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]))
    const end = match[1] && match[2] ? Math.min(length - 1, Number(match[2])) : length - 1
    if(!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= length) return false
    return { start, end }
}
