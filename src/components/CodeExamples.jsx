'use client'

import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import {
    EditorView,
    lineNumbers,
} from '@codemirror/view'
import { syntaxHighlighting } from '@codemirror/language'
import { classHighlighter } from '@lezer/highlight'
import { html as html__LANGUAGE } from '@codemirror/lang-html'
import { css as css__LANGUAGE } from '@codemirror/lang-css'
import { javascript as javascript__LANGUAGE } from '@codemirror/lang-javascript'
import { python as python__LANGUAGE } from '@codemirror/lang-python'
import { json as json__LANGUAGE } from '@codemirror/lang-json'
import { sql as sql__LANGUAGE } from '@codemirror/lang-sql'

const LANGUAGE_MAP = {
    css       : { extension: css__LANGUAGE, label: 'CSS' },
    html      : { extension: html__LANGUAGE, label: 'HTML' },
    javascript: { extension: javascript__LANGUAGE, label: 'JavaScript' },
    js        : { extension: javascript__LANGUAGE, label: 'JavaScript' },
    json      : { extension: json__LANGUAGE, label: 'JSON' },
    python    : { extension: python__LANGUAGE, label: 'Python' },
    py        : { extension: python__LANGUAGE, label: 'Python' },
    sql       : { extension: sql__LANGUAGE, label: 'SQL' },
}

function get__LANGUAGE(code)
{
    const language_class = Array.from(code.classList).find(name =>
        name.startsWith('language-')
    )
    const language_name = language_class?.slice('language-'.length).toLowerCase()
    return LANGUAGE_MAP[language_name] || null
}

function get__DOCUMENTtop(element)
{
    let top = 0
    let current_element = element

    while(current_element)
    {
        top += current_element.offsetTop || 0
        current_element = current_element.offsetParent
    }

    return top
}

export default function Code__EXAMPLES({ html })
{
    const container_ref = useRef(null)

    useEffect(() =>
    {
        const container = container_ref.current
        if(!container) return

        const headings = Array.from(container.children).filter(child => child.tagName === 'H2')
        let scroll_frame = null
        let measure_frame = null
        let heading_tops = []
        let heading_resize_observer = null

        function sync__STICKYheading()
        {
            scroll_frame = null
            const sticky_top = document.querySelector('.content-page-breadcrumb-sticky')
                ?.getBoundingClientRect().bottom || 0
            const document_boundary = window.scrollY + sticky_top
            let active_heading = null

            for(const [index, heading] of headings.entries())
            {
                if(heading_tops[index] <= document_boundary) active_heading = heading
            }

            for(const heading of headings)
            {
                heading.classList.toggle('markdown-h2-stuck', heading === active_heading)
            }
        }

        function measure__HEADINGtops()
        {
            measure_frame = null
            heading_tops = headings.map(get__DOCUMENTtop)
            sync__STICKYheading()
        }

        function request__STICKYsync()
        {
            if(scroll_frame === null)
            {
                scroll_frame = window.requestAnimationFrame(sync__STICKYheading)
            }
        }

        function request__HEADINGmeasure()
        {
            if(measure_frame === null)
            {
                measure_frame = window.requestAnimationFrame(measure__HEADINGtops)
            }
        }

        const examples = []
        const cleanup_buttons = []

        for(const code of container.querySelectorAll('pre > code'))
        {
            const pre = code.parentElement
            if(pre.dataset.codeMirrorReady === 'true') continue

            const language = get__LANGUAGE(code)
            const source = code.textContent || ''
            const wrapper = document.createElement('div')
            const toolbar = document.createElement('div')
            const host = document.createElement('div')

            wrapper.className = 'code-example'
            toolbar.className = 'code-example-toolbar'
            host.className = 'code-example-editor'
            toolbar.textContent = language?.label || 'Text'
            pre.dataset.codeMirrorReady = 'true'
            pre.parentNode.insertBefore(wrapper, pre)
            wrapper.append(toolbar, host, pre)

            if(language)
            {
                const copy_button = document.createElement('button')
                copy_button.type = 'button'
                copy_button.className = 'code-copy-button'
                copy_button.textContent = 'Copy'
                copy_button.setAttribute('aria-label', `Copy ${language.label} code`)

                const copy__SOURCE = async () =>
                {
                    try
                    {
                        await navigator.clipboard.writeText(source)
                        copy_button.textContent = 'Copied!'
                        window.setTimeout(() => { copy_button.textContent = 'Copy' }, 1600)
                    }catch
                    {
                        copy_button.textContent = 'Copy failed'
                    }
                }

                copy_button.addEventListener('click', copy__SOURCE)
                cleanup_buttons.push(() => copy_button.removeEventListener('click', copy__SOURCE))
                toolbar.append(copy_button)
            }

            const editor_extensions = [
                lineNumbers(),
                syntaxHighlighting(classHighlighter),
                EditorState.readOnly.of(true),
                EditorView.editable.of(false),
                EditorView.lineWrapping,
            ]

            if(language) editor_extensions.splice(1, 0, language.extension())

            const editor = new EditorView({
                parent: host,
                state : EditorState.create({
                    doc       : source,
                    extensions: editor_extensions,
                }),
            })

            examples.push({ editor, pre, wrapper })
            pre.hidden = true
        }

        if(headings.length > 0)
        {
            window.addEventListener('scroll', request__STICKYsync, { passive: true })
            window.addEventListener('resize', request__HEADINGmeasure)
            heading_resize_observer = new ResizeObserver(request__HEADINGmeasure)
            heading_resize_observer.observe(container)
            request__HEADINGmeasure()
        }

        return () =>
        {
            window.removeEventListener('scroll', request__STICKYsync)
            window.removeEventListener('resize', request__HEADINGmeasure)
            heading_resize_observer?.disconnect()
            if(scroll_frame !== null) window.cancelAnimationFrame(scroll_frame)
            if(measure_frame !== null) window.cancelAnimationFrame(measure_frame)
            headings.forEach(heading => heading.classList.remove('markdown-h2-stuck'))
            cleanup_buttons.forEach(cleanup => cleanup())
            examples.forEach(({ editor, pre, wrapper }) =>
            {
                editor.destroy()
                pre.hidden = false
                delete pre.dataset.codeMirrorReady

                if(wrapper.parentNode)
                {
                    wrapper.parentNode.insertBefore(pre, wrapper)
                    wrapper.remove()
                }
            })
        }
    }, [html])

    return (
        <div
            ref = {container_ref}
            className = "markdown"
            dangerouslySetInnerHTML = {{ __html: html }}
        />
    )
}
