'use client'

import { useMemo, useRef, useState } from 'react'

const NODE_WIDTH = 216
const NODE_HEIGHT = 104
const MAP_WIDTH = 2240
const MAP_HEIGHT = 1440
const MAX_X = 2000
const MAX_Y = 1200

function clamp__POSITION(value, maximum)
{
    const number = Number(value)
    if(!Number.isFinite(number)) return 0
    return Math.min(maximum, Math.max(0, Math.round(number)))
}

export default function DungeonSemesterMap({ nodes, onChange, onSave, busy, offeringLabel })
{
    const [selectedId, setSelectedId] = useState(null)
    const drag = useRef(null)
    const selected = nodes.find(node => node.id === selectedId) || nodes[0] || null
    const selected_prerequisites = new Set(selected?.prerequisiteIds || [])
    const node_by_id = useMemo(
        () => new Map(nodes.map(node => [node.id, node])),
        [nodes]
    )

    function update__NODE(id, changes)
    {
        onChange(nodes.map(node => node.id === id ? { ...node, ...changes } : node))
    }

    function start__DRAG(event, node)
    {
        const rectangle = event.currentTarget.getBoundingClientRect()
        drag.current = {
            id     : node.id,
            offsetX: event.clientX - rectangle.left,
            offsetY: event.clientY - rectangle.top,
        }
        setSelectedId(node.id)
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', String(node.id))
    }

    function drop__NODE(event)
    {
        event.preventDefault()
        if(!drag.current) return
        const rectangle = event.currentTarget.getBoundingClientRect()
        update__NODE(drag.current.id, {
            mapX: clamp__POSITION(event.clientX - rectangle.left - drag.current.offsetX, MAX_X),
            mapY: clamp__POSITION(event.clientY - rectangle.top - drag.current.offsetY, MAX_Y),
        })
        drag.current = null
    }

    function toggle__PREREQUISITE(prerequisite_id, checked)
    {
        if(!selected) return
        const next = new Set(selected.prerequisiteIds)
        if(checked) next.add(prerequisite_id)
        else next.delete(prerequisite_id)
        update__NODE(selected.id, { prerequisiteIds: [...next] })
    }

    return (
        <div className = "dungeon-map-editor">
            <div className = "dungeon-map-toolbar">
                <div>
                    <strong>{offeringLabel}</strong>
                    <span>{nodes.length} dungeon section{nodes.length === 1 ? '' : 's'}</span>
                </div>
                <button type = "button" onClick = {onSave} disabled = {busy || nodes.length === 0}>Save semester map</button>
            </div>

            {nodes.length === 0 ? (
                <p className = "dungeon-map-empty">No chambers.</p>
            ) : (
                <div className = "dungeon-map-layout">
                    <div className = "dungeon-map-viewport" aria-label = "Semester dungeon map">
                        <div
                            className = "dungeon-map-canvas"
                            style = {{ width: MAP_WIDTH, height: MAP_HEIGHT }}
                            onDragOver = {event => event.preventDefault()}
                            onDrop = {drop__NODE}
                        >
                            <svg className = "dungeon-map-links" viewBox = {`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} aria-hidden = "true">
                                <defs>
                                    <marker id = "dungeon-map-arrow" viewBox = "0 0 10 10" refX = "9" refY = "5" markerWidth = "7" markerHeight = "7" orient = "auto-start-reverse">
                                        <path d = "M 0 0 L 10 5 L 0 10 z" />
                                    </marker>
                                </defs>
                                {nodes.flatMap(node => node.prerequisiteIds.map(prerequisite_id =>
                                {
                                    const prerequisite = node_by_id.get(prerequisite_id)
                                    if(!prerequisite) return null
                                    return <line
                                        key = {`${prerequisite_id}-${node.id}`}
                                        x1 = {prerequisite.mapX + NODE_WIDTH}
                                        y1 = {prerequisite.mapY + (NODE_HEIGHT / 2)}
                                        x2 = {node.mapX}
                                        y2 = {node.mapY + (NODE_HEIGHT / 2)}
                                        markerEnd = "url(#dungeon-map-arrow)"
                                    />
                                }))}
                            </svg>

                            {nodes.map(node => (
                                <button
                                    key = {node.id}
                                    type = "button"
                                    className = {`dungeon-map-node${node.id === selected?.id ? ' is-selected' : ''}${node.published ? '' : ' is-private'}`}
                                    style = {{ left: node.mapX, top: node.mapY }}
                                    draggable = "true"
                                    aria-pressed = {node.id === selected?.id}
                                    onClick = {() => setSelectedId(node.id)}
                                    onDragStart = {event => start__DRAG(event, node)}
                                    onDragEnd = {() => { drag.current = null }}
                                >
                                    <span>{node.campaignName}</span>
                                    <strong>{node.title}</strong>
                                    <small>{node.prerequisiteIds.length} prerequisite{node.prerequisiteIds.length === 1 ? '' : 's'} · {node.published ? 'Published' : 'Private'}</small>
                                </button>
                            ))}
                        </div>
                    </div>

                    {selected && <aside className = "dungeon-map-inspector" aria-label = "Selected dungeon section">
                        <p>Selected section</p>
                        <h3>{selected.title}</h3>
                        <small>{selected.campaignName}</small>
                        <div className = "dungeon-map-coordinate-grid">
                            <label>X position<input type = "number" min = "0" max = {MAX_X} step = "1" value = {selected.mapX} onChange = {event => update__NODE(selected.id, { mapX: clamp__POSITION(event.target.value, MAX_X) })} /></label>
                            <label>Y position<input type = "number" min = "0" max = {MAX_Y} step = "1" value = {selected.mapY} onChange = {event => update__NODE(selected.id, { mapY: clamp__POSITION(event.target.value, MAX_Y) })} /></label>
                        </div>
                        <fieldset className = "dungeon-map-prerequisites">
                            <legend>Must complete first</legend>
                            {nodes.filter(node => node.id !== selected.id).map(node => (
                                <label key = {node.id}>
                                    <input
                                        type = "checkbox"
                                        checked = {selected_prerequisites.has(node.id)}
                                        onChange = {event => toggle__PREREQUISITE(node.id, event.target.checked)}
                                    />
                                    <span><strong>{node.title}</strong><small>{node.campaignName}</small></span>
                                </label>
                            ))}
                            {nodes.length === 1 && <p>This first section has no prerequisites.</p>}
                        </fieldset>
                    </aside>}
                </div>
            )}
        </div>
    )
}
