'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Class__CATEGORYgrid from '@/components/ClassCategoryGrid'
import { split__CATEGORYitems } from '@/lib/categoryLayout.mjs'
import { group__WEEKitems, sort__WEEKitems } from '@/lib/classContentWeeks.mjs'
import { current__CLASSweek } from '@/lib/classCurrentWeek.mjs'
import { normalize__CLASShomework, normalize__CLASSweeklyContent } from '@/lib/classHomework.mjs'
import { has__NUMBEREDtitles, split__NUMBEREDtitle } from '@/lib/classContentTitles.mjs'
import { group__RELEVANTschedule } from '@/lib/classRelevantDates.mjs'

const BADGE_LABELS = {
    new     : 'NEW!',
    updated : 'UPDATED!',
    revised : 'REVISED!',
    homework: 'HW!',
    hw      : 'HW!',
    interactive: 'INTERACTIVE!',
}

const CATEGORY_LABELS = {
    hw       : 'Homework',
    exercises: 'Exercises',
    projects : 'Projects',
    resources: 'Resources',
}

const VIEW_STORAGE_KEY = 'class-content-view'
const WEEK_WIDTH_STORAGE_KEY = 'class-week-width'
const WEEK_ORDER_STORAGE_KEY = 'class-week-order'
const WEEK_ORDERS = ['ascending', 'descending', 'futureless']
const WEEK_ORDER_LABELS = { ascending: 'Ascending', descending: 'Descending', futureless: 'Futureless' }
const VIEW_CHANGE_EVENT = 'professorbenjamin:class-view'
let unsaved_view = null
let unsaved_week_width = null
let unsaved_week_order = null

function subscribe__VIEW(callback)
{
    window.addEventListener('storage', callback)
    window.addEventListener(VIEW_CHANGE_EVENT, callback)
    return () =>
    {
        window.removeEventListener('storage', callback)
        window.removeEventListener(VIEW_CHANGE_EVENT, callback)
    }
}

function get__VIEWsnapshot()
{
    let view = unsaved_view || 'week'
    let week_width = unsaved_week_width || 'expanded'
    let week_order = unsaved_week_order || 'ascending'
    try
    {
        if(!unsaved_view)
            view = window.localStorage.getItem(VIEW_STORAGE_KEY) === 'category' ? 'category' : 'week'
        if(!unsaved_week_width)
            week_width = window.localStorage.getItem(WEEK_WIDTH_STORAGE_KEY) === 'compact' ? 'compact' : 'expanded'
        if(!unsaved_week_order)
        {
            const stored_order = window.localStorage.getItem(WEEK_ORDER_STORAGE_KEY)
            week_order = WEEK_ORDERS.includes(stored_order) ? stored_order : 'ascending'
        }
    }
    catch
    {
        // Fall back to the in-memory choice or the defaults.
    }
    return `${view}:${week_width}:${week_order}`
}

function get__SERVERview()
{
    return 'week:expanded:ascending'
}

function save__VIEW(next_view, next_week_width, next_week_order)
{
    // Keep the toggle usable for this session if browser storage is unavailable.
    unsaved_view = next_view
    unsaved_week_width = next_week_width
    unsaved_week_order = next_week_order
    try
    {
        window.localStorage.setItem(VIEW_STORAGE_KEY, next_view)
        unsaved_view = null
        window.localStorage.setItem(WEEK_WIDTH_STORAGE_KEY, next_week_width)
        unsaved_week_width = null
        window.localStorage.setItem(WEEK_ORDER_STORAGE_KEY, next_week_order)
        unsaved_week_order = null
    }
    catch
    {
        // Retain the in-memory preference when storage is blocked or full.
    }
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT))
}

function category__LABEL(type)
{
    const normalized_type = String(type || 'Other').trim().toLowerCase()
    return CATEGORY_LABELS[normalized_type] || normalized_type
}

