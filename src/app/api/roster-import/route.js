import { assert__OFFERINGeditable } from '@/lib/offeringCompletion.mjs'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { admin__APIguard } from '@/lib/authServer'
import {
    Input__ERROR,
    input__RESPONSE,
    integer__ID,
    read__JSON,
} from '@/lib/apiValidation'
import {
    import__ROSTERrows,
    prepare__ROSTERrows,
} from '@/lib/rosterImportCore.mjs'

export async function POST(request)
{
    const unauthorized = await admin__APIguard()
    if(unauthorized) return unauthorized

    try
    {
        const body = await read__JSON(request)
        await assert__OFFERINGeditable(prisma, { offeringId: body.offeringId })
        const offering_id = integer__ID(body.offeringId, 'Class offering')
        if(!Array.isArray(body.rows)) throw new Input__ERROR('Rows must be a list.')
        const source_rows = body.rows

        if(source_rows.length === 0 || source_rows.length > 500)
        {
            throw new Input__ERROR('Roster must contain between 1 and 500 rows.')
        }

        const offering = await prisma.classOffering.findUnique({
            where: { id: offering_id },
            select: { id: true },
        })

        if(!offering) throw new Input__ERROR('Class offering not found.', 404)

        const {
            rows,
            invalid_rows,
            duplicate_rows,
        } = prepare__ROSTERrows(source_rows)

        if(invalid_rows.length)
        {
            return NextResponse.json({
                error: 'Roster contains invalid rows',
                rows : invalid_rows,
            }, { status: 400 })
        }

        const result = await prisma.$transaction(transaction =>
            import__ROSTERrows(transaction, rows, offering_id)
        )

        return NextResponse.json({
            ok               : true,
            ...result,
            total            : source_rows.length,
            processed        : rows.length,
            duplicatesSkipped: duplicate_rows.length,
        })
    }
    catch(error)
    {
        return input__RESPONSE(error, 'Failed to import roster.')
    }
}
