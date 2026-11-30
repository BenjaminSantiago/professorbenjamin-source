import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { get__SERVERsession, admin__APIguard } from '@/lib/authServer'
import { read__JSON } from '@/lib/apiValidation'
import { DUNGEON_AUDIO_EVENTS, DUNGEON_AUDIO_LIMIT, DUNGEON_AUDIO_DEFAULT_CLIPS, validateDungeonAudioPreset, dungeonAudioFileType, dungeonAudioRange } from '@/lib/dungeonAudioSettings.mjs'

export const dynamic = 'force-dynamic'
const directory = path.join(process.cwd(), 'private', 'dungeons', 'settings')
const bundledDirectory = path.join(process.cwd(), 'private', 'dungeons', 'shared', 'audio')
const settingsPath = path.join(directory, 'audio.json')
let writes = Promise.resolve()
async function readSettings() {
    try { return JSON.parse(await fs.readFile(settingsPath, 'utf8')) }
    catch(error) { if(error.code === 'ENOENT') return { presets: {}, clips: {} }; throw error }
}
function writeSettings(change) {
    const result = writes.catch(() => {}).then(async () => {
        const settings = await readSettings()
        await change(settings)
        await fs.mkdir(directory, { recursive: true })
        const temporary = path.join(directory, `audio-${randomUUID()}.tmp`)
        await fs.writeFile(temporary, JSON.stringify(settings, null, 2), 'utf8')
        await fs.rename(temporary, settingsPath)
        return settings
    })
    writes = result
    return result
}
function publicSettings(settings) {
    const clips = { ...DUNGEON_AUDIO_DEFAULT_CLIPS, ...settings.clips }
    return { presets: settings.presets, clips: Object.fromEntries(Object.entries(clips)
        .filter(([event, clip]) => DUNGEON_AUDIO_EVENTS.includes(event) && clip)
        .map(([event, clip]) => [event, { name: clip.name, url: `/api/dungeon/audio?clip=${event}&version=${clip.file}`, mime: clip.mime }])) }
}
export async function GET(request) {
    if(!await get__SERVERsession()) return Response.json({ error: 'Unauthorized' }, { status: 401 })
    const settings = await readSettings()
    const event = new URL(request.url).searchParams.get('clip')
    if(!event) return Response.json(publicSettings(settings), { headers: { 'Cache-Control': 'private, no-store' } })
    if(!DUNGEON_AUDIO_EVENTS.includes(event)) return new Response('Not found', { status: 404 })
    const hasOverride = Object.hasOwn(settings.clips, event)
    const clip = hasOverride ? settings.clips[event] : DUNGEON_AUDIO_DEFAULT_CLIPS[event]
    if(!clip || (hasOverride && !/^[a-f0-9-]+\.(mp3|wav|ogg|m4a)$/.test(clip.file))) return new Response('Not found', { status: 404 })
    const bytes = await fs.readFile(path.join(hasOverride ? directory : bundledDirectory, clip.file)).catch(() => null)
    if(!bytes) return new Response('Not found', { status: 404 })
    const range = dungeonAudioRange(request.headers.get('range'), bytes.length)
    const headers = { 'Content-Type': clip.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
    if(range === false) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${bytes.length}` } })
    if(range) return new Response(bytes.subarray(range.start, range.end + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${bytes.length}`, 'Content-Length': String(range.end - range.start + 1) } })
    return new Response(bytes, { headers: { ...headers, 'Content-Length': String(bytes.length) } })
}
export async function POST(request) {
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    try {
        const body = await read__JSON(request, { maximum_bytes: 8192 })
        if(!DUNGEON_AUDIO_EVENTS.includes(body.event)) throw new Error('Choose a sound event.')
        const preset = validateDungeonAudioPreset(body.preset)
        const settings = await writeSettings(value => {
            value.presets[body.event] = preset
            // Explicit removal also disables a bundled clip, preserving Sound Lab's
            // "Use generated sound" choice after a reload or server restart.
            if(body.removeClip) value.clips[body.event] = null
        })
        return Response.json(publicSettings(settings))
    } catch(error) { return Response.json({ error: error.message || 'Unable to save sound.' }, { status: 400 }) }
}
export async function PUT(request) {
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized
    if(Number(request.headers.get('content-length')) > DUNGEON_AUDIO_LIMIT + 65536) return Response.json({ error: 'Use an audio file smaller than 20 MB.' }, { status: 413 })
    try {
        const form = await request.formData()
        const event = form.get('event'), file = form.get('file')
        if(!DUNGEON_AUDIO_EVENTS.includes(event) || !file || typeof file.arrayBuffer !== 'function' || file.size > DUNGEON_AUDIO_LIMIT) throw new Error('Choose an audio file smaller than 20 MB and a sound event.')
        const bytes = Buffer.from(await file.arrayBuffer())
        const type = dungeonAudioFileType(bytes)
        if(!type) throw new Error('Choose an MP3, WAV, OGG, or M4A audio file.')
        const filename = `${randomUUID()}.${type.extension}`
        const settings = await writeSettings(async value => {
            await fs.mkdir(directory, { recursive: true })
            await fs.writeFile(path.join(directory, filename), bytes)
            value.clips[event] = { file: filename, name: String(file.name || 'Audio').slice(0, 180), mime: type.mime }
        })
        return Response.json(publicSettings(settings))
    } catch(error) { return Response.json({ error: error.message || 'Unable to upload audio.' }, { status: 400 }) }
}
