'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

const SPEEDS = [
    { value: 0.35, label: 'Slow' },
    { value: 0.75, label: 'Medium' },
    { value: 1.5, label: 'Fast' },
    { value: 3, label: 'Very fast' },
]

export default function FontPlayground({ font })
{
    const playground_ref = useRef(null)
    const defaults = useMemo(
        () => Object.fromEntries(font.axes.map(axis => [axis.tag, axis.default])),
        [font.axes]
    )
    const [values, setValues] = useState(defaults)
    const [playing, setPlaying] = useState(false)
    const [speed, setSpeed] = useState(0.75)
    const [text, setText] = useState(`${font.sample}\n${font.characters}`)
    const [visible, setVisible] = useState(false)

    useEffect(() =>
    {
        const playground = playground_ref.current
        if(!playground) return

        const observer = new IntersectionObserver(entries =>
        {
            setVisible(Boolean(entries[0]?.isIntersecting && entries[0].intersectionRatio > 0))
        }, { threshold: 0 })
        observer.observe(playground)
        return () => observer.disconnect()
    }, [])

    useEffect(() =>
    {
        if(!playing || !visible || font.axes.length === 0) return
        let frame = 0
        let last_update = 0
        const start = performance.now()
        function animate(now)
        {
            if(now - last_update > 32)
            {
                const time = ((now - start) / 1000) * speed
                setValues(Object.fromEntries(font.axes.map((axis, index) =>
                {
                    const progress = (Math.sin(time + (index * Math.PI * 0.62)) + 1) / 2
                    return [axis.tag, axis.minimum + ((axis.maximum - axis.minimum) * progress)]
                })))
                last_update = now
            }
            frame = window.requestAnimationFrame(animate)
        }
        frame = window.requestAnimationFrame(animate)
        return () => window.cancelAnimationFrame(frame)
    }, [font.axes, playing, speed, visible])

    const variation_settings = font.axes.map(axis => `'${axis.tag}' ${values[axis.tag]}`).join(', ')

    return (
        <div ref = {playground_ref} className = "communal-playground">
            <label className = "communal-type-area-label" htmlFor = "communal-type-area">Type specimen</label>
            <textarea
                id = "communal-type-area"
                className = {`communal-type-area${font.uppercaseOnly ? ' communal-font-uppercase' : ''}`}
                spellCheck = "false"
                value = {text}
                onChange = {event => setText(font.uppercaseOnly ? event.target.value.toUpperCase() : event.target.value)}
                style = {{ fontFamily: `'${font.family}'`, fontVariationSettings: variation_settings || 'normal' }}
            />

            {font.axes.length > 0 && <section className = "communal-axis-panel" aria-label = "Variable font controls">
                <div className = "communal-animation-controls">
                    <button type = "button" aria-pressed = {playing} onClick = {() => setPlaying(true)}>Play</button>
                    <button type = "button" aria-pressed = {!playing} onClick = {() => setPlaying(false)}>Pause</button>
                    <label>Speed<select value = {speed} onChange = {event => setSpeed(Number(event.target.value))}>{SPEEDS.map(option => <option key = {option.value} value = {option.value}>{option.label}</option>)}</select></label>
                </div>
                <div className = "communal-axis-sliders">
                    {font.axes.map(axis => <label key = {axis.tag}>
                        <span>{axis.name} <code>{axis.tag}</code></span>
                        <input type = "range" min = {axis.minimum} max = {axis.maximum} step = {(axis.maximum - axis.minimum) / 500} value = {values[axis.tag]} onChange = {event => { setPlaying(false); setValues(current => ({ ...current, [axis.tag]: Number(event.target.value) })) }} />
                        <output>{Number(values[axis.tag]).toFixed(1)}</output>
                    </label>)}
                </div>
            </section>}
        </div>
    )
}
