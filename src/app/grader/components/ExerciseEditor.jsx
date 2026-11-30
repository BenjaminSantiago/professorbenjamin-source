export default function ExerciseEditor({ editor })
{
    const selection = editor.selection
    if(!selection?.exercise) return null
    const exercise = selection.exercise
    const form = editor.modifierForm

    return (
        <section className = "grader-exercise-editor">
            <p><em>{exercise.name}</em></p>
            {selection.offering?.gradingCapsEnabled && (
                <label className = "grader-checkbox">
                    <input type = "checkbox" checked = {editor.completed} onChange = {(event) => editor.toggleCompleted(event.target.checked)} />
                    Mark as completed
                </label>
            )}

            <input type = "range" min = {0} max = {exercise.maxScore} value = {editor.scores.exercise ?? exercise.maxScore} onChange = {(event) => editor.setScores({ exercise: Number(event.target.value) })} />
            <span>{editor.scores.exercise ?? exercise.maxScore}</span>

            <h3>Exercise Modifiers (± points)</h3>
            <ul>
                {editor.modifiers.map(modifier => (
                    <li key = {modifier.id}>
                        <button type = "button" onClick = {() => editor.removeModifier(modifier.id)} className = "admin-delete-button">X</button>
                        {modifier.points > 0 ? '+' : ''}{modifier.points}{modifier.reason ? ` — ${modifier.reason}` : ''}
                    </li>
                ))}
            </ul>
            <div className = "grader-compact-row">
                <input type = "number" step = "0.1" placeholder = "Points" value = {form.points} onChange = {(event) => editor.setModifierForm({ ...form, points: event.target.value })} />
                <input placeholder = "Description" value = {form.reason} onChange = {(event) => editor.setModifierForm({ ...form, reason: event.target.value })} />
                <button type = "button" onClick = {editor.addModifier}>Add Modifier</button>
            </div>

            <p>
                <strong>Running score</strong> — {editor.runningScore}<br />
                <strong>With modifiers</strong> — {editor.modifierTotal}<br />
                <strong>Final grade</strong> — {editor.finalScore} ({editor.letter})
            </p>
            <textarea placeholder = "Comment (optional)" value = {editor.comment} onChange = {(event) => editor.setComment(event.target.value)} className = "admin-full-textarea" />
            <button type = "button" onClick = {editor.save}>Save Exercise Grade</button>
        </section>
    )
}
