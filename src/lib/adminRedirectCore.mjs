const ADMIN_DESTINATIONS = [
    '/teacher_mode',
    '/teacher/',
    '/attendance',
    '/grader',
    '/class_grade_viewer',
    '/updater',
    '/class/',
]

export function get__SAFEadminRedirect(value, origin)
{
    if(typeof value !== 'string' || !value.startsWith('/')) return '/teacher_mode'

    try
    {
        const target = new URL(value, origin)
        const permitted = target.origin === origin && ADMIN_DESTINATIONS.some(path =>
            target.pathname === path || (path.endsWith('/') && target.pathname.startsWith(path))
        )

        return permitted ? `${target.pathname}${target.search}${target.hash}` : '/teacher_mode'
    }
    catch
    {
        return '/teacher_mode'
    }
}
