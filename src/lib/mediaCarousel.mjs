import { media__INDEX, media__SWIPE } from './mediaBlocks.mjs'

export function enhance__CAROUSEL(block, options)
{
    const viewport = block.querySelector('.media-viewport')
    const track = block.querySelector('.media-track')
    const items = Array.from(track?.querySelectorAll('[data-media-open]') || [])
    if(!viewport || !track || !items.length) return { cleanup() {}, suppressClick: () => false }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let index = 0
    let start = null
    let suppress_until = 0
    let playing = options.autoplay && !motion.matches && items.length > 1
    let pause_for_focus = false
    const listeners = []
    function listen(target, type, handler)
    {
        target.addEventListener(type, handler)
        listeners.push(() => target.removeEventListener(type, handler))
    }
    function button(label, text)
    {
        const control = document.createElement('button')
        control.type = 'button'
        control.setAttribute('aria-label', label)
        control.textContent = text
        return control
    }
    const controls = document.createElement('div')
    controls.className = 'media-controls'
    const previous = button('Previous slide', '←')
    const next = button('Next slide', '→')
    const play = button('Play slideshow', 'Play')
    const counter = document.createElement('span')
    counter.className = 'media-counter'
    counter.setAttribute('role', 'status')
    controls.append(previous, counter, next, play)
    if(items.length > 1) block.append(controls)
    block.dataset.mediaReady = 'true'
    block.setAttribute('aria-roledescription', 'carousel')
    viewport.tabIndex = 0
    viewport.setAttribute('aria-label', 'Image slides. Use left and right arrow keys or swipe.')

    function update()
    {
        track.style.transform = `translateX(${-index * 100}%)`
        items.forEach((item, position) =>
        {
            item.tabIndex = position === index ? 0 : -1
            item.inert = position !== index
            item.setAttribute('aria-hidden', String(position !== index))
        })
        previous.disabled = !options.loop && index === 0
        next.disabled = !options.loop && index === items.length - 1
        counter.setAttribute('aria-live', playing ? 'off' : 'polite')
        counter.textContent = `${index + 1} / ${items.length}`
        play.textContent = playing ? 'Pause' : 'Play'
        play.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow')
        play.setAttribute('aria-pressed', String(playing))
        play.disabled = motion.matches
    }
    function move(next_index)
    {
        index = media__INDEX(next_index, items.length, options.loop)
        if(!options.loop && index === items.length - 1) playing = false
        update()
    }
    listen(previous, 'click', () => move(index - 1))
    listen(next, 'click', () => move(index + 1))
    listen(play, 'click', () =>
    {
        playing = !playing && !motion.matches
        // Explicit playback also works when the Play button retains keyboard focus.
        pause_for_focus = false
        if(playing && !options.loop && index === items.length - 1) index = 0
        update()
    })
    listen(block, 'focusin', () => { pause_for_focus = true })
    listen(block, 'focusout', event =>
    {
        if(!block.contains(event.relatedTarget)) pause_for_focus = false
    })
    listen(viewport, 'keydown', event =>
    {
        if(event.altKey || event.ctrlKey || event.metaKey) return
        const destination = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[event.key]
        if(destination === undefined) return
        event.preventDefault()
        viewport.focus({ preventScroll: true })
        move(destination)
    })
    listen(viewport, 'pointerdown', event => { start = { x: event.clientX, y: event.clientY } })
    listen(viewport, 'pointercancel', () => { start = null })
    listen(viewport, 'pointerup', event =>
    {
        const direction = media__SWIPE(start, { x: event.clientX, y: event.clientY })
        start = null
        if(!direction) return
        suppress_until = Date.now() + 400
        move(index + direction)
    })
    listen(viewport, 'dragstart', event => event.preventDefault())
    listen(motion, 'change', () => { if(motion.matches) playing = false; update() })
    const timer = window.setInterval(() =>
    {
        if(!playing || pause_for_focus || document.hidden || block.matches(':hover') || document.querySelector('dialog[open]')) return
        const bounds = block.getBoundingClientRect()
        if(bounds.bottom <= 0 || bounds.top >= window.innerHeight) return
        move(index + 1)
    }, options.interval)
    update()

    return {
        suppressClick: () => Date.now() < suppress_until,
        cleanup()
        {
            window.clearInterval(timer)
            listeners.forEach(remove => remove())
            controls.remove()
            delete block.dataset.mediaReady
            block.removeAttribute('aria-roledescription')
            viewport.removeAttribute('tabindex')
            viewport.removeAttribute('aria-label')
            track.style.removeProperty('transform')
            items.forEach(item =>
            {
                item.inert = false
                item.removeAttribute('tabindex')
                item.removeAttribute('aria-hidden')
            })
        },
    }
}
