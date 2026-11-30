import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { getClassContent } from '@/lib/getClassContent'
import { get__CONTENTpath } from '@/lib/contentPath'
import { class__SEMESTERpath, select__CLASSsemester } from '@/lib/classSemesterRoutes.mjs'

export default async function Class__PAGE({ params, searchParams })
{
    const [{ classCode: class_code }, query] = await Promise.all([params, searchParams])
    if(!get__CONTENTpath(class_code)) notFound()
    const semesters = await getClassContent(class_code)
    const requested_semester = String(query?.semester || '').toUpperCase()
    const semester = select__CLASSsemester(Object.keys(semesters), requested_semester)
    if(!semester) notFound()

    const destination = class__SEMESTERpath(class_code, semester)
    if(semester === requested_semester) permanentRedirect(destination)

    // The latest offering can change, so class-only and fallback URLs are temporary.
    redirect(destination)
}
