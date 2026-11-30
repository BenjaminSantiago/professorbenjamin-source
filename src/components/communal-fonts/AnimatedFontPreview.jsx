'use client'

import { useEffect, useRef } from 'react'

function settings__AT(axes, time)
{
    return axes.map((axis, index) =>
    {
        const progress = (Math.sin(time + (index * Math.PI * 0.62)) + 1) / 2
        const value = axis.minimum + ((axis.maximum - axis.minimum) * progress)
        return `'${axis.tag}' ${value.toFixed(2)}`
    }).join(', ')
}

function default__SETTINGS(axes)
{
    return axes.map(axis => `'${axis.tag}' ${axis.default}`).join(', ')
}

export default function AnimatedFontPreview({ font })
{
    const preview_ref = useRef(null)

    useEffect(() =>
    {
        const preview = preview_ref.current
        const alternate_count = Number(font.alternateCount || 0)
        const has_axes = font.axes.length > 0
        const has_alternates = alternate_count > 1
        if(!preview) return

        const interaction_target = preview.closest('.communal-preview-link') || preview
        const reduced_motion = window.matchMedia('(prefers-reduced-motion: reduce)')
        let frame = null
        let current_alternate = 0
        let pointer_inside = false
        let focus_inside = interaction_target.matches(':focus-within')

        function apply__DEFAULTS()
        {
            preview.style.fontVariationSettings = has_axes
                ? default__SETTINGS(font.axes)
                : 'normal'
            if(has_alternates) preview.style.fontFeatureSettings = "'calt' 1"
            current_alternate = 0
        }

        function animate(time)
        {
            if(has_axes) preview.style.fontVariationSettings = settings__AT(font.axes, time / 1150)
            if(has_alternates)
            {
                const alternate = (Math.floor(time / 850) % alternate_count) + 1
                if(alternate !== current_alternate)
                {
                    preview.style.fontFeatureSettings = `'calt' 0, 'aalt' ${alternate}`
                    current_alternate = alternate
                }
            }
            frame = window.requestAnimationFrame(animate)
        }

        function start__ANIMATION()
        {
            if(reduced_motion.matches || document.visibilityState === 'hidden') return
            preview.classList.add('is-animating')
            if((has_axes || has_alternates) && frame === null)
            {
                frame = window.requestAnimationFrame(animate)
            }
        }

        function stop__ANIMATION()
        {
            preview.classList.remove('is-animating')
            if(frame !== null)
            {
                window.cancelAnimationFrame(frame)
                frame = null
            }
            apply__DEFAULTS()
        }

        function sync__ANIMATION()
        {
            const interaction_active = pointer_inside || focus_inside
            if(interaction_active && !reduced_motion.matches && document.visibilityState !== 'hidden') start__ANIMATION()
            else stop__ANIMATION()
        }

        function enter__POINTER()
        {
            pointer_inside = true
            sync__ANIMATION()
        }

        function leave__POINTER()
        {
            pointer_inside = false
            sync__ANIMATION()
        }

        function enter__FOCUS()
        {
            focus_inside = true
            sync__ANIMATION()
        }

        function leave__FOCUS(event)
        {
            focus_inside = Boolean(event.relatedTarget && interaction_target.contains(event.relatedTarget))
            sync__ANIMATION()
        }

        apply__DEFAULTS()
        interaction_target.addEventListener('pointerenter', enter__POINTER)
        interaction_target.addEventListener('pointerleave', leave__POINTER)
        interaction_target.addEventListener('focusin', enter__FOCUS)
        interaction_target.addEventListener('focusout', leave__FOCUS)
        reduced_motion.addEventListener('change', sync__ANIMATION)
        document.addEventListener('visibilitychange', sync__ANIMATION)

        return () =>
        {
            interaction_target.removeEventListener('pointerenter', enter__POINTER)
            interaction_target.removeEventListener('pointerleave', leave__POINTER)
            interaction_target.removeEventListener('focusin', enter__FOCUS)
            interaction_target.removeEventListener('focusout', leave__FOCUS)
            reduced_motion.removeEventListener('change', sync__ANIMATION)
            document.removeEventListener('visibilitychange', sync__ANIMATION)
            stop__ANIMATION()
        }
    }, [font])

    const class_name = `communal-font-preview${font.uppercaseOnly ? ' communal-font-uppercase' : ''}${font.alternateCount ? ' communal-font-alternates' : ''}`

    return <p ref = {preview_ref} className = {class_name} style = {{ fontFamily: `'${font.family}'` }}>
        <span className = "communal-font-preview-track">
            <span className = "communal-font-preview-copy">{font.sample}{'\u00a0'}</span>
            <span className = "communal-font-preview-copy" aria-hidden = "true">{font.sample}{'\u00a0'}</span>
        </span>
    </p>
}
