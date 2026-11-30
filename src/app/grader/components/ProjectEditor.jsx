export default function ProjectEditor({ editor })
{
    const selection = editor.selection
    if(!selection?.project) return null
    const form = editor.modifierForm

    return (
        <section className = "grader-project-editor">
            <label className = "grader-checkbox">
                <input type = "checkbox" checked = {editor.graded} onChange = {(event) => editor.toggleGraded(event.target.checked)} />
                Mark as graded
            </label>

            {selection.offering?.gradingCapsEnabled && (
                <label className = "grader-checkbox">
                    <input type = "checkbox" checked = {editor.completed} onChange = {(event) => editor.toggleCompleted(event.target.checked)} />
                    Mark as completed
                </label>
            )}

            <p><em>{selection.project.name}</em></p>
            <div>
                {selection.project.rubricItems.map(item => (
                    <div key = {item.id} className = "grader-row">
                        <div><strong>{item.name}</strong> ({item.type}){item.weight != null ? ` — weight ${item.weight}` : ''}</div>
                        <input type = "range" min = {0} max = {100} value = {editor.scores[item.id] ?? 0} onChange = {(event) => editor.setScores(current => ({ ...current, [item.id]: Number(event.target.value) }))} />
                        <span className = "grader-score">{editor.scores[item.id] ?? 0}</span>
                    </div>
                ))}
            </div>

            <div className = "grader-modifiers">
                <h3>Modifiers (± points)</h3>
                <ul>
                    {editor.modifiers.map(modifier => (
                        <li key = {modifier.id}>
                            <button type = "button" onClick = {() => editor.removeModifier(modifier.id)} className = "admin-delete-button">X</button>
                            {modifier.points > 0 ? '+' : ''}{modifier.points}{modifier.reason ? ` — ${modifier.reason}` : ''}
                        </li>
                    ))}
                </ul>
                <div className = "grader-compact-row">
                    <input type = "number" step = "0.1" placeholder = "Points" value = {form.points} onChange = {(event) => editor.setModifierForm({ ...form, points: event.target.value })} className = "admin-inline-control admin-number-small" />
                    <input placeholder = "Description" value = {form.reason} onChange = {(event) => editor.setModifierForm({ ...form, reason: event.target.value })} className = "admin-inline-control" />
                    <button type = "button" onClick = {editor.addModifier}>Add</button>
                </div>
            </div>

            <p>
                <strong>Running score</strong> — {editor.runningScore}<br />
                <strong>With modifiers</strong> — {editor.modifierTotal}<br />
                <strong>Final grade</strong> — {editor.finalScore} ({editor.letter})
            </p>
            <textarea placeholder = "Overall comment (optional)" value = {editor.comment} onChange = {(event) => editor.setComment(event.target.value)} className = "admin-full-textarea" />
            <div className = "grader-compact-row"><button type = "button" onClick = {editor.save}>Save Grades</button></div>
        </section>
    )
}
