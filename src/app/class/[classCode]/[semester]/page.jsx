import fs from 'fs/promises'
import { notFound, permanentRedirect } from 'next/navigation'
import matter from 'gray-matter'
import Breadcrumbs from '@/components/Breadcrumbs'
import Class__CONTENTbrowser from '@/components/ClassContentBrowser'
import { getClassContent } from '@/lib/getClassContent'
import { get__CLASSofferingContext } from '@/lib/getClassOfferingContext'
import { buildBreadcrumbs } from '@/lib/buildBreadcrumbs'
import { get__CONTENTpath } from '@/lib/contentPath'
import { class__SEMESTERpath } from '@/lib/classSemesterRoutes.mjs'

export default async function Class__SEMESTERpage({ params })
{
    const { classCode: class_code, semester: requested_semester } = await params
    const semester = requested_semester.toUpperCase()
    const metadata_path = get__CONTENTpath(class_code, semester, '_class.md')
    if(!metadata_path) notFound()

    const [semesters, metadata_raw] = await Promise.all([
        getClassContent(class_code),
        fs.readFile(metadata_path, 'utf-8').catch(() => null),
    ])
    if(!Object.hasOwn(semesters, semester) && !metadata_raw) notFound()
    if(semester !== requested_semester) permanentRedirect(class__SEMESTERpath(class_code, semester))

    const class_metadata = metadata_raw ? matter(metadata_raw).data || {} : {}
    const offering_context = await get__CLASSofferingContext(class_code, semester)
    const breadcrumbs = buildBreadcrumbs({
        base    : '/',
        segments: [semester, class_code],
        labels  : ['HOME', semester.replace(/([A-Z]+)(\d{4})/, '$1 $2'), class_code],
        linkMask: [true, false, false],
    })

    return (
        <main id = "home" className = "page-shell class-page">
            <Breadcrumbs items = {breadcrumbs} />
            <h1>{class_metadata.title || class_code}</h1>
            <section className = "class-semester">
                <Class__CONTENTbrowser
                    class_code = {class_code}
                    semester = {semester}
                    type_map = {semesters[semester] || {}}
                    class_meta = {class_metadata}
                    offering_context = {offering_context}
                />
            </section>
        </main>
    )
}
