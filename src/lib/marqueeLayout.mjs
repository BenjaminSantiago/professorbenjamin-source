const DEFAULT_SPEED = 144

export function marquee__LAYOUT(viewport_width, message_width, speed = DEFAULT_SPEED)
{
    const viewport = Math.max(0, Number(viewport_width) || 0)
    const message = Math.max(1, Number(message_width) || 1)
    const pixels_per_second = Math.max(1, Number(speed) || DEFAULT_SPEED)
    const repeats = Math.max(2, Math.ceil(viewport / message) + 1)
    const group_width = repeats * message

    return {
        repeats,
        duration: group_width / pixels_per_second,
    }
}
