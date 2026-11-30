import { Input__ERROR, integer__ID } from './apiValidationCore.mjs'

const RELATIONS = {
    offeringId: ['classOffering', []],
    projectId: ['project', ['offering']],
    exerciseId: ['exercise', ['offering']],
    meetingId: ['attendanceMeeting', ['offering']],
    enrollmentId: ['join__STUDENTandOFFERING', ['offering']],
    rubricItemId: ['rubricItem', ['project', 'offering']],
    projectGradeId: ['projectGrade', ['project', 'offering']],
    projectModifierId: ['projectModifier', ['project', 'offering']],
    exerciseModifierId: ['exerciseModifier', ['exercise', 'offering']],
    classModifierId: ['classModifier', ['enrollment', 'offering']],
}

export async function assert__OFFERINGeditable(database, reference)
{
    const entry = Object.entries(reference)[0]
    const relation = entry && RELATIONS[entry[0]]
    if(!relation) throw new Input__ERROR('Class offering is required.')
    const [model, path] = relation
    const id = integer__ID(entry[1], 'Class record')
    let select = { completed: true }
    for(const field of [...path].reverse()) select = { [field]: { select } }
    let offering = await database[model].findUnique({ where: { id }, select })
    for(const field of path) offering = offering?.[field]
    if(!offering) throw new Input__ERROR('Class record not found.', 404)
    if(offering.completed) throw new Input__ERROR('This class offering is complete. Uncheck Complete in Classes before editing.', 409)
}
