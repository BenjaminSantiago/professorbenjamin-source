'use client'

import { useEffect, useState } from 'react'

const TITLE_LAYOUTS = [
  {
    name: 'full',
    lines: [['PROFESSORBENJAMIN.BIZ']],
  },
  {
    name: 'split',
    lines: [['PROFESSOR'], ['BENJAMIN.BIZ']],
  },
  {
    name: 'compact',
    lines: [['PROF'], ['ESS', 'OR'], ['BEN', 'JAM'], ['IN', '.BIZ']],
  },
]

function Title__LAYOUT({ name, lines, color_tick })
{
  let letter_index = 0

  return (
    <span className = {`home-rekt-layout home-rekt-layout--${name}`}>
      {lines.map((chunks, line_index) => (
        <span className = "home-rekt-line" key = {`${name}-${line_index}`}>
          {chunks.map((chunk, chunk_index) => (
            <span className = "home-rekt-chunk" key = {`${name}-${line_index}-${chunk_index}`}>
              {[...chunk].map((character, character_index) =>
              {
                const current_index = letter_index++

                return (
                  <span
                    className = {`home-rekt-letter home-rekt-color-${(current_index + color_tick) % 3}`}
                    key = {`${name}-${line_index}-${chunk_index}-${character_index}`}
                    style = {{
                      '--rekt-axis-delay': `${current_index * -110}ms`,
                    }}
                  >
                    {character}
                  </span>
                )
              })}
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

export default function HomeRektStaktTitle()
{
  const [narrow_color_cycle, set__NARROWcolorCycle] = useState(false)
  const [color_tick, set__COLORtick] = useState(0)

  useEffect(() =>
  {
    const narrow_query = window.matchMedia('(max-width: 640px)')
    const reduced_motion_query = window.matchMedia('(prefers-reduced-motion: reduce)')

    function update__COLORcycle()
    {
      set__NARROWcolorCycle(narrow_query.matches && !reduced_motion_query.matches)
    }

    update__COLORcycle()
    narrow_query.addEventListener('change', update__COLORcycle)
    reduced_motion_query.addEventListener('change', update__COLORcycle)

    return () =>
    {
      narrow_query.removeEventListener('change', update__COLORcycle)
      reduced_motion_query.removeEventListener('change', update__COLORcycle)
    }
  }, [])

  useEffect(() =>
  {
    if(!narrow_color_cycle) return undefined

    const timer = window.setInterval(
      () => set__COLORtick(current => current + 1),
      200
    )

    return () => window.clearInterval(timer)
  }, [narrow_color_cycle])

  return (
    <span className = "home-rekt-title" aria-hidden = "true">
      {TITLE_LAYOUTS.map(layout => (
        <Title__LAYOUT key = {layout.name} {...layout} color_tick = {color_tick} />
      ))}
    </span>
  )
}