function format__DATE(date)
{
    return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}/${date.getUTCFullYear()}`
}

function Content__LINK({
    item,
    href,
    show_badge_column,
    show_number_column,
    show_category_column = false,
    trim_number = false,
    stack_descriptions = false,
})
{
    const descriptions = Array.isArray(item.descriptions)
        ? item.descriptions.map(value => String(value || '').trim()).filter(Boolean)
        : item.description ? [item.description] : []
    const numbered_title = show_number_column || trim_number
        ? split__NUMBEREDtitle(item.title)
        : null
    const classes = [
        'class-content-item',
        ['hw', 'homework'].includes(String(item.type || '').trim().toLowerCase()) ? 'class-content-item-homework' : '',
        show_badge_column ? 'class-content-item-with-badges' : '',
        show_number_column ? 'class-content-item-with-number' : '',
        show_category_column ? 'class-content-item-with-category' : '',
        !show_badge_column && !show_number_column && !show_category_column ? 'class-content-item-title-only' : '',
    ].filter(Boolean).join(' ')

    const stacked_descriptions = stack_descriptions && descriptions.length > 0
    const title_class = `class-content-title${stacked_descriptions ? ' class-content-title-stacked' : ''}`
    const title_content = <>
        <span className = "class-content-name">{numbered_title?.title || item.title}</span>
        {descriptions.map((description, index) => (
            <span key = {`${description}-${index}`} className = "class-content-description">{description}</span>
        ))}
    </>
    const title_style = descriptions.length > 0
        ? stacked_descriptions
            ? { '--class-content-detail-count': descriptions.length }
            : { gridTemplateColumns: `minmax(0, 1fr) repeat(${descriptions.length}, minmax(12ch, 0.8fr))` }
        : undefined
    const title_element = href
        ? /^https:\/\//i.test(href)
            ? <a className = {title_class} href = {href} target = "_blank" rel = "noreferrer" style = {title_style} data-detail-count = {descriptions.length || undefined}>{title_content}</a>
            : <Link className = {title_class} href = {href} style = {title_style} data-detail-count = {descriptions.length || undefined}>{title_content}</Link>
        : <span className = {`${title_class} class-content-title-static`} style = {title_style} data-detail-count = {descriptions.length || undefined}>{title_content}</span>

    return (
        <li className = {classes}>
            {show_badge_column && (
                <span className = "class-content-badges">
                    {item.badges.map(badge => (
                        <span key = {badge} className = "status-badge">
                            {BADGE_LABELS[badge] || badge.toUpperCase()}
                        </span>
                    ))}
                </span>
            )}
            {show_number_column && (
                <span className = "class-content-number">{numbered_title.number}</span>
            )}
            {show_category_column && (
                <span className = "class-content-category">{category__LABEL(item.type)}</span>
            )}
            {title_element}
        </li>
    )
}

function Category__CARD({ type, items, class_code, semester, current_week, split = false })
{
    const category_items = items.map(item =>
    {
        const has_homework = current_week != null && (item.schedule || []).some(entry =>
            entry.kind === 'hw' && entry.week === current_week)
        if(!has_homework) return item

        return {
            ...item,
            badges: Array.from(new Set([...(item.badges || []), 'hw'])),
        }
    })
    const show_badge_column = category_items.some(entry => entry.badges.length > 0)
    const show_number_column = has__NUMBEREDtitles(category_items)

    function render__ITEMS(column_items)
    {
        return column_items.map(item => <Content__LINK
            key = {item.contentKey || item.slug}
            item = {item}
            href = {item.href ?? (item.slug ? `/class/${class_code}/${semester}/${item.slug}` : null)}
            show_badge_column = {show_badge_column}
            show_number_column = {show_number_column}
        />)
    }

    if(!split)
    {
        return (
            <section className = "class-category">
                <h3>{category__LABEL(type)}</h3>
                <ul>{render__ITEMS(category_items)}</ul>
            </section>
        )
    }

    const [first_column, second_column] = split__CATEGORYitems(category_items)

    return (
        <section className = "class-category class-category-wide">
            <h3>{category__LABEL(type)}</h3>
            <ul>{render__ITEMS(first_column)}</ul>
            <ul>{render__ITEMS(second_column)}</ul>
        </section>
    )
}

export default function Class__CONTENTbrowser({
    class_code,
    semester,
    type_map,
    class_meta,
    offering_context,
})
{
    const weekly_enabled = class_meta?.weekly_view === true ||
        String(class_meta?.weekly_view || '').toLowerCase() === 'yes'
    const preference_snapshot = useSyncExternalStore(subscribe__VIEW, get__VIEWsnapshot, get__SERVERview)
    const [preferred_view, week_width, week_order] = preference_snapshot.split(':')
    const view = weekly_enabled ? preferred_view : 'category'
    const [query, set__QUERY] = useState('')
    const [clock, set__CLOCK] = useState(() => new Date())
    const [week_jump_request, set__WEEKjumprequest] = useState(0)
    const [week_expansion, set__WEEKexpansion] = useState({})
    const [animated_week, set__ANIMATEDweek] = useState(null)
    const current_week_ref = useRef(null)
    const scroll_week_ref = useRef(null)
    useEffect(() =>
    {
        const interval = window.setInterval(() => set__CLOCK(new Date()), 60 * 1000)
        return () => window.clearInterval(interval)
    }, [])
    useEffect(() =>
    {
        if(!week_jump_request) return
        const target = scroll_week_ref.current || current_week_ref.current
        if(!target) return
        let frame
        const controller = new AbortController()
        function stop__SCROLL()
        {
            window.cancelAnimationFrame(frame)
            controller.abort()
        }
        for(const event of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
            window.addEventListener(event, stop__SCROLL, { passive: true, signal: controller.signal })
        function start__SCROLL()
        {
            if(controller.signal.aborted || !target.isConnected) return
            if(!target.contains(document.activeElement))
                target.focus({ preventScroll: true })
            if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
            {
                target.scrollIntoView({ behavior: 'instant', block: 'start' })
                controller.abort()
                return
            }

            const styles = window.getComputedStyle(target)
            const offset = parseFloat(styles.scrollMarginTop) || 0
            const duration = scroll_week_ref.current
                ? parseFloat(styles.getPropertyValue('--class-week-motion')) || 180
                : 420
            const origin = window.scrollY
            const destination = Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset)
            let started = null
            function scroll__FRAME(timestamp)
            {
                started ??= timestamp
                const progress = Math.min((timestamp - started) / duration, 1)
                window.scrollTo({
                    top: origin + (destination - origin) * (1 - (1 - progress) ** 3),
                    behavior: 'instant',
                })
                if(progress < 1) frame = window.requestAnimationFrame(scroll__FRAME)
                else controller.abort()
            }
            frame = window.requestAnimationFrame(scroll__FRAME)
        }
        // Finish expanding or collapsing before measuring the final layout and scrolling.
        const animations = target.querySelector('.class-week-reveal')?.getAnimations() || []
        Promise.allSettled(animations.map(animation => animation.finished)).then(start__SCROLL)
        return stop__SCROLL
    }, [week_jump_request])
    const normalized_query = query.trim().toLowerCase()
    const display_type_map = useMemo(() =>
    {
        const result = Object.fromEntries(
            Object.entries(type_map).map(([type, items]) => [type, [...items]])
        )
        const source_items = Object.values(type_map).flat()
        const class_homework = normalize__CLASShomework(
            class_meta?.homework,
            class_code,
            semester
        )
        const class_weekly_content = normalize__CLASSweeklyContent(
            class_meta?.weekly_content ?? class_meta?.weeklyContent,
            class_code,
            semester
        )
        const relevant_homework = source_items.flatMap(item =>
            group__RELEVANTschedule(item.schedule, 'hw').map((group, index) => ({
                ...item,
                contentKey : `${item.slug}--relevant-hw-${group.week}-${index}`,
                type       : 'hw',
                week       : group.week,
                weeks      : [group.week],
                schedule   : [],
                description: null,
                descriptions: group.descriptions,
                badges     : Array.from(new Set([...(item.badges || []), 'hw'])),
                searchText : `${item.searchText} ${item.title} ${group.descriptions.join(' ')}`,
            }))
        )

        if(relevant_homework.length > 0 || class_homework.length > 0)
        {
            result.hw = [...(result.hw || []), ...relevant_homework, ...class_homework]
        }

        for(const item of class_weekly_content)
        {
            result[item.type] = [...(result[item.type] || []), item]
        }

        return result
    }, [class_code, class_meta?.homework, class_meta?.weekly_content, class_meta?.weeklyContent, semester, type_map])
    const all_items = useMemo(() => Object.values(display_type_map).flat(), [display_type_map])
    const class_content_links = all_items.filter(item => item.classLink)
    const visible_items = all_items.filter(item =>
        !normalized_query ||
        item.title.toLowerCase().includes(normalized_query) ||
        item.searchText.toLowerCase().includes(normalized_query)
    )
    const visible_keys = new Set(visible_items.map(item => item.contentKey || item.slug))
    const start_date_value = class_meta?.start_date || offering_context?.attendanceStartDate
    const start_date = start_date_value ? new Date(start_date_value) : null
    const current_week = current__CLASSweek(start_date_value, clock)
    const class_links = offering_context?.classLinks?.length
        ? offering_context.classLinks
        : Array.isArray(class_meta?.links)
            ? class_meta.links.filter(link => link?.label && /^https:\/\//i.test(link?.url || ''))
            : []

    const week_map = group__WEEKitems(visible_items.filter(entry => !entry.classLink))
    const can_jump_to_current_week = group__WEEKitems(all_items.filter(entry => !entry.classLink)).has(current_week)

    const weeks = Array.from(week_map.entries())
        .map(([week, items]) => [week, sort__WEEKitems(items)])
        .filter(([week]) => week_order !== 'futureless' || week === 'other' ||
            (current_week != null && week <= current_week))
        .sort(([left], [right]) =>
        {
            if(left === right) return 0
            if(left === 'other') return 1
            if(right === 'other') return -1
            return week_order === 'ascending' ? left - right : right - left
        })
    const next_week_order = WEEK_ORDERS[(WEEK_ORDERS.indexOf(week_order) + 1) % WEEK_ORDERS.length]

    function is__WEEKexpanded(week)
    {
        const is_past_week = typeof week === 'number' && current_week != null && week < current_week
        const expansion_key = `${class_code}:${semester}:${week}:${normalized_query}`
        // Search results start open; clearing search restores the normal week toggles.
        return week_expansion[expansion_key] ?? (Boolean(normalized_query) || !is_past_week)
    }

    const any_week_expanded = weeks.some(([week]) => is__WEEKexpanded(week))

    function toggle__ALLweeks()
    {
        set__ANIMATEDweek(null)
        set__WEEKexpansion(previous =>
        {
            const next = { ...previous }
            for(const [week] of weeks)
                next[`${class_code}:${semester}:${week}:${normalized_query}`] = !any_week_expanded
            return next
        })
    }

    const class_link_entries = [
        ...class_links.map(link => ({
            key     : link.id || `${link.label}-${link.url}`,
            label   : link.label,
            href    : link.url,
            external: true,
        })),
        ...class_content_links.map(item => ({
            key     : item.contentKey || item.slug,
            label   : item.title,
            href    : `/class/${class_code}/${semester}/${item.slug}`,
            external: false,
        })),
    ]
    const class_links_card = class_link_entries.length > 0 ? (
        <aside className = "class-links" aria-label = "Class links">
            <h3>Class Links</h3>
            <ul>
                {class_link_entries.map(link => (
                    <li key = {link.key}>
                        {link.external ? (
                            <a href = {link.href} target = "_blank" rel = "noreferrer">
                                {link.label} <span aria-hidden = "true">↗</span>
                                <span className = "sr-only"> (opens in a new tab)</span>
                            </a>
                        ) : (
                            <Link href = {link.href}>{link.label}</Link>
                        )}
                    </li>
                ))}
            </ul>
        </aside>
    ) : null
    const category_groups = Object.entries(display_type_map)
    .filter(([type]) => type.trim().toLowerCase() !== 'hw')
    .map(([type, items]) => ({
        type,
        items: items.filter(item =>
            !item.weeklyOnly &&
            !item.classLink &&
            visible_keys.has(item.contentKey || item.slug) &&
            !String(item.slug || '').startsWith('_')
        ),
    })).filter(group => group.items.length > 0).sort((left, right) =>
    {
        const left_is_resources = left.type.trim().toLowerCase() === 'resources'
        const right_is_resources = right.type.trim().toLowerCase() === 'resources'

        if(left_is_resources === right_is_resources) return 0
        return left_is_resources ? -1 : 1
    })
    const category_cards = [
        ...(class_links_card ? [{
            key    : 'class-links',
            kind   : 'links',
            content: class_links_card,
        }] : []),
        ...category_groups.map(({ type, items }) => ({
            key       : type,
            kind      : 'category',
            item_count: items.length,
            content: (
                <Category__CARD
                    type = {type}
                    items = {items}
                    class_code = {class_code}
                    semester = {semester}
                    current_week = {current_week}
                />
            ),
            wide_content: (
                <Category__CARD
                    type = {type}
                    items = {items}
                    class_code = {class_code}
                    semester = {semester}
                    current_week = {current_week}
                    split
                />
            ),
        })),
    ]

    return (
        <section className = "class-browser">
            <div className = "class-browser-controls">
                <div className = {`class-control-table${weekly_enabled ? '' : ' class-control-table-search-only'}`}>
                    {weekly_enabled && <span className = "class-control-label">View</span>}
                    <span className = "class-control-label class-search-label">Search</span>

                    {weekly_enabled && (
                        <div className = "class-view-selector" aria-label = "Content view">
                            <button
                                type = "button"
                                className = "class-week-width-toggle"
                                aria-label = "Expanded weekly width"
                                aria-pressed = {week_width === 'expanded'}
                                title = {week_width === 'expanded' ? 'Compact weekly view' : 'Expand weekly view'}
                                onClick = {() => save__VIEW('week', week_width === 'expanded' ? 'compact' : 'expanded', week_order)}
                            >
                                <span aria-hidden = "true">{week_width === 'expanded' ? '→ ←' : '← →'}</span>
                            </button>
                            <button
                                type = "button"
                                className = {view === 'week' ? 'selected' : ''}
                                aria-pressed = {view === 'week'}
                                onClick = {() => save__VIEW('week', week_width, week_order)}
                            >Week</button>
                            <button type = "button" className = {view === 'category' ? 'selected' : ''} aria-pressed = {view === 'category'} onClick = {() => save__VIEW('category', week_width, week_order)}>Category</button>
                        </div>
                    )}

                    <label className = "class-search"><span className = "sr-only">Search this class</span>
                        <input type = "search" value = {query} onChange = {(event) =>
                        {
                            set__ANIMATEDweek(null)
                            set__QUERY(event.target.value)
                        }} placeholder = "Try “green screen” or “HTML”" />
                    </label>
                </div>

            </div>

            {normalized_query && <p>{visible_items.length} matching page{visible_items.length === 1 ? '' : 's'}</p>}

            {view === 'week' ? (
                <div className = {`class-week-view${week_width === 'compact' ? ' class-week-view-compact' : ''}`}>
                    {class_links_card}
                    <div className = "class-week-toolbar">
                        <div className = "class-week-actions" role = "group" aria-label = "Week controls">
                            <button type = "button" disabled = {weeks.length === 0} onClick = {toggle__ALLweeks}>
                                {any_week_expanded ? 'Collapse all weeks' : 'Expand all weeks'}
                            </button>
                            <button
                                type = "button"
                                className = "class-current-week-jump"
                                disabled = {!can_jump_to_current_week}
                                title = {can_jump_to_current_week ? `Go to week ${current_week}` : 'No current week is listed for this class'}
                                onClick = {() =>
                                {
                                    set__ANIMATEDweek(null)
                                    set__QUERY('')
                                    set__WEEKexpansion(previous => ({
                                        ...previous,
                                        [`${class_code}:${semester}:${current_week}:`]: true,
                                    }))
                                    scroll_week_ref.current = null
                                    set__WEEKjumprequest(current => current + 1)
                                }}
                            >
                                Go to current week <span aria-hidden = "true">↓</span>
                            </button>
                            <button
                                type = "button"
                                title = {`Change to ${WEEK_ORDER_LABELS[next_week_order]}`}
                                onClick = {() => save__VIEW('week', week_width, next_week_order)}
                            >
                                {WEEK_ORDER_LABELS[week_order]} <span aria-hidden = "true">↓</span>
                            </button>
                        </div>
                    </div>
                    {week_order === 'futureless' && weeks.length === 0 && (
                        <p>No {normalized_query ? 'matching ' : ''}current or past weeks to show. Choose Ascending or Descending to include future weeks.</p>
                    )}
                    {weeks.map(([week, items]) =>
                    {
                        let week_date = null
                        if(start_date && week !== 'other')
                        {
                            week_date = new Date(start_date)
                            week_date.setUTCDate(week_date.getUTCDate() + ((week - 1) * 7))
                        }
                        const week_label = week === 'other' ? 'Other' : `Week ${String(week).padStart(2, '0')}`
                        const content_id = `${class_code}-${semester}-week-${week}-content`
                        const expansion_key = `${class_code}:${semester}:${week}:${normalized_query}`
                        const expanded = is__WEEKexpanded(week)

                        return (
                            <section key = {week} className = "class-week" ref = {week === current_week ? current_week_ref : null} tabIndex = {-1}>
                                <h3 className = "class-week-heading">
                                    <button
                                        type = "button"
                                        className = "class-week-toggle"
                                        aria-expanded = {expanded}
                                        aria-controls = {content_id}
                                        onClick = {(event) =>
                                        {
                                            set__ANIMATEDweek(expansion_key)
                                            set__WEEKexpansion(previous => ({ ...previous, [expansion_key]: !expanded }))
                                            scroll_week_ref.current = event.currentTarget.closest('.class-week')
                                            set__WEEKjumprequest(current => current + 1)
                                        }}
                                    >
                                        <span className = "class-week-toggle-cell" aria-hidden = "true">
                                            <span className = "class-week-toggle-icon" />
                                        </span>
                                        <span className = "class-week-label">
                                            <span>{week_label}{week_date ? ` (${format__DATE(week_date)})` : ''}</span>
                                            {week === current_week && <span className = "status-badge class-current-week-badge">YOU ARE HERE</span>}
                                        </span>
                                    </button>
                                </h3>
                                <div
                                    id = {content_id}
                                    className = "class-week-reveal"
                                    data-expanded = {expanded}
                                    data-animated = {animated_week === expansion_key}
                                    aria-hidden = {!expanded}
                                    inert = {!expanded}
                                >
                                    <div className = "class-week-content">
                                        <ul>
                                            {items.map(item => <Content__LINK
                                                key = {item.contentKey || item.slug}
                                                item = {item}
                                                href = {item.href ?? (item.slug ? `/class/${class_code}/${semester}/${item.slug}` : null)}
                                                show_badge_column = {false}
                                                show_number_column = {false}
                                                show_category_column
                                                trim_number
                                                stack_descriptions
                                            />)}
                                        </ul>
                                    </div>
                                </div>
                            </section>
                        )
                    })}
                </div>
            ) : (
                <Class__CATEGORYgrid cards = {category_cards} />
            )}
        </section>
    )
}
