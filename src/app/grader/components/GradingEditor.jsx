import ProjectEditor from './ProjectEditor'
import ExerciseEditor from './ExerciseEditor'

export default function GradingEditor({ projectEditor, exerciseEditor })
{
    const selection = projectEditor.selection

    return (
        <section className = "grader-pane">
            <h2>GRADING</h2>
            {selection?.offering.completed && <p className = "admin-notice">Completed</p>}
            {projectEditor.loading ? <p role = "status">Loading grade...</p> : projectEditor.error ?
                <p className = "admin-error" role = "alert">{projectEditor.error}</p> : selection &&
                <fieldset className = "grader-editor-fields" disabled = {projectEditor.busy || selection.offering.completed}>
                    <ProjectEditor editor = {projectEditor} />
                    <ExerciseEditor editor = {exerciseEditor} />
                </fieldset>}
        </section>
    )
}
