'use client'

/* eslint-disable @next/next/no-img-element -- Display the author's original image at full resolution in the viewer. */

import { useEffect, useRef, useState } from 'react'
import { media__INDEX, media__OPTIONS, media__SWIPE } from '@/lib/mediaBlocks.mjs'
import { enhance__CAROUSEL } from '@/lib/mediaCarousel.mjs'

export default function MediaBlocks({ html })
{
    const [view, set__VIEW] = useState(null)
    const dialog_ref = useRef(null)
    const close_ref = useRef(null)
    const trigger_ref = useRef(null)
    const swipe_ref = useRef(null)
    const is_open = Boolean(view)

    useEffect(() =>
    {
        const content = document.querySelector('.content-page-main .markdown')
        if(!content) return undefined
        const cleanups = Array.from(content.querySelectorAll('[data-media-kind]')).map(block =>
        {
            let attributes = {}
            try { attributes = JSON.parse(block.dataset.mediaOptions || '{}') }catch {}
            const options = media__OPTIONS(block.dataset.mediaKind, attributes)
            const anchors = Array.from(block.querySelectorAll('[data-media-open]'))
            const carousel = block.dataset.mediaKind === 'carousel' ? enhance__CAROUSEL(block, options) : null
            const open = event =>
            {
                const anchor = event.target.closest('[data-media-open]')
                if(!anchor || !block.contains(anchor) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                if(carousel?.suppressClick()) return
                trigger_ref.current = anchor
                set__VIEW({
                    options,
                    index: anchors.indexOf(anchor),
                    images: anchors.map(item =>
                    {
                        const image = item.querySelector('img')
                        return { src: item.href, alt: image?.alt || '', caption: image?.title || image?.alt || '' }
                    }),
                })
            }
            block.addEventListener('click', open)
            return () => { block.removeEventListener('click', open); carousel?.cleanup() }
        })
        return () => cleanups.forEach(cleanup => cleanup())
    }, [html])

    useEffect(() =>
    {
        if(!is_open) return undefined
        const dialog = dialog_ref.current
        const previous_overflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        dialog.showModal()
        close_ref.current?.focus({ preventScroll: true })
        return () =>
        {
            dialog.close()
            document.body.style.overflow = previous_overflow
            if(trigger_ref.current?.isConnected) trigger_ref.current.focus({ preventScroll: true })
        }
    }, [is_open])

    function move(direction)
    {
        set__VIEW(current => current && ({
            ...current,
            index: media__INDEX(current.index + direction, current.images.length, current.options.loop),
        }))
    }

    const image = view?.images[view.index]
    const multiple = view?.images.length > 1
    return (
        <dialog
            ref = {dialog_ref}
            className = "media-lightbox-dialog"
            aria-label = "Image viewer"
            style = {{ '--media-transition': `${view?.options.transition ?? 250}ms` }}
            onCancel = {() => set__VIEW(null)}
            onClick = {event => { if(event.target === event.currentTarget) set__VIEW(null) }}
            onKeyDown = {event =>
            {
                if(!multiple || event.altKey || event.ctrlKey || event.metaKey) return
                if(event.key === 'ArrowLeft' || event.key === 'ArrowRight')
                {
                    event.preventDefault()
                    move(event.key === 'ArrowLeft' ? -1 : 1)
                }
            }}
        >
            <div className = "media-lightbox-toolbar">
                <span role = "status" aria-live = "polite">{view ? `${view.index + 1} / ${view.images.length}` : ''}</span>
                <button type = "button" ref = {close_ref} aria-label = "Close image viewer" onClick = {() => set__VIEW(null)}>Close ×</button>
            </div>
            <div
                className = "media-lightbox-stage"
                onPointerDown = {event => { swipe_ref.current = { x: event.clientX, y: event.clientY } }}
                onPointerCancel = {() => { swipe_ref.current = null }}
                onPointerUp = {event =>
                {
                    const direction = media__SWIPE(swipe_ref.current, { x: event.clientX, y: event.clientY })
                    swipe_ref.current = null
                    if(direction && multiple) move(direction)
                }}
                onDragStart = {event => event.preventDefault()}
            >
                {image && <img key = {`${view.index}:${image.src}`} src = {image.src} alt = {image.alt} />}
            </div>
            <div className = "media-lightbox-footer">
                {multiple && <button type = "button" aria-label = "Previous image" disabled = {!view.options.loop && view.index === 0} onClick = {() => move(-1)}>←</button>}
                <p>{image?.caption}</p>
                {multiple && <button type = "button" aria-label = "Next image" disabled = {!view.options.loop && view.index === view.images.length - 1} onClick = {() => move(1)}>→</button>}
            </div>
        </dialog>
    )
}
