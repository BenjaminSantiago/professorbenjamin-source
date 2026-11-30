// Call inside a transaction so a failure cannot leave an offering half-deleted.
export async function remove__OFFERING(transaction, offeringId)
{
    const project = { project: { offeringId } }
    const exercise = { exercise: { offeringId } }
    await transaction.projectGrade.deleteMany({ where: project })
    await transaction.projectModifier.deleteMany({ where: project })
    await transaction.gradeModifier.deleteMany({ where: project })
    await transaction.studentProject.deleteMany({ where: project })
    await transaction.projectMilestone.deleteMany({ where: project })
    await transaction.rubricItem.deleteMany({ where: project })
    await transaction.project.deleteMany({ where: { offeringId } })
    await transaction.exerciseGrade.deleteMany({ where: exercise })
    await transaction.exerciseModifier.deleteMany({ where: exercise })
    await transaction.studentExercise.deleteMany({ where: exercise })
    await transaction.exercise.deleteMany({ where: { offeringId } })
    await transaction.attendanceRecord.deleteMany({ where: { meeting: { offeringId } } })
    await transaction.attendanceMeeting.deleteMany({ where: { offeringId } })
    await transaction.classModifier.deleteMany({ where: { enrollment: { offeringId } } })
    await transaction.join__STUDENTandOFFERING.deleteMany({ where: { offeringId } })
    await transaction.participationGrade.deleteMany({ where: { offeringId } })
    await transaction.gradingWeight.deleteMany({ where: { offeringId } })
    await transaction.classLink.deleteMany({ where: { offeringId } })
    // Dungeon campaigns and their dependent records already cascade on delete.
    return transaction.classOffering.delete({ where: { id: offeringId } })
}
