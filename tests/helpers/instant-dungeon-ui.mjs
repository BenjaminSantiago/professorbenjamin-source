import fs from 'node:fs'
import vm from 'node:vm'

// Controller/world suites skip elapsed narration; shared-interface tests cover
// the real timed presenter, keyboard acceleration and completion gate.
export function installInstantDungeonUI(context) {
    vm.runInContext(fs.readFileSync('private/dungeons/shared/interface.js', 'utf8'), context)
    const window = context.window
    window.DungeonUI = { ...window.DungeonUI, dialogue({ text, actions, onReady = () => {} }) {
        let line = ''
        return {
            ready: true,
            get text() { return line },
            show(value, speaker, { speak = true } = {}) { line = value; text.textContent = value; actions.hidden = false; if(speak) window.DungeonStandards.speech.say(value, speaker); onReady() },
            stop() { window.DungeonStandards.speech.stop() },
            accelerate() {},
        }
    } }
}
