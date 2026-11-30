'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
    MAX_CATEGORY_COLUMNS,
    category__COLUMNcount,
    category__LONGthreshold,
    category__ROWspan,
} from '@/lib/categoryLayout.mjs'

export default function Class__CATEGORYgrid({ cards })
{
    const container_ref = useRef(null)
    const [column_count, set__COLUMNcount] = useState(MAX_CATEGORY_COLUMNS)

    useEffect(() =>
    {
        const container = container_ref.current
        if(!container) return undefined

        function update__COLUMNcount()
        {
            set__COLUMNcount(category__COLUMNcount(container.getBoundingClientRect().width))
        }

        update__COLUMNcount()

        if(typeof ResizeObserver === 'undefined')
        {
            window.addEventListener('resize', update__COLUMNcount)
            return () => window.removeEventListener('resize', update__COLUMNcount)
        }

        const observer = new ResizeObserver(update__COLUMNcount)
        observer.observe(container)
        return () => observer.disconnect()
    }, [])

    const category_counts = cards
        .filter(card => card.kind === 'category')
        .map(card => card.item_count)
    const long_threshold = category__LONGthreshold(category_counts)

    useLayoutEffect(() =>
    {
        const container = container_ref.current
        if(!container) return undefined

        function update__ROWspans()
        {
            for(const item of container.querySelectorAll('.class-category-grid-item'))
            {
                const card = item.firstElementChild
                if(!card) continue

                item.style.setProperty(
                    '--category-row-span',
                    category__ROWspan(card.getBoundingClientRect().height)
                )
            }

            container.classList.add('class-category-view-masonry')
        }

        update__ROWspans()
        const observer = new ResizeObserver(update__ROWspans)

        for(const item of container.querySelectorAll('.class-category-grid-item'))
        {
            if(item.firstElementChild) observer.observe(item.firstElementChild)
        }

        return () =>
        {
            observer.disconnect()
            container.classList.remove('class-category-view-masonry')

            for(const item of container.querySelectorAll('.class-category-grid-item'))
            {
                item.style.removeProperty('--category-row-span')
            }
        }
    }, [cards, column_count])

    return (
        <div
            className = "class-category-view"
            ref = {container_ref}
            style = {{ '--category-column-count': column_count }}
        >
            {cards.map(card =>
            {
                const is_wide = column_count > 1 &&
                    card.kind === 'category' &&
                    card.item_count >= long_threshold

                return (
                    <div
                        className = {`class-category-grid-item${is_wide ? ' class-category-grid-item-wide' : ''}`}
                        key = {card.key}
                    >
                        {is_wide ? card.wide_content : card.content}
                    </div>
                )
            })}
        </div>
    )
}
