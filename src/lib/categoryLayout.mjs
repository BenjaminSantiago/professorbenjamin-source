export const MAX_CATEGORY_COLUMNS = 4
export const MIN_CATEGORY_COLUMN_WIDTH = 260
export const CATEGORY_COLUMN_GAP = 24
export const CATEGORY_CARD_GAP = 24

export function category__ROWspan(content_height)
{
    const safe_height = Math.max(0, Number(content_height) || 0)
    return Math.max(1, Math.ceil(safe_height + CATEGORY_CARD_GAP))
}

export function category__COLUMNcount(width)
{
    const fitting_columns = Math.floor(
        (width + CATEGORY_COLUMN_GAP) /
        (MIN_CATEGORY_COLUMN_WIDTH + CATEGORY_COLUMN_GAP)
    )

    return Math.max(1, Math.min(MAX_CATEGORY_COLUMNS, fitting_columns))
}

export function category__LONGthreshold(item_counts)
{
    if(item_counts.length < 2) return Number.POSITIVE_INFINITY

    const sorted_counts = item_counts.slice().sort((left, right) => left - right)
    const shorter_half = sorted_counts.slice(0, Math.ceil(sorted_counts.length / 2))
    const typical_count = Math.max(...shorter_half)

    return Math.max(6, Math.ceil(typical_count * 1.75))
}

export function split__CATEGORYitems(items)
{
    const first_column_count = Math.ceil(items.length / 2)
    return [
        items.slice(0, first_column_count),
        items.slice(first_column_count),
    ]
}
