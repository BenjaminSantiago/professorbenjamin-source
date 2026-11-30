import Link from 'next/link'
import Breadcrumbs from '@/components/Breadcrumbs'
import AnimatedFontPreview from '@/components/communal-fonts/AnimatedFontPreview'
import { COMMUNAL_FONTS } from '@/data/communalFonts'

export default function CommunalFonts__PAGE()
{
    return (
        <main className = "communal-fonts-page">
            <Breadcrumbs items = {[{ label: 'HOME', href: '/' }, { label: 'COMMUNAL FONTS' }]} />
            <header className = "communal-fonts-header">
                <h1>Communal Fonts</h1>
                <p>Typefaces made with Purchase College classes, workshops, demonstrations, and the professorbenjamin.biz display system. Hover or focus a preview to set it in motion; open a specimen to type with the font and control its real variable axes.</p>
            </header>
            <div className = "communal-font-list">
                {COMMUNAL_FONTS.map(font => <article className = "communal-font-card" key = {font.slug}>
                    <header><h2><Link href = {`/communal_fonts/${font.slug}`}>{font.name}</Link></h2><p>{font.context}</p></header>
                    <Link href = {`/communal_fonts/${font.slug}`} className = "communal-preview-link" aria-label = {`Open ${font.name} specimen`}><AnimatedFontPreview font = {font} /></Link>
                    <p className = "communal-font-description">{font.description}</p>
                    <footer>
                        <span>{font.glyphCount} mapped characters</span>
                        <span>{font.axes.length > 0 ? `${font.axes.length} variable ${font.axes.length === 1 ? 'axis' : 'axes'}` : 'Static font'}</span>
                        <a href = {font.file} download>Download font</a>
                    </footer>
                </article>)}
            </div>
        </main>
    )
}
