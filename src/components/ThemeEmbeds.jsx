'use client'

import { useEffect } from 'react'
import { is__GROUPboardView } from '@/lib/groupBoardEmbed.mjs'

const THEME_MESSAGE = 'professorbenjamin:theme'
const FOCUS_MESSAGE = 'professorbenjamin:focus'
const DUNGEON_CLOSE_MESSAGE = 'professorbenjamin:dungeon-close'
const GROUP_BOARD_CLOSE_MESSAGE = 'professorbenjamin:group-board-close'

function current__THEME()
{
    const root = document.documentElement
    const styles = getComputedStyle(root)
    const selected_font = ['terminal', 'iosevka', 'garamond', 'sans']
        .find(font => root.classList.contains(`font-${font}`)) || 'terminal'

    return {
        background: styles.getPropertyValue('--bg').trim(),
        foreground: styles.getPropertyValue('--fg').trim(),
        colors: [1, 2, 3, 4].map(index => styles.getPropertyValue(`--color__0${index}`).trim()),
        font: selected_font,
    }
}

function style__SVGembeds(root)
{
    root.querySelectorAll('[data-theme-svg-source]').forEach(element =>
    {
        const source = element.dataset.themeSvgSource
        if(!source?.startsWith('/') || source.includes('..')) return

        element.style.maskImage = `url("${source}")`
        element.style.webkitMaskImage = `url("${source}")`
    })
}

function send__THEME(frame, theme)
{
    const source = frame.getAttribute('src') || ''
    if(
        (!source.startsWith('/html/') && !source.startsWith('/api/dungeon/assets/') && !is__GROUPboardView(source)) ||
        source.includes('..')
    ) return

    // Generic local canvases have an opaque sandbox origin; protected dungeon
    // canvases retain same-origin credentials for their authenticated assets.
    // `*` lets the same bridge serve both cases. The payload is only theme colors,
    // and the receiver still verifies the parent page's real origin.
    // The board follows the site's chosen face; code canvases keep their mono pairing.
    const frame_theme = is__GROUPboardView(source) ? theme : {
        ...theme,
        font: theme.font === 'terminal' ? 'terminal' : 'iosevka',
    }
    frame.contentWindow?.postMessage({ type: THEME_MESSAGE, theme: frame_theme }, '*')
}

function send__DUNGEONstate(frame, state)
{
    const source = frame.getAttribute('src') || ''
    if(!source.startsWith('/api/dungeon/assets/') || source.includes('..') || !state) return
    frame.contentWindow?.postMessage({
        type: 'professorbenjamin:dungeon-state',
        state,
    }, '*')
}

