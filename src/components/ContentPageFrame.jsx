import TableOfContents from '@/components/TableOfContents'
import ScrollProgressBar from '@/components/ScrollProgressBar'
import Content__PAGEheader from '@/components/ContentPageHeader'
import CodeExamples from '@/components/CodeExamples'
import ThemeEmbeds from '@/components/ThemeEmbeds'
import MediaBlocks from '@/components/MediaBlocks'
import DungeonResponsePanel from '@/components/DungeonResponsePanel'
import DungeonAccessPanel from '@/components/DungeonAccessPanel'

export default function Content__PAGEframe({
    title,
    tocTitle,
    html,
    breadcrumbs = [],
    showTOC = true,
    dungeonGate = null,
    dungeonAccess = null,
    pdfHref = null,
})
{
    return (
        <div className = "content-page-frame">
            <ScrollProgressBar />
            <Content__PAGEheader title = {title} breadcrumbs = {breadcrumbs} pdfHref = {pdfHref} />

            <div className = "content-page-layout">
                {showTOC && (
                    <aside id = "page-toc" className = "content-page-toc">
                        <TableOfContents title = {tocTitle || title} />
                    </aside>
                )}

                <main id = "content" className = "content-page-main">
                    <ThemeEmbeds />
                    <CodeExamples html = {html} />
                    <MediaBlocks key = {html} html = {html} />
                    {dungeonAccess && <DungeonAccessPanel {...dungeonAccess} />}
                    {dungeonGate && <DungeonResponsePanel {...dungeonGate} />}
                </main>
            </div>
        </div>
    )
}
