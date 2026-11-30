import { Input__ERROR } from './apiValidationCore.mjs'

export function dungeon__PLAYaccess(campaign, session)
{
    if(!campaign) return { allowed: false, reason: 'This dungeon is not available.' }
    if(session?.role === 'admin') return { allowed: true, reason: null }
    if(session?.role !== 'student') return { allowed: false, reason: 'Sign in with your P-number to play.' }
    if(!campaign.published) return { allowed: false, reason: 'This dungeon is not available.' }
    if(!campaign.offering.enrollments.some(item => item.studentId === session.student_id))
        return { allowed: false, reason: 'You are not enrolled in this class.' }
    if(!campaign.freePlayEnabled)
        return { allowed: false, reason: 'Your teacher has not activated tracked runs for this dungeon.' }
    if(campaign.classSessionActive && !campaign.breakMode)
        return { allowed: false, reason: 'Free play is paused during class. Your teacher can enable break mode.' }
    return { allowed: true, reason: null }
}

export function dungeon__RUNresult(body)
{
    const outcome = body.outcome || 'finished'
    if(!['escaped', 'defeated', 'abandoned', 'finished'].includes(outcome)) throw new Input__ERROR('Invalid run outcome.')
    const stats = {}
    for(const [key, maximum] of [['turns', 100000], ['kills', 10000], ['relics', 1000]])
    {
        const value = body.stats?.[key] ?? 0
        if(!Number.isSafeInteger(value) || value < 0 || value > maximum) throw new Input__ERROR(`Invalid run ${key}.`)
        stats[key] = value
    }
    return { outcome, stats, review: 'pending', scoreSource: 'student-reported' }
}
