import { parse__ROSTERcsv } from './rosterImportCore.mjs'

const MAX_FILE_BYTES = 5 * 1024 * 1024

export async function read__ROSTERfile(file)
{
    if(file.size > MAX_FILE_BYTES) throw new Error('Choose a roster file smaller than 5 MB.')
    const extension = file.name.split('.').pop().toLowerCase()
    if(!['csv', 'xls', 'xlsx'].includes(extension))
    {
        throw new Error('Choose a CSV, XLS, or XLSX roster file.')
    }

    if(extension === 'csv')
    {
        return [{ name: file.name, rows: parse__ROSTERcsv(await file.text()) }]
    }

    // Load Excel support only when an Excel file is selected.
    const { read, utils } = await import('xlsx')
    const workbook = read(await file.arrayBuffer(), { type: 'array', cellHTML: false })
    return workbook.SheetNames.map(name => ({
        name,
        rows: parse__ROSTERcsv(utils.sheet_to_csv(workbook.Sheets[name], { blankrows: false })),
    }))
}
