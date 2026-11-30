import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const component = fs.readFileSync(new URL('../src/components/CodeExamples.jsx', import.meta.url), 'utf8')
const styles = fs.readFileSync(new URL('../src/styles/application.css', import.meta.url), 'utf8')

test('read-only CodeMirror blocks highlight lines only on deliberate hover', () =>
{
    assert.doesNotMatch(component, /highlightActiveLine/)
    assert.doesNotMatch(styles, /cm-activeLine/)
    assert.match(styles, /\.code-example \.cm-line:hover/)
})
