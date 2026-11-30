import 'server-only'
import { prisma } from '@/lib/prisma'

function parse__SEMESTERdirectory(semester)
{
    const match = String(semester).match(/^([A-Z]+)(\d{4})$/i)

    if(!match) return null

    return {
        season: match[1],
        year  : Number(match[2]),
    }
}

export async function get__CLASSofferingContext(class_code, semester)
{
    const parsed = parse__SEMESTERdirectory(semester)
    if(!parsed) return null

    const normalized_class_code = String(class_code || '').trim().toUpperCase()
    const normalized_season = parsed.season.trim().toUpperCase()
    if(!normalized_class_code) return null

    const offerings = await prisma.classOffering.findMany({
        where: {
            class: { course_num: normalized_class_code },
            semester: { year: parsed.year },
        },
        include: {
            semester  : true,
            classLinks: { orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] },
            projects: {
                where: { published: true },
                include: {
                    rubricItems: true,
                    milestones : { orderBy: { date: 'asc' } },
                },
            },
        },
    })

    return offerings.find(offering =>
        String(offering.semester.season || '').trim().toUpperCase() === normalized_season
    ) || null
}
