import test from 'node:test'
import assert from 'node:assert/strict'
import XLSX from 'xlsx'
import { read__ROSTERfile } from '../src/lib/rosterFile.mjs'

const matrix = [
    ['ID', 'Name', 'Email'],
    ['P00123456', 'Doe, Jane Q.', 'jane@example.edu'],
    ['P00987654', 'Smith, Alex R', 'alex@example.edu'],
]
const expected = [
    { first_name: 'Jane', last_name: 'Doe', PNum: 'P00123456', email: 'jane@example.edu' },
    { first_name: 'Alex', last_name: 'Smith', PNum: 'P00987654', email: 'alex@example.edu' },
]

for(const bookType of ['xls', 'xlsx'])
{
    test(`${bookType.toUpperCase()} imports the same school roster columns as CSV`, async () =>
    {
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(matrix), 'Roster')
        const bytes = XLSX.write(workbook, { bookType, type: 'buffer' })
        const sheets = await read__ROSTERfile(new File([bytes], `roster.${bookType}`))
        assert.deepEqual(sheets, [{ name: 'Roster', rows: expected }])
    })
}

test('CSV and multiple Excel sheets retain independent previews', async () =>
{
    const csv = XLSX.utils.sheet_to_csv(XLSX.utils.aoa_to_sheet(matrix))
    assert.deepEqual((await read__ROSTERfile(new File([csv], 'roster.csv')))[0].rows, expected)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([]), 'Blank')
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(matrix), 'Class A')
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(matrix.slice(0, 2)), 'Class B')
    const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })
    const sheets = await read__ROSTERfile(new File([bytes], 'roster.xlsx'))
    assert.deepEqual(sheets.map(sheet => sheet.rows.length), [0, 2, 1])
    assert.deepEqual(sheets[1].rows, expected)
})

test('rejects oversized and unsupported uploads before reading them', async () =>
{
    await assert.rejects(read__ROSTERfile({ name: 'huge.xls', size: 6 * 1024 * 1024 }), /smaller than 5 MB/)
    await assert.rejects(read__ROSTERfile({ name: 'roster.pdf', size: 20 }), /CSV, XLS, or XLSX/)
})
