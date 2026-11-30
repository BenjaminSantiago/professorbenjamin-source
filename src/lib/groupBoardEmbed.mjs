// Only this app-owned document can use the authenticated board iframe bridge.
export const GROUP_BOARD_VIEW = /^\/api\/group-board\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,64}\/view\.html$/
export const GROUP_BOARD_READ = /^\/api\/group-board\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,64}(?:\/view\.html)?$/

export function is__GROUPboardView(source)
{
    return typeof source === 'string' && GROUP_BOARD_VIEW.test(source)
}

export function is__PUBLICgroupBoardRequest(method, path)
{
    return (method === 'GET' || method === 'HEAD') && GROUP_BOARD_READ.test(path)
}
