'use client'

import { useCallback, useEffect, useState } from 'react'

export default function DungeonRuns({ campaignId, activated })
{
    const [runs, setRuns] = useState([])
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(true)
    const load = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const response = await fetch(`/api/dungeon/runs?campaignId=${campaignId}`, { cache: 'no-store' })
            const data = await response.json()
            if(!response.ok) throw new Error(data.error || 'Unable to load runs.')
            setRuns(data)
        }catch(nextError) { setError(nextError.message) }
        finally { setLoading(false) }
    }, [campaignId])
    useEffect(() => {
        const timer = window.setTimeout(() => { load() }, 0)
        return () => window.clearTimeout(timer)
    }, [load])

    return <section className = "admin-card">
        <h2>Roguelike run log</h2>
        <p>{activated ? 'Tracked runs: on' : 'Tracked runs: off'}</p>
        <button type = "button" disabled = {loading} onClick = {load}>{loading ? 'Loading…' : 'Refresh runs'}</button>
        {error && <p role = "alert" className = "admin-error">{error}</p>}
        {!loading && !error && runs.length === 0 && <p>No runs recorded yet.</p>}
        {runs.length > 0 && <div className = "admin-table-wrap"><table>
            <thead><tr><th>Student</th><th>Started</th><th>Outcome</th><th>Score</th><th>Details</th><th>Review</th></tr></thead>
            <tbody>{runs.map(run => <tr key = {run.id}>
                <td>{run.student.first_name} {run.student.last_name}</td>
                <td>{new Date(run.startedAt).toLocaleString()}</td>
                <td>{run.outcome}</td><td>{run.score}</td>
                <td>{run.stats ? `${run.stats.turns} turns · ${run.stats.kills} enemies · ${run.stats.relics} relics` : '—'}<br /><small>Seed {run.seed ?? '—'}</small></td>
                <td>{run.endedAt ? 'Pending teacher review' : 'In progress'}</td>
            </tr>)}</tbody>
        </table></div>}
    </section>
}
