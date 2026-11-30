import {
    email__VALUE,
    Input__ERROR,
    pnumber__VALUE,
    required__STRING,
} from './apiValidationCore.mjs'

const EMPTY__ROSTERrow = {
    first_name: '',
    last_name : '',
    PNum      : '',
    email     : '',
}

function header__KEY(value)
{
    return String(value || '')
        .replace(/^\uFEFF/, '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
}

function field__FORheader(value)
{
    const key = header__KEY(value)

    if(/(^|_)first(_|$)/.test(key) && /name/.test(key)) return 'first_name'
    if(/(^|_)last(_|$)/.test(key) && /name/.test(key)) return 'last_name'
    if(['first', 'firstname', 'first_name'].includes(key)) return 'first_name'
    if(['last', 'lastname', 'last_name'].includes(key)) return 'last_name'
    if(key.includes('email') || key === 'e_mail') return 'email'

    if(
        ['id', 'pnum', 'pnumber', 'p_number', 'pid', 'student_id', 'studentid', 'banner_id'].includes(key) ||
        /^p00(?:_|$)/.test(key) ||
        /(?:^|_)p_?(?:num|number)(?:_|$)/.test(key)
    ) return 'PNum'

    if(
        ['name', 'student', 'student_name', 'studentname', 'full_name', 'fullname'].includes(key) ||
        (key.includes('name') && (key.includes('student') || key.includes('full')))
    ) return 'full_name'

    return null
}

function parse__CSVmatrix(text)
{
    const rows = []
    let row = []
    let cell = ''
    let quoted = false

    for(let index = 0; index < text.length; index += 1)
    {
        const character = text[index]
        const next = text[index + 1]

        if(character === '"' && quoted && next === '"')
        {
            cell += '"'
            index += 1
        }else if(character === '"')
        {
            quoted = !quoted
        }else if(character === ',' && !quoted)
        {
            row.push(cell)
            cell = ''
        }else if((character === '\n' || character === '\r') && !quoted)
        {
            if(character === '\r' && next === '\n') index += 1
            row.push(cell)
            if(row.some(value => value.trim())) rows.push(row)
            row = []
            cell = ''
        }else
        {
            cell += character
        }
    }

    row.push(cell)
    if(row.some(value => value.trim())) rows.push(row)
    return rows
}

export function split__ROSTERname(value)
{
    const text = String(value || '').trim()
    if(!text) return { first_name: '', last_name: '' }

    const comma_parts = text.split(',').map(part => part.trim()).filter(Boolean)
    let last_name = ''
    let given_name = ''

    if(comma_parts.length > 1)
    {
        last_name = comma_parts.shift()
        given_name = comma_parts.join(' ')
    }else
    {
        const parts = text.split(/\s+/)
        last_name = parts.pop() || ''
        given_name = parts.join(' ')
    }

    const given_parts = given_name.split(/\s+/).filter(Boolean)
    if(given_parts.length > 1 && /^[A-Za-z]\.?$/.test(given_parts.at(-1))) given_parts.pop()

    return {
        first_name: given_parts.join(' '),
        last_name,
    }
}

function align__UNQUOTEDname(values, header_count, full_name_index)
{
    const overflow = values.length - header_count
    if(overflow < 1 || full_name_index < 0) return values

    return [
        ...values.slice(0, full_name_index),
        values.slice(full_name_index, full_name_index + overflow + 1).join(', '),
        ...values.slice(full_name_index + overflow + 1),
    ]
}

export function parse__ROSTERcsv(text)
{
    const matrix = parse__CSVmatrix(String(text || ''))
    if(matrix.length < 2) return []

    const headers = matrix[0]
    const fields = headers.map(field__FORheader)
    const full_name_index = fields.indexOf('full_name')

    return matrix.slice(1).map(source_values =>
    {
        const values = align__UNQUOTEDname(source_values, headers.length, full_name_index)
        const parsed = { ...EMPTY__ROSTERrow }
        let full_name = ''

        fields.forEach((field, index) =>
        {
            const value = String(values[index] || '').trim()
            if(field === 'full_name') full_name = value
            else if(field) parsed[field] = value
        })

        if(full_name && (!parsed.first_name || !parsed.last_name))
        {
            const name = split__ROSTERname(full_name)
            if(!parsed.first_name) parsed.first_name = name.first_name
            if(!parsed.last_name) parsed.last_name = name.last_name
        }

        return parsed
    })
}

const TERM__SEASONS = {
    10: 'winter',
    20: 'spring',
    30: 'summer',
    40: 'fall',
}

export function match__ROSTERoffering(offerings, filename)
{
    const match = String(filename || '').match(/(?:^|[^0-9])(\d{4})(10|20|30|40)_([A-Z]+\d+)/i)
    if(!match) return null

    const [, year, term_code, course_number] = match
    const season = TERM__SEASONS[term_code]

    return offerings.find(offering =>
        Number(offering.semester?.year) === Number(year) &&
        String(offering.semester?.season || '').trim().toLowerCase() === season &&
        String(offering.class?.course_num || '').trim().toUpperCase() === course_number.toUpperCase()
    ) || null
}

export function normalize__ROSTERrow(row, index)
{
    const errors = []
    let first_name = ''
    let last_name = ''
    let PNum = ''
    let email = ''

    try
    {
        if(!row || typeof row !== 'object' || Array.isArray(row))
        {
            throw new Input__ERROR('Row must be an object.')
        }

        first_name = required__STRING(row.first_name || row.firstName, 'First name', 100)
        last_name = required__STRING(row.last_name || row.lastName, 'Last name', 100)
        PNum = pnumber__VALUE(String(row.PNum || row.pnum || row.p_number || '').replace(/\s+/g, ''))
        email = email__VALUE(row.email || `${PNum.toLowerCase()}@pnum.local`)
    }
    catch(error)
    {
        errors.push(error instanceof Input__ERROR ? error.message : 'Invalid row')
    }

    return { index, first_name, last_name, PNum, email, errors }
}

export function prepare__ROSTERrows(source_rows)
{
    const normalized_rows = source_rows.map(normalize__ROSTERrow)
    const invalid_rows = normalized_rows.filter(row => row.errors.length)
    const rows = []
    const duplicate_rows = []
    const seen_pnums = new Set()

    for(const row of normalized_rows.filter(row => !row.errors.length))
    {
        if(seen_pnums.has(row.PNum)) duplicate_rows.push(row)
        else
        {
            seen_pnums.add(row.PNum)
            rows.push(row)
        }
    }

    return { rows, invalid_rows, duplicate_rows }
}

export async function import__ROSTERrows(transaction, rows, offering_id)
{
    let created = 0
    let existing_students_enrolled = 0
    let already_enrolled = 0

    for(const row of rows)
    {
        let student = await transaction.student.findUnique({
            where: { PNum: row.PNum },
        })
        const student_already_existed = Boolean(student)

        if(!student)
        {
            student = await transaction.student.create({
                data: {
                    first_name: row.first_name,
                    last_name : row.last_name,
                    PNum      : row.PNum,
                    email     : row.email,
                },
            })
            created += 1
        }

        const existing_enrollment = await transaction.join__STUDENTandOFFERING.findUnique({
            where: {
                studentId_offeringId: {
                    studentId : student.id,
                    offeringId: offering_id,
                },
            },
        })

        if(existing_enrollment)
        {
            already_enrolled += 1
        }else
        {
            await transaction.join__STUDENTandOFFERING.create({
                data: { studentId: student.id, offeringId: offering_id },
            })
            if(student_already_existed) existing_students_enrolled += 1
        }
    }

    return {
        created,
        existingStudentsEnrolled: existing_students_enrolled,
        alreadyEnrolled          : already_enrolled,
        enrolled                 : created + existing_students_enrolled,
        reused                   : existing_students_enrolled + already_enrolled,
    }
}
