import { notFound } from 'next/navigation'
import Breadcrumbs from '@/components/Breadcrumbs'
import FontPlayground from '@/components/communal-fonts/FontPlayground'
import { get__COMMUNALfont } from '@/data/communalFonts'

export default async function CommunalFont__PAGE({ params })
{
    const { slug } = await params
    const font = get__COMMUNALfont(slug)
    if(!font) notFound()

    return (
        <main className = "communal-fonts-page communal-specimen-page">
            <Breadcrumbs items = {[
                { label: 'HOME', href: '/' },
                { label: 'COMMUNAL FONTS', href: '/communal_fonts' },
                { label: font.name },
            ]} />
            <header className = "communal-fonts-header">
                <h1>{font.name}</h1>
                <p>{font.context}</p>
                <p>{font.description}</p>
                <a className = "communal-download-link" href = {font.file} download>Download font</a>
            </header>
            <FontPlayground font = {font} />
            <section className = "communal-character-card">
                <h2>Available characters</h2>
                <p className = {font.uppercaseOnly ? 'communal-font-uppercase' : undefined} style = {{ fontFamily: `'${font.family}'` }}>{font.characters}</p>
            </section>
        </main>
    )
}