export default function ThemeEmbeds()
{
    useEffect(() =>
    {
        const content = document.querySelector('.markdown') || document
        const frames = Array.from(content.querySelectorAll('iframe.theme-canvas-embed'))
        const folds = Array.from(content.querySelectorAll('[data-fold-embed]'))
        let latest_dungeon_state = null
        const journey_states = new Map()
        let open_fold = null
        let saved_scroll = null
        let restore_timer = null

        const reveal_host = document.createElement('div')
        reveal_host.className = 'theme-page-reveal-host'
        reveal_host.dataset.pageRevealHost = ''
        const close_button = document.createElement('button')
        close_button.type = 'button'
        close_button.className = 'theme-page-reveal-close'
        close_button.textContent = '×'
        close_button.setAttribute('aria-label', 'Close interactive view')
        close_button.hidden = true
        reveal_host.append(close_button)
        document.body.prepend(reveal_host)

        function sync__THEME()
        {
            const theme = current__THEME()
            frames.forEach(frame => send__THEME(frame, theme))
        }

        style__SVGembeds(content)
        const frame_handlers = frames.map(frame =>
        {
            const handler = () =>
            {
                send__THEME(frame, current__THEME())
                send__DUNGEONstate(frame, journey_states.get(frame) || latest_dungeon_state)
                if(open_fold?.frame === frame) {
                    frame.focus({ preventScroll: true })
                    frame.contentWindow?.postMessage({ type: FOCUS_MESSAGE }, '*')
                }
            }
            frame.addEventListener('load', handler)
            return { frame, handler }
        })
        function close__FOLD(record, { restore_focus = true, restore_scroll = true } = {})
        {
            if(!record) return
            window.clearTimeout(restore_timer)
            record.fold.classList.remove('is-open')
            record.panel.classList.remove('is-open')
            record.toggle.setAttribute('aria-expanded', 'false')
            record.panel.setAttribute('aria-hidden', 'true')
            record.frame.tabIndex = -1
            const closing_source = record.frame.getAttribute('src') || ''
            if(is__GROUPboardView(closing_source) || closing_source.startsWith('/api/dungeon/assets/'))
            {
                record.frame.contentWindow?.postMessage({ type: 'professorbenjamin:blur' }, window.location.origin)
            }
            reveal_host.classList.remove('is-open')
            close_button.hidden = true
            document.documentElement.classList.remove('theme-page-reveal-open')
            if(open_fold === record) open_fold = null

            if(restore_focus) record.toggle.focus({ preventScroll: true })
            if(restore_scroll && saved_scroll)
            {
                const scroll = saved_scroll
                const restore = () => window.scrollTo({
                    left: scroll.left,
                    top : scroll.top,
                    behavior: 'auto',
                })
                if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) window.requestAnimationFrame(restore)
                else restore_timer = window.setTimeout(restore, 300)
            }
        }

        const fold_handlers = folds.map(fold =>
        {
            const toggle = fold.querySelector('[data-fold-toggle]')
            const panel = fold.querySelector('[data-fold-panel]')
            const frame = fold.querySelector('iframe.theme-canvas-embed')
            if(!toggle || !panel || !frame) return null

            const placeholder = document.createComment('theme-fold-panel-placeholder')
            panel.before(placeholder)
            reveal_host.append(panel)
            const record = { fold, toggle, panel, frame, placeholder, handler: null }

            const handler = () =>
            {
                if(open_fold === record)
                {
                    close__FOLD(record)
                    return
                }

                if(open_fold) close__FOLD(open_fold, { restore_focus: false, restore_scroll: false })
                saved_scroll = { left: window.scrollX, top: window.scrollY }
                open_fold = record
                fold.classList.add('is-open')
                panel.classList.add('is-open')
                reveal_host.classList.add('is-open')
                document.documentElement.classList.add('theme-page-reveal-open')
                toggle.setAttribute('aria-expanded', 'true')
                panel.setAttribute('aria-hidden', 'false')
                frame.tabIndex = 0
                close_button.hidden = false
                close_button.setAttribute('aria-label', `Close ${toggle.textContent?.trim() || 'interactive view'}`)

                window.requestAnimationFrame(() =>
                {
                    window.scrollTo({ left: 0, top: 0, behavior: 'auto' })
                    window.requestAnimationFrame(() =>
                    {
                        frame.focus({ preventScroll: true })
                        frame.contentWindow?.postMessage({ type: FOCUS_MESSAGE }, '*')
                    })
                })
            }

            toggle.addEventListener('click', handler)
            record.handler = handler
            return record
        }).filter(Boolean)
        if(fold_handlers.length === 0) reveal_host.remove()

        const close_handler = () => close__FOLD(open_fold)
        const escape_handler = event =>
        {
            if(event.key === 'Escape' && open_fold)
            {
                event.preventDefault()
                close__FOLD(open_fold)
            }
        }
        close_button.addEventListener('click', close_handler)
        document.addEventListener('keydown', escape_handler)
        const frame_message_handler = async event =>
        {
            if(event.origin !== window.location.origin) return
            const frame = frames.find(candidate => candidate.contentWindow === event.source)
            const source = frame?.getAttribute('src') || ''
            if(frame && source.startsWith('/api/dungeon/assets/') && event.data?.type === 'professorbenjamin:dungeon-travel') {
                const target = typeof event.data.url === 'string' && event.data.url.match(/^\/api\/dungeon\/assets\/campaigns\/(\d+)\/[a-z0-9]+(?:-[a-z0-9]+)*\/index\.html\?chamberId=(\d+)$/)
                if(!target) return
                try {
                    const response = await fetch(`/api/dungeon/state?campaignId=${target[1]}`, { cache: 'no-store' })
                    if(!response.ok) throw new Error('The next chamber is unavailable.')
                    const state = await response.json()
                    if(!state.chambers.some(chamber => chamber.id === Number(target[2]) && chamber.unlocked)) throw new Error('The next chamber is locked.')
                    if(frame.getAttribute('src') !== source) return
                    journey_states.set(frame, { ...state, currentChamberId: Number(target[2]) })
                    window.dispatchEvent(new Event('professorbenjamin:dungeon-refresh'))
                    frame.setAttribute('src', event.data.url)
                } catch(error) {
                    frame.contentWindow?.postMessage({ type: 'professorbenjamin:dungeon-travel-error', message: error.message }, window.location.origin)
                }
                return
            }
            const is_dungeon_close = event.data?.type === DUNGEON_CLOSE_MESSAGE && source.startsWith('/api/dungeon/assets/')
            const is_board_close = event.data?.type === GROUP_BOARD_CLOSE_MESSAGE && is__GROUPboardView(source)
            if(!frame || (!is_dungeon_close && !is_board_close) || source.includes('..')) return

            if(is_dungeon_close && event.data.reason === 'complete')
            {
                window.dispatchEvent(new Event('professorbenjamin:dungeon-refresh'))
            }
            const record = fold_handlers.find(candidate => candidate.frame === frame)
            if(record) close__FOLD(record)
        }
        window.addEventListener('message', frame_message_handler)
        const observer = new MutationObserver(sync__THEME)
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
        sync__THEME()
        const dungeon_handler = event =>
        {
            latest_dungeon_state = event.detail
            frames
                .filter(frame => (frame.getAttribute('src') || '').startsWith('/api/dungeon/assets/'))
                .forEach(frame => send__DUNGEONstate(frame, journey_states.get(frame) || latest_dungeon_state))
        }
        window.addEventListener('professorbenjamin:dungeon-state', dungeon_handler)

        return () =>
        {
            observer.disconnect()
            window.clearTimeout(restore_timer)
            document.documentElement.classList.remove('theme-page-reveal-open')
            close_button.removeEventListener('click', close_handler)
            document.removeEventListener('keydown', escape_handler)
            window.removeEventListener('message', frame_message_handler)
            window.removeEventListener('professorbenjamin:dungeon-state', dungeon_handler)
            frame_handlers.forEach(({ frame, handler }) => frame.removeEventListener('load', handler))
            fold_handlers.forEach(({ toggle, panel, frame, placeholder, handler }) =>
            {
                toggle.removeEventListener('click', handler)
                panel.classList.remove('is-open')
                panel.setAttribute('aria-hidden', 'true')
                frame.tabIndex = -1
                if(placeholder.isConnected) placeholder.replaceWith(panel)
            })
            reveal_host.remove()
        }
    }, [])

    return null
}
