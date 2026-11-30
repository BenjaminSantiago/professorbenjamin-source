'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import HomeRektStaktTitle from '@/components/HomeRektStaktTitle'
import { class__SEMESTERpath } from '@/lib/classSemesterRoutes.mjs'

function academic__YEAR(offering)
{
    const first_year = offering.season === 'FALL'
        ? offering.year
        : offering.year - 1

    return `${first_year}/${first_year + 1}`
}

function semester__LABEL(offering)
{
    return `${offering.season} ${offering.year}`
}

function academicYear__LABEL(year)
{
    return year.replace('/', '+')
}

function semester__RANK(label)
{
    const [season, year] = label.split(' ')
    return Number(year) * 10 + (season === 'FALL' ? 2 : 1)
}

export default function Home__CLIENT({ offerings, generalEntries })
{
    const academic_years = useMemo(() => Array.from(
        new Set(offerings.map(academic__YEAR))
    ).sort().reverse(), [offerings])
    const [selected_year, set__SELECTEDyear] = useState(academic_years[0] || '')
    const semesters = useMemo(() => Array.from(new Set(
        offerings
            .filter(offering => academic__YEAR(offering) === selected_year)
            .map(semester__LABEL)
    )).sort((left, right) => semester__RANK(right) - semester__RANK(left)), [offerings, selected_year])
    const [selected_semester_by_year, set__SELECTEDsemesterByYear] = useState({})
    const [has_scrolled, set__HASscrolled] = useState(false)
    const selected_semester = selected_semester_by_year[selected_year] || semesters[0] || ''
    const selected_classes = offerings.filter(offering =>
        academic__YEAR(offering) === selected_year &&
        semester__LABEL(offering) === selected_semester
    )

    useEffect(() =>
    {
        let frame = null

        function sync__SCROLLstate()
        {
            frame = null
            set__HASscrolled(window.scrollY > 1)
        }

        function request__SCROLLsync()
        {
            if(frame === null) frame = window.requestAnimationFrame(sync__SCROLLstate)
        }

        sync__SCROLLstate()
        window.addEventListener('scroll', request__SCROLLsync, { passive: true })
        return () =>
        {
            window.removeEventListener('scroll', request__SCROLLsync)
            if(frame !== null) window.cancelAnimationFrame(frame)
        }
    }, [])

    function select__YEAR(year)
    {
        set__SELECTEDyear(year)
    }

    function select__SEMESTER(semester)
    {
        set__SELECTEDsemesterByYear(current => ({
            ...current,
            [selected_year]: semester,
        }))
    }

    return (
        <main id = "home" className = "home-page">
            <h1 className = {`home-title${has_scrolled ? ' home-title-scrolled' : ''}`} aria-label = "professorbenjamin.biz">
                <HomeRektStaktTitle />
            </h1>

            <div className = "home-layout">
                <section className = "home-classes home-info-card home-classes-card">
                    <h2>Classes</h2>

                    <aside className = "home-selector-panel" aria-label = "Select a class">
                        <section className = "selector-band">
                            <h2>Academic Year</h2>
                            <div className = "selector-grid">
                                {academic_years.map(year => (
                                    <button
                                        type = "button"
                                        key = {year}
                                        className = {year === selected_year ? 'selected' : ''}
                                        aria-pressed = {year === selected_year}
                                        onClick = {() => select__YEAR(year)}
                                    >
                                        {academicYear__LABEL(year)}
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className = "selector-band">
                            <h2>Semester</h2>
                            <div className = "selector-grid">
                                {semesters.map(semester => (
                                    <button
                                        type = "button"
                                        key = {semester}
                                        className = {semester === selected_semester ? 'selected' : ''}
                                        aria-pressed = {semester === selected_semester}
                                        onClick = {() => select__SEMESTER(semester)}
                                    >
                                        {semester}
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className = "selector-band">
                            <h2>Offerings</h2>
                            <div className = "class-selector-list">
                                {selected_classes.map(offering => (
                                    <Link key = {`${offering.code}-${offering.semester}`} href = {class__SEMESTERpath(offering.code, offering.semester)}>
                                        <h3>({offering.code}) {offering.title}</h3>
                                        <span>{offering.days}, {offering.time}, {offering.room}</span>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    </aside>
                </section>

                <div className = "home-main-content">
                    {generalEntries.length > 0 && (
                        <section className = "home-info-card">
                            <h2>General</h2>
                            <ul className = "home-info-rows home-general-rows">
                                {generalEntries.map(entry => (
                                    <li key = {entry.slug}>
                                        <Link href = {`/general/${entry.slug}`}>{entry.title}</Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <section className = "home-info-card">
                        <h2>Tools</h2>
                        <ul className = "home-info-rows home-tool-rows">
                            <li><Link href = "/letters_together">Letters Together</Link><span>collaborative letter forms</span></li>
                            <li><Link href = "/hot_potato">Hot Potato</Link><span>collaborative HTML/CSS rooms</span></li>
                            <li><Link href = "/typer">Typer</Link><span>ASCII type playground</span></li>
                            <li><Link href = "/riso">Riso</Link><span>risograph contact sheets and color separations</span></li>
                            <li><Link href = "/communal_fonts">Communal Fonts</Link><span>class-built type specimens and variable font playgrounds</span></li>
                        </ul>
                    </section>

                    <section className = "home-info-card">
                        <h2>SUNY Purchase Links</h2>
                        <ul className = "home-info-rows">
                            <li><a href = "https://www.purchase.edu/offices/parking-and-transportation/white-plains-loop-schedule/">White Plains Loop Schedule ↗</a></li>
                            <li><a href = "https://www.purchase.edu/offices/parking-and-transportation/buses/campus-shuttles/loop-schedule/portchester-loop/">Port Chester Loop Schedule ↗</a></li>
                            <li><a href = "https://www.purchase.edu/offices/registrar/academic-calendar/2026-27/">Current Academic Calendar ↗</a></li>
                            <li><a href = "https://www.instagram.com/purchasegraphicdesign/">@purchasegraphicdesign ↗</a></li>
                        </ul>
                    </section>

                    <section className = "home-info-card">
                        <h2>Contacting me</h2>
                        <p className = "home-info-copy">If you need to contact me outside of class, please do not hesitate to reach out. If I do not reply within 48 hours—or sooner for an urgent issue—please follow up.</p>
                        <ul className = "home-info-rows home-contact-rows">
                            <li>
                                <span className = "home-contact-label">School email</span>
                                <a href = "mailto:benjamin.santiago@purchase.edu">benjamin.santiago@purchase.edu</a>
                            </li>
                            <li>
                                <span className = "home-contact-label">Personal email</span>
                                <a href = "mailto:santiago.benjamin@gmail.com">santiago.benjamin@gmail.com</a>
                            </li>
                            <li>
                                <span className = "home-contact-label">Call or text</span>
                                <a href = "tel:+15165921375">(516) 592-1375</a>
                            </li>
                        </ul>
                    </section>
                </div>
            </div>
        </main>
    )
}
