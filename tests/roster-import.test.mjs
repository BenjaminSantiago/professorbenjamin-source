import test from 'node:test'
import assert from 'node:assert/strict'
import {
    import__ROSTERrows,
    match__ROSTERoffering,
    parse__ROSTERcsv,
    prepare__ROSTERrows,
    split__ROSTERname,
} from '../src/lib/rosterImportCore.mjs'

test('Purchase roster filename selects its matching class offering', () =>
{
    const offerings = [
        { id: 1, class: { course_num: 'DES3090' }, semester: { season: 'Fall', year: 2025 } },
        { id: 7, class: { course_num: 'DES3090' }, semester: { season: 'Fall ', year: 2026 } },
        { id: 8, class: { course_num: 'DES3090' }, semester: { season: 'Spring', year: 2026 } },
    ]

    assert.equal(
        match__ROSTERoffering(offerings, '202640_DES3090_42690.xlsx - 202640_DES3090_42690.xls.csv')?.id,
        7
    )
})

test('combined roster names parse last name first and discard a middle initial', () =>
{
    assert.deepEqual(
        split__ROSTERname('Santiago, Benjamin J.'),
        { first_name: 'Benjamin', last_name: 'Santiago' }
    )

    assert.deepEqual(parse__ROSTERcsv([
        'ID,Name,Pronouns,Home Phone,Cell Phone,Email,Degree/Major,Dual Degree,Level,Grade',
        'P00123456,"Doe, Jane Q.",she/her,555-0101,555-0201,jane@example.edu,Graphic Design,No,Junior,A',
        'P00987654,"Smith, Alex R",they/them,555-0102,555-0202,alex@example.edu,New Media,Yes,Senior,B',
    ].join('\n')), [
        { first_name: 'Jane', last_name: 'Doe', PNum: 'P00123456', email: 'jane@example.edu' },
        { first_name: 'Alex', last_name: 'Smith', PNum: 'P00987654', email: 'alex@example.edu' },
    ])
})

test('roster parser supports separate name columns and repairs unquoted combined names', () =>
{
    assert.deepEqual(parse__ROSTERcsv([
        'Last Name,First Name,Middle Initial,Student ID',
        'Doe,Jane,Q.,P00123456',
    ].join('\n')), [
        { first_name: 'Jane', last_name: 'Doe', PNum: 'P00123456', email: '' },
    ])

    assert.deepEqual(parse__ROSTERcsv([
        'Name,PNum',
        'Doe, Jane Q.,P00123456',
    ].join('\n')), [
        { first_name: 'Jane', last_name: 'Doe', PNum: 'P00123456', email: '' },
    ])
})

test('P-number normalization skips duplicate CSV rows before database work', () =>
{
    const prepared = prepare__ROSTERrows([
        { first_name: 'Jane', last_name: 'Doe', PNum: ' p00123456 ' },
        { first_name: 'Janey', last_name: 'Doe', PNum: 'P00123456' },
    ])

    assert.equal(prepared.invalid_rows.length, 0)
    assert.equal(prepared.rows.length, 1)
    assert.equal(prepared.duplicate_rows.length, 1)
    assert.equal(prepared.rows[0].PNum, 'P00123456')
    assert.equal(prepared.rows[0].first_name, 'Jane')
})

test('existing students are enrolled by P-number without changing stored names', async () =>
{
    const students = new Map([
        ['P00200000', { id: 20, first_name: 'Preferred Alex', last_name: 'Smith', PNum: 'P00200000', email: 'alex@example.edu' }],
        ['P00300000', { id: 30, first_name: 'Sam', last_name: 'Jones', PNum: 'P00300000', email: 'sam@example.edu' }],
    ])
    const enrollments = new Set(['30:7'])
    let next_id = 100

    const transaction = {
        student: {
            findUnique: async ({ where }) => students.get(where.PNum) || null,
            create: async ({ data }) =>
            {
                const student = { id: next_id++, ...data }
                students.set(student.PNum, student)
                return student
            },
        },
        join__STUDENTandOFFERING: {
            findUnique: async ({ where }) =>
            {
                const key = `${where.studentId_offeringId.studentId}:${where.studentId_offeringId.offeringId}`
                return enrollments.has(key) ? { id: key } : null
            },
            create: async ({ data }) =>
            {
                enrollments.add(`${data.studentId}:${data.offeringId}`)
                return data
            },
        },
    }

    const result = await import__ROSTERrows(transaction, [
        { first_name: 'New', last_name: 'Student', PNum: 'P00100000', email: 'new@example.edu' },
        { first_name: 'Alexander', last_name: 'Smith', PNum: 'P00200000', email: 'different@example.edu' },
        { first_name: 'Samuel', last_name: 'Jones', PNum: 'P00300000', email: 'other@example.edu' },
    ], 7)

    assert.deepEqual(result, {
        created                 : 1,
        existingStudentsEnrolled: 1,
        alreadyEnrolled         : 1,
        enrolled                : 2,
        reused                  : 2,
    })
    assert.equal(students.get('P00200000').first_name, 'Preferred Alex')
    assert.equal(students.get('P00200000').email, 'alex@example.edu')
    assert.equal(enrollments.has('20:7'), true)
})
