import { compare__OFFERINGS } from '@/lib/classOfferingCore.mjs'

const offering__LABEL = offering => `(${offering.class.course_num}) ${offering.class.name} — ${offering.semester.season} ${offering.semester.year}`

export default function OfferingOptions({ offerings, label = offering__LABEL })
{
    const sorted = [...offerings].sort(compare__OFFERINGS)
    const option = offering => <option key = {offering.id} value = {offering.id}>{label(offering)}</option>
    const completed = sorted.filter(offering => offering.completed)
    return <>
        {sorted.filter(offering => !offering.completed).map(option)}
        {completed.length > 0 && <optgroup label = "Completed">{completed.map(option)}</optgroup>}
    </>
}
